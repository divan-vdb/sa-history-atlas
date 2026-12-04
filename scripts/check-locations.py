#!/usr/bin/env python3
"""Check where every record's pin lands: which province (or country) contains it, and how far it
is from the nearest town on the map's settlement layer. Writes docs/location-check.md.

A pin is flagged when
  * it lands outside the province or country that its location note names, or
  * its precision is "exact" or "town" and the nearest settlement whose name appears in its
    location note is more than 15 km away (a sign of a typo in the coordinates), or
  * it lands in the sea although the record is not about the sea.

Usage: python3 scripts/check-locations.py [--strict]
"""
import json, math, re, sys
from pathlib import Path
from shapely.geometry import shape, Point

ROOT = Path(__file__).resolve().parent.parent


def topo_features(topo, name):
    """Decode one TopoJSON object into GeoJSON features (quantised, delta-encoded arcs)."""
    sx, sy = topo["transform"]["scale"]; tx, ty = topo["transform"]["translate"]
    arcs = []
    for arc in topo["arcs"]:
        x = y = 0; pts = []
        for dx, dy in arc:
            x += dx; y += dy; pts.append((x * sx + tx, y * sy + ty))
        arcs.append(pts)

    def ring(idx):
        pts = []
        for i in idx:
            a = arcs[i] if i >= 0 else arcs[~i][::-1]
            pts.extend(a if not pts else a[1:])
        return pts

    out = []
    for g in topo["objects"][name]["geometries"]:
        t = g["type"]
        if t == "Polygon": coords = [ring(r) for r in g["arcs"]]
        elif t == "MultiPolygon": coords = [[ring(r) for r in p] for p in g["arcs"]]
        else: continue
        out.append({"type": "Feature", "properties": g.get("properties", {}), "geometry": {"type": t, "coordinates": coords}})
    return out


def km(a, b):
    lat1, lon1, lat2, lon2 = map(math.radians, (a[1], a[0], b[1], b[0]))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(h))


PROVINCE_WORDS = {
 "ZA-WC": ["western cape", "wes-kaap", "cape town", "kaapstad", "table bay", "tafelbaai", "stellenbosch", "paarl", "laingsburg", "cederberg", "clanwilliam", "karoo"],
 "ZA-EC": ["eastern cape", "oos-kaap", "transkei", "elliotdale", "cofimvaba", "hankey", "gariep", "makhanda", "grahamstown", "bhisho"],
 "ZA-NC": ["northern cape", "noord-kaap", "kimberley", "hopetown", "griqualand"],
 "ZA-FS": ["free state", "vrystaat", "bloemfontein", "orange free state", "vaal dam"],
 "ZA-GT": ["gauteng", "johannesburg", "pretoria", "boksburg", "soweto", "sharpeville", "vereeniging", "krugersdorp", "centurion", "sterkfontein", "cradle of humankind", "hillbrow", "berea", "kempton park"],
 "ZA-NL": ["kwazulu-natal", "natal", "durban", "kwadukuza", "howick", "inanda", "ncome", "pietermaritzburg"],
 "ZA-NW": ["north west", "noordwes", "taung", "mahikeng", "mafikeng", "rustenburg"],
 "ZA-MP": ["mpumalanga", "skukuza", "lowveld", "laeveld", "sabie"],
 "ZA-LP": ["limpopo", "waterberg", "mapungubwe", "soutpansberg", "musina", "messina", "polokwane"],
}
COUNTRY_WORDS = {"LSO": ["lesotho", "maseru", "thaba bosiu"], "SWZ": ["eswatini", "swaziland"], "MOZ": ["mozambique", "mosambiek", "matola", "maputo"],
                 "BWA": ["botswana", "gaborone"], "ZMB": ["zambia", "zambië", "kabwe", "lusaka"], "NAM": ["namibia"], "ZWE": ["zimbabwe", "harare"]}
# Checked by hand: a town of the same name elsewhere, or a town named only as a reference point.
KNOWN_OK = {
 ("evt-1886-witwatersrand-gold", "George"): "George Harrison Park, not the town of George",
 ("evt-1947-mrs-ples", "Sterkfontein"): "Sterkfontein Caves near Krugersdorp, not the Free State village",
 ("site-gariep-dam", "Colesberg"): "Colesberg named as the nearest town; the dam wall is about 40 km away",
}
SEA_WORDS = ["off the coast", "bay", "baai", "sea", "ocean", "coast", "kus", "shipwreck", "wreck", "salt river", "soutrivier", "mouth", "monding"]


