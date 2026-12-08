#!/usr/bin/env python3
"""Build geo/places.geojson, the map's town and city layer.

Inputs
  --wikidata raw/places/settlements.jsonl   (from .github/workflows/fetch-places.yml; optional)
  --ne       ne_10m_populated_places.geojson (Natural Earth; neighbouring countries, and a
             fallback for South Africa, Lesotho and Eswatini when Wikidata is not available)

Each feature: name_en, name_af, rank (0 capitals and metros ... 5 villages), sort (label
priority), capital (national capitals), from (founding year, or null when not recorded),
names (earlier names with the year they changed), qid, pop.

The map shows a town from its founding year; towns with no recorded founding year appear only
from 1950 (UNDATED_FROM in js/map.js), so a town is never shown before it existed.
"""
import argparse, json, math, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

NATIONAL_CAPITALS = {"Pretoria", "Cape Town", "Bloemfontein", "Maseru", "Mbabane", "Lobamba",
                     "Windhoek", "Gaborone", "Harare", "Maputo"}
# Always labelled, whatever the zoom: national capitals and the biggest cities. Label sides are set
# so that close neighbours (Pretoria and Johannesburg) do not overprint each other.
KEY_PLACES = {"Pretoria": "bottom-left", "Johannesburg": "top-left", "Cape Town": "left", "Durban": "right",
              "Bloemfontein": "right", "Gqeberha": "left", "Maseru": "left", "Mbabane": "left", "Windhoek": "left",
              "Gaborone": "left", "Harare": "left", "Maputo": "left"}
NEIGHBOUR_TOWNS = {"Bulawayo", "Francistown", "Beira", "Walvis Bay", "Lobatse", "Inhambane", "Keetmanshoop"}
PROVINCIAL_CAPITALS = {"Pietermaritzburg", "Kimberley", "Polokwane", "Mbombela", "Mahikeng", "Bhisho", "Johannesburg"}

# Afrikaans names where Wikidata has none or an English one.
AF_NAMES = {"Cape Town": "Kaapstad", "East London": "Oos-Londen", "Grahamstown": "Grahamstad",
            "Port Natal": "Port Natal", "Makhanda": "Makhanda", "Saint Helena Bay": "St. Helenabaai",
            "Mossel Bay": "Mosselbaai", "Plettenberg Bay": "Plettenbergbaai", "Jeffreys Bay": "Jeffreysbaai",
            "Still Bay": "Stilbaai", "Port Alfred": "Port Alfred", "Simon's Town": "Simonstad",
            "Kleinmond": "Kleinmond", "Gordon's Bay": "Gordonsbaai", "Saldanha": "Saldanha",
            "Lamberts Bay": "Lambertsbaai", "Hout Bay": "Houtbaai", "Fish Hoek": "Vishoek"}

# Renamed towns (after Wikipedia, "List of renamed places in South Africa"; years as given there).
# Each entry: (names the town may carry now, [(earlier name EN, earlier name AF, until year)], current name EN).
# Renames after 2023 (the atlas ends in December 2023) keep the earlier name as the display name.
RENAMES = [
 (["Gqeberha", "Port Elizabeth"], [("Port Elizabeth", "Port Elizabeth", 2021)], "Gqeberha"),
 (["Kariega", "Uitenhage"], [("Uitenhage", "Uitenhage", 2021)], "Kariega"),
 (["Qonce", "King William's Town"], [("King William's Town", "King William's Town", 2021)], "Qonce"),
 (["Makhanda", "Grahamstown"], [("Grahamstown", "Grahamstad", 2018)], "Makhanda"),
 (["Mthatha", "Umtata"], [("Umtata", "Umtata", 2004)], "Mthatha"),
 (["Komani", "Queenstown"], [("Queenstown", "Queenstown", 2016)], "Komani"),
 (["Maletswai", "Aliwal North"], [("Aliwal North", "Aliwal-Noord", 2015)], "Maletswai"),
 (["Nxuba", "Cradock"], [("Cradock", "Cradock", 2022)], "Nxuba"),
 (["KwaNojoli", "Somerset East"], [("Somerset East", "Somerset-Oos", 2023)], "KwaNojoli"),
 (["KwaMaqoma", "Fort Beaufort"], [("Fort Beaufort", "Fort Beaufort", 2023)], "KwaMaqoma"),
 (["Bhisho", "Bisho"], [("Bisho", "Bisho", 2004)], "Bhisho"),
 (["Gcuwa", "Butterworth"], [("Butterworth", "Butterworth", 2004)], "Gcuwa"),
 (["KwaBhaca", "Mount Frere"], [("Mount Frere", "Mount Frere", 2016)], "KwaBhaca"),
 (["eMaxesibeni", "Mount Ayliff"], [("Mount Ayliff", "Mount Ayliff", 2016)], "eMaxesibeni"),
 (["Khowa", "Elliot"], [("Elliot", "Elliot", 2016)], "Khowa"),
 (["Nqanqarhu", "Maclear"], [("Maclear", "Maclear", 2021)], "Nqanqarhu"),
 (["Dikeni", "Alice"], [("Alice", "Alice", 2016)], "Dikeni"),
 (["Winnie Mandela", "Brandfort"], [("Brandfort", "Brandfort", 2021)], "Winnie Mandela"),
 (["Mamafubedu", "Petrus Steyn"], [("Petrus Steyn", "Petrus Steyn", 2012)], "Mamafubedu"),
 (["Bela-Bela", "Warmbaths", "Warmbad"], [("Warmbaths", "Warmbad", 2002)], "Bela-Bela"),
 (["Lephalale", "Ellisras"], [("Ellisras", "Ellisras", 2002)], "Lephalale"),
 (["Modimolle", "Nylstroom"], [("Nylstroom", "Nylstroom", 2002)], "Modimolle"),
 (["Modjadjiskloof", "Duiwelskloof"], [("Duiwelskloof", "Duiwelskloof", 2004)], "Modjadjiskloof"),
 (["Mokopane", "Potgietersrus", "Potgietersrust"], [("Potgietersrus", "Potgietersrus", 2003)], "Mokopane"),
 (["Musina", "Messina"], [("Messina", "Messina", 2003)], "Musina"),
 (["Polokwane", "Pietersburg"], [("Pietersburg", "Pietersburg", 2005)], "Polokwane"),
 (["Mookgophong", "Naboomspruit"], [("Naboomspruit", "Naboomspruit", 2006)], "Mookgophong"),
 (["eMalahleni", "Emalahleni", "Witbank"], [("Witbank", "Witbank", 2006)], "eMalahleni"),
 (["Mashishing", "Lydenburg"], [("Lydenburg", "Lydenburg", 2006)], "Mashishing"),
 (["Mbombela", "Nelspruit"], [("Nelspruit", "Nelspruit", 2009)], "Mbombela"),
 (["eMakhazeni", "Belfast"], [("Belfast", "Belfast", 2009)], "eMakhazeni"),
 (["eNtokozweni", "Machadodorp"], [("Machadodorp", "Machadodorp", 2009)], "eNtokozweni"),
 (["Emgwenya", "Waterval Boven"], [("Waterval Boven", "Waterval-Boven", 2009)], "Emgwenya"),
 (["eMkhondo", "Piet Retief"], [("Piet Retief", "Piet Retief", 2010)], "eMkhondo"),
 (["Ga-Nala", "Kriel"], [("Kriel", "Kriel", 2006)], "Ga-Nala"),
 (["Malalane", "Malelane"], [("Malelane", "Malelane", 2006)], "Malalane"),
 (["Mahikeng", "Mafikeng", "Mafeking"], [("Mafeking", "Mafeking", 1980), ("Mafikeng", "Mafikeng", 2010)], "Mahikeng"),
 (["Lethabong", "Hartbeesfontein"], [("Hartbeesfontein", "Hartbeesfontein", 2004)], "Lethabong"),
 (["Hlohlolwane", "Clocolan"], [("Clocolan", "Clocolan", 2015)], "Hlohlolwane"),
 (["Durban", "Port Natal"], [("Port Natal", "Port Natal", 1835)], "Durban"),
 (["Barkly West", "Klipdrift"], [("Klipdrift", "Klipdrif", 1870)], "Barkly West"),
 (["Wellington", "Wagenmakersvallei"], [("Wagenmakersvallei", "Wagenmakersvallei", 1840)], "Wellington"),
 (["Durbanville", "Pampoenkraal"], [("Pampoenkraal", "Pampoenkraal", 1886)], "Durbanville"),
 (["Coligny", "Treurfontein"], [("Treurfontein", "Treurfontein", 1923)], "Coligny"),
 (["Hennenman", "Havengaville"], [("Havengaville", "Havengaville", 1947)], "Hennenman"),
 (["Griekwastad", "Griquatown", "Klaarwater"], [("Klaarwater", "Klaarwater", 1813)], "Griquatown"),
 (["Genadendal", "Baviaanskloof"], [("Baviaanskloof", "Baviaanskloof", 1806)], "Genadendal"),
 # neighbouring capitals renamed at independence
 (["Maputo"], [("Lourenço Marques", "Lourenço Marques", 1976)], "Maputo"),
 (["Harare"], [("Salisbury", "Salisbury", 1982)], "Harare"),
 (["Gaborone"], [("Gaberones", "Gaberones", 1969)], "Gaborone"),
 # renamed after 2023: shown under the name the town had in the atlas's period
 (["East London", "KuGompo City", "KuGompo"], [], "East London"),
 (["Graaff-Reinet", "Robert Sobukwe"], [], "Graaff-Reinet"),
 (["Aberdeen", "Xamdeboo"], [], "Aberdeen"),
 (["Barkly East", "Ekhepini"], [], "Barkly East"),
 (["Ladysmith", "uMnambithi"], [], "Ladysmith"),
]