def main():
    topo = json.load(open(ROOT / "geo/base.topo.json"))
    provinces = [(f["properties"]["code"], f["properties"]["name_en"], shape(f["geometry"])) for f in topo_features(topo, "provinces")]
    countries = [(f["properties"]["a3"], f["properties"]["name_en"], shape(f["geometry"])) for f in topo_features(topo, "countries") + topo_features(topo, "neighbours")]
    land = [shape(f["geometry"]) for f in topo_features(topo, "land")]

    places = []
    pf = ROOT / "geo/places.geojson"
    if pf.exists():
        for f in json.load(open(pf))["features"]:
            places.append((f["properties"]["name_en"], f["properties"].get("name_af", ""), tuple(f["geometry"]["coordinates"])))

    idx = json.load(open(ROOT / "data/index.json"))
    files = idx["files"] if isinstance(idx, dict) else idx
    rows, flags = [], 0
    for fn in files:
        name = fn if isinstance(fn, str) else fn["file"]
        p = ROOT / "data" / name
        if not p.exists() or "sources" in name: continue
        for rec in json.load(open(p)):
            loc = rec.get("loc")
            if not loc: continue
            pt = Point(loc["lng"], loc["lat"])
            where, code = "outside the map's countries", None
            for c, n, g in provinces:
                if g.contains(pt): where, code = n, c; break
            else:
                for c, n, g in countries:
                    if g.contains(pt): where, code = n, c; break
            note = " ".join([loc.get("note", ""), rec.get("place_label", ""), rec.get("title", "")]).lower()
            issues = []
            # 1. named province/country vs containing one
            named = [c for c, words in {**PROVINCE_WORDS, **COUNTRY_WORDS}.items() if any(re.search(rf"\b{re.escape(w)}\b", note) for w in words)]
            known = {c for c, _, _ in provinces} | {c for c, _, _ in countries}
            named = [c for c in named if c in known]
            offshore = code is None and any(w in note for w in SEA_WORDS + ["off the coast"])
            if named and code not in named and not offshore and not (code and code.startswith("ZA") and any(n.startswith("ZA") for n in named) and len(named) > 1):
                issues.append(f"note suggests {', '.join(named)}")
            # 2. on land?
            on_land = any(g.contains(pt) for g in land)
            if not on_land and not any(w in note for w in SEA_WORDS):
                issues.append("in the sea")
            # 3. nearest settlement, and nearest settlement named in the note
            near = min(places, key=lambda q: km(q[2], (loc["lng"], loc["lat"]))) if places else None
            near_txt = f"{near[0]} ({km(near[2], (loc['lng'], loc['lat'])):.0f} km)" if near else ""
            if places and loc.get("precision") in ("exact", "town"):
                named_places = [q for q in places if len(q[0]) > 3 and re.search(rf"\b{re.escape(q[0].lower())}\b", note)]
                if named_places:
                    best = min(named_places, key=lambda q: km(q[2], (loc["lng"], loc["lat"])))
                    d = km(best[2], (loc["lng"], loc["lat"]))
                    if d > 15 and (rec["id"], best[0]) not in KNOWN_OK: issues.append(f"{best[0]} is {d:.0f} km away")
            if issues: flags += 1
            rows.append((rec["id"], loc.get("precision", ""), f"{loc['lat']:.4f}, {loc['lng']:.4f}", where, near_txt, "; ".join(issues)))

    rows.sort(key=lambda r: (not r[5], r[0]))
    md = ["# Location check", "",
          "*Generated by `scripts/check-locations.py`. Every pin on the map, the province or country it lands in, and the nearest town on the settlement layer. Rows with a note under \"Check\" need a look.*", "",
          f"{len(rows)} pins checked, {flags} flagged.", "",
          "| Record | Precision | Lat, lng | Lands in | Nearest town | Check |", "|---|---|---|---|---|---|"]
    md += [f"| `{r[0]}` | {r[1]} | {r[2]} | {r[3]} | {r[4]} | {r[5]} |" for r in rows]
    (ROOT / "docs/location-check.md").write_text("\n".join(md) + "\n")
    print(f"{len(rows)} pins checked, {flags} flagged")
    for r in rows:
        if r[5]: print("  !", r[0], "|", r[3], "|", r[5])
    if "--strict" in sys.argv and flags: sys.exit(1)


if __name__ == "__main__":
    main()