# Kinds of Wikidata item that count as a town (labels from the subclass query, QIDs from the fallback query) ...
TOWN_TYPES = {"Q3957", "Q486972", "Q532", "Q515", "Q1549591", "Q5119", "Q1637706", "town", "city", "village", "human settlement",
              "big city", "South African township", "port city", "border city", "national capital", "executive capital",
              "legislative capital", "judicial capital", "administrative capital", "state capital", "largest city",
              "capital city", "mining town", "spa town", "college town", "railway town", "resort town", "mission station"}
# ... and kinds that rule an item out even when it is also typed as a town (municipalities, provinces, dioceses ...).
NOT_TOWN = re.compile(r"municipality|^province|diocese|vicariate|^country$|sovereign state|^district|region of|^region$|"
                      r"cultural region|inkhundla|community council|^kingdom$|^island$|suburb|neighbo|^ward", re.I)


# Disambiguation tails in Wikidata labels ("Wolseley, Western Cape")
SUFFIX = re.compile(r",\s*(Western Cape|Eastern Cape|Northern Cape|Free State|Gauteng|KwaZulu-Natal|Limpopo|Mpumalanga|North West|"
                    r"South Africa|Lesotho|Eswatini|Swaziland|Wes-Kaap|Oos-Kaap|Noord-Kaap|Vrystaat|Noordwes|Suid-Afrika)$")


def year_of(s):
    m = re.match(r"^(-?\d{1,4})-", s or "")
    return int(m.group(1)) if m else None


def rank_for(name, pop, sl):
    if name in KEY_PLACES: return 0
    if name in PROVINCIAL_CAPITALS or name in NATIONAL_CAPITALS or pop >= 150_000 or sl >= 70: return 1
    if pop >= 40_000 or sl >= 40: return 2
    if pop >= 10_000 or sl >= 22: return 3
    if pop >= 2_500 or sl >= 12: return 4
    return 5


def from_wikidata(path):
    items = {}
    for line in open(path):
        r = json.loads(line)
        q = r["item"].rsplit("/", 1)[-1]
        it = items.setdefault(q, {"qid": q, "en": None, "af": None, "coord": None, "pops": [], "inc": set(), "sl": 0, "types": set(), "country": r["country"]})
        it["en"] = it["en"] or r.get("en"); it["af"] = it["af"] or r.get("af")
        if not it["coord"] and r.get("coord", "").startswith("Point("):
            lng, lat = map(float, r["coord"][6:-1].split())
            it["coord"] = (round(lng, 5), round(lat, 5))
        if r.get("pop"):
            try: it["pops"].append((r.get("popDate", ""), float(r["pop"])))
            except ValueError: pass
        y = year_of(r.get("inc"))
        if y: it["inc"].add(y)
        it["sl"] = max(it["sl"], int(r.get("sl", 0)))
        if r.get("tLabel"): it["types"].add(r["tLabel"])
        elif r.get("t"): it["types"].add(r["t"].rsplit("/", 1)[-1])
    out = []
    for it in items.values():
        if not it["en"] or not it["coord"]: continue
        if re.match(r"^Q\d+$", it["en"]) or re.search(r"municipality|\bext\.? ?\d|extension \d|\bward\b", it["en"], re.I): continue
        it["en"] = SUFFIX.sub("", it["en"])
        if it["af"]: it["af"] = SUFFIX.sub("", it["af"])
        pop = max(it["pops"])[1] if it["pops"] else 0  # latest dated population (ISO dates sort)
        types = it["types"]
        if not types & TOWN_TYPES or any(NOT_TOWN.search(t) for t in types): continue
        years = sorted(y for y in it["inc"] if 1400 <= y <= 2023)
        out.append({"qid": it["qid"], "name_en": it["en"], "name_af": it["af"] or "", "lng": it["coord"][0], "lat": it["coord"][1],
                    "pop": int(pop), "sl": it["sl"], "from": years[0] if years else None, "country": it["country"]})
    return out


def from_ne(path, countries):
    out = []
    for f in json.load(open(path))["features"]:
        p = f["properties"]
        if p.get("ADM0_A3") not in countries: continue
        out.append({"qid": p.get("WIKIDATAID") or "", "name_en": p.get("NAME_EN") or p["NAME"], "name_af": "",
                    "lng": round(f["geometry"]["coordinates"][0], 5), "lat": round(f["geometry"]["coordinates"][1], 5),
                    "pop": int(p.get("POP_MAX") or 0), "sl": max(0, 40 - 4 * int(p.get("SCALERANK") or 10)), "from": None, "country": p["ADM0_A3"]})
    return out


def km(a, b):
    dx = (a["lng"] - b["lng"]) * 111 * math.cos(math.radians(a["lat"])); dy = (a["lat"] - b["lat"]) * 111
    return math.hypot(dx, dy)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--wikidata"); ap.add_argument("--ne", required=True); ap.add_argument("--out", default=str(ROOT / "geo/places.geojson"))
    a = ap.parse_args()
    board = {"ZAF", "LSO", "SWZ"}
    places = from_wikidata(a.wikidata) if a.wikidata else from_ne(a.ne, board)
    # neighbours: capitals and a few big towns near the border, for context (Natural Earth)
    for p in from_ne(a.ne, {"NAM", "BWA", "ZWE", "MOZ"}):
        if p["name_en"] in NATIONAL_CAPITALS or p["name_en"] in NEIGHBOUR_TOWNS: places.append(p)
    # Natural Earth capitals and big cities as a safety net if Wikidata missed them
    if a.wikidata:
        for p in from_ne(a.ne, board):
            if not any(km(p, q) < 8 and (p["qid"] == q["qid"] or p["name_en"] == q["name_en"]) for q in places): places.append(p)

    # renames and Afrikaans names
    for p in places:
        for names, earlier, current in RENAMES:
            if p["name_en"] in names:
                p["name_en"] = current
                if earlier: p["names"] = [{"en": e, "af": f, "until": y} for e, f, y in earlier]
                break
        if not p["name_af"] or p["name_af"] == p["name_en"]: p["name_af"] = AF_NAMES.get(p["name_en"], p["name_af"] or p["name_en"])

    # one point per town: keep the better-known of two same-named places within 5 km
    places.sort(key=lambda p: (-p["sl"], -p["pop"]))
    kept = []
    for p in places:
        if any(q["name_en"] == p["name_en"] and km(p, q) < 5 for q in kept): continue
        kept.append(p)

    feats = []
    for p in kept:
        rank = rank_for(p["name_en"], p["pop"], p["sl"])
        if rank == 5 and p["sl"] < 4 and p["pop"] < 1000: continue
        props = {"name_en": p["name_en"], "name_af": p["name_af"], "rank": rank,
                 "sort": rank * 100 + (99 - min(99, int(math.log10(p["pop"] + 1) * 12 + p["sl"] / 4))),
                 "capital": p["name_en"] in NATIONAL_CAPITALS, "from": p["from"], "qid": p["qid"], "pop": p["pop"]}
        if p.get("names"): props["names"] = p["names"]
        if p["name_en"] in KEY_PLACES: props["anchor"] = KEY_PLACES[p["name_en"]]
        feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [p["lng"], p["lat"]]}, "properties": props})
    feats.sort(key=lambda f: f["properties"]["sort"])
    Path(a.out).write_text(json.dumps({"type": "FeatureCollection", "features": feats}, ensure_ascii=False, separators=(",", ":")) + "\n")
    by_rank = {}
    for f in feats: by_rank[f["properties"]["rank"]] = by_rank.get(f["properties"]["rank"], 0) + 1
    # founding years from Wikipedia for towns Wikidata leaves undated (scripts/build-town-years.py, plan D32)
    fy = ROOT / "scripts/data/town-founding.json"
    if fy.exists():
        years = json.load(open(fy))
        for f in feats:
            p = f["properties"]
            if p["from"] is None and p.get("qid") in years:
                p["from"] = years[p["qid"]]["year"]; p["from_src"] = years[p["qid"]]["src"]
    apply_fixes(feats)
    Path(a.out).write_text(json.dumps({"type": "FeatureCollection", "features": feats}, ensure_ascii=False, separators=(",", ":")) + "\n")
    dated = sum(1 for f in feats if f["properties"]["from"])
    print(f"{len(feats)} places; by rank {dict(sorted(by_rank.items()))}; {dated} with a founding year; {sum(1 for f in feats if 'names' in f['properties'])} renamed")


def apply_fixes(feats):
    """scripts/data/place-fixes.json: founding years, earlier names and missing towns (idempotent)."""
    fx = json.load(open(ROOT / "scripts/data/place-fixes.json"))
    for f in feats:
        p = f["properties"]
        if p["name_en"] in fx["from"]:
            p["from"], p["from_src"] = fx["from"][p["name_en"]]
        if p["name_en"] in fx["names"]:
            p["names"] = [{"en": e, "af": a, "until": y} for e, a, y in fx["names"][p["name_en"]]]
    have = {(f["properties"]["name_en"], round(f["geometry"]["coordinates"][0], 1)) for f in feats}
    for t in fx["add"]:
        if (t["name_en"], round(t["lng"], 1)) in have: continue
        feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [t["lng"], t["lat"]]},
                      "properties": {"name_en": t["name_en"], "name_af": t["name_af"], "rank": t["rank"], "sort": t["rank"] * 100 + 98,
                                     "capital": False, "from": t["from"], "from_src": t["from_src"], "qid": "", "pop": 0}})


if __name__ == "__main__":
    import sys
    if "--patch-only" in sys.argv:   # apply the fixes to the existing geo/places.geojson without rebuilding from Wikidata
        path = ROOT / "geo/places.geojson"
        fc = json.load(open(path)); apply_fixes(fc["features"])
        path.write_text(json.dumps(fc, ensure_ascii=False, separators=(",", ":")) + "\n")
        print("patched", len(fc["features"]), "places")
    else:
        main()
