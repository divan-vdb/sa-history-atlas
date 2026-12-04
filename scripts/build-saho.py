#!/usr/bin/env python3
"""Turn SAHO's place pages (fetched by fetch-saho.py, branch saho-raw-places) into map points.

  python3 scripts/build-saho.py <dir with saho/places/place.jsonl>

Writes
  geo/saho-places.geojson   points of interest from SAHO: id, name, kind, cat, sort, url (no SAHO text)
  data/saho-links.json      {town Wikidata id: SAHO page} for SAHO pages about towns already on the map

Only the place's name, position and address are used, each point links back to its SAHO page and is
credited (CC BY-NC-SA 4.0), and every point carries the "not yet verified" badge (D35, D36).
"""
import json, math, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BOX = (16.2, -35.2, 33.2, -21.8)  # lng/lat bounds of the board

TOWNISH = {"AdministrativeArea", "City", "Town", "Village", "Suburb", "Country", "State", "Neighborhood"}
SKIP_KW = {"Hotel", "Hostel", "Campsite", "Guest House", "Lodge", "Resort", "Restaurant"}
KIND_RULES = [  # (pattern on types + keywords, kind, cat)
    (r"\bMuseum|Gallery\b", "museum", "landmarks"),
    (r"Cemetery|Grave", "cemetery", "landmarks"),
    (r"Battle", "battle", "wars"),
    (r"Massacre", "massacre", "wars"),
    (r"\bMine\b|Mining|Colliery", "mine", "economy"),
    (r"\bDam\b|Reservoir", "dam", "infrastructure"),
    (r"Monument|Memorial|Statue", "monument", "landmarks"),
    (r"Church|Mosque|Temple|Synagogue|PlaceOfWorship|Mission", "religious", "culture-faith"),
    (r"Prison|Jail", "prison", "crime-justice"),
    (r"School|College|University", "university", "culture-faith"),
    (r"\bFort\b|Blockhouse|Battery", "fort", "wars"),
    (r"Lighthouse", "lighthouse", "infrastructure"),
    (r"Shipwreck|Wreck\b", "shipwreck", "disasters"),
    (r"Bridge", "bridge", "infrastructure"),
    (r"Cave", "cave", "deep-past"),
    (r"Rock Art|Archaeolog", "archaeology", "deep-past"),
    (r"Mountain|Peak|Hill\b|Kop\b", "mountain", "nature"),
    (r"Reserve|Park\b|Beach|Bay\b|River|Hiking|Landform|Waterfall|Forest|Nature|Lake|Pan\b", "nature", "nature"),
    (r"Stadium|Sport", "stadium", "sport"),
]


def words(s):
    return {w for w in re.findall(r"[a-z]{3,}", s.lower()) if w not in {"the", "and", "south", "africa", "province", "western", "eastern", "northern", "cape", "free", "state", "natal", "kwazulu", "gauteng", "limpopo", "mpumalanga", "north", "west"}}


def km(a, b):
    dx = (a[0] - b[0]) * 111.32 * math.cos(math.radians((a[1] + b[1]) / 2)); dy = (a[1] - b[1]) * 110.57
    return math.hypot(dx, dy)


def main():
    src = Path(sys.argv[1]) / "saho/places/place.jsonl"
    poi = json.load(open(ROOT / "geo/poi.geojson"))["features"]
    poi_pts = [(f["geometry"]["coordinates"], words(f["properties"]["name"])) for f in poi]
    towns = [f for f in json.load(open(ROOT / "geo/places.geojson"))["features"] if f["properties"].get("qid")]
    recs = []
    for fn in json.load(open(ROOT / "data/index.json"))["files"]:
        for r in json.load(open(ROOT / "data" / fn)):
            if r.get("loc"): recs.append(((r["loc"]["lng"], r["loc"]["lat"]), words(r["title"])))

    feats, links, seen = [], {}, set()
    stats = {"pages": 0, "no_position": 0, "outside": 0, "swapped": 0, "skipped_tourism": 0, "town_links": 0, "towns_unmatched": 0, "duplicates": 0}
    for line in open(src):
        row = json.loads(line); stats["pages"] += 1
        objs = [o for o in row.get("jsonld") or [] if isinstance(o, dict)]
        main_obj = next((o for o in objs if isinstance(o.get("geo"), dict) and o.get("name")), None)
        if not main_obj: stats["no_position"] += 1; continue
        g = main_obj["geo"]
        try: lat, lng = float(g["latitude"]), float(g["longitude"])
        except (KeyError, TypeError, ValueError): stats["no_position"] += 1; continue
        if lat > 0 and lng < 0: lat, lng = lng, lat; stats["swapped"] += 1  # a few pages give the two the wrong way round
        if not (BOX[0] <= lng <= BOX[2] and BOX[1] <= lat <= BOX[3]): stats["outside"] += 1; continue
        name = re.sub(r"\s*\|\s*South African History Online$", "", main_obj["name"]).strip()
        url = (main_obj.get("url") or row["url"]).replace("https://sahistory.org.za", "https://www.sahistory.org.za")
        types = main_obj.get("@type"); types = types if isinstance(types, list) else [types]
        add = (main_obj.get("additionalType") or "").rsplit("/", 1)[-1]
        kws = [k.strip() for k in (main_obj.get("keywords") or "").split(",") if k.strip()]
        tagtext = " ".join([*types, add, *kws, name])
        pid = (main_obj.get("identifier") or {}).get("value") or re.sub(r".*/place/", "", url)
        if url in seen: continue
        seen.add(url)
        pt = (round(lng, 5), round(lat, 5))

        head = name.split(",")[0].strip()
        same_town = next((t for t in towns if km(pt, t["geometry"]["coordinates"]) < 25 and
                          words(head) and words(head) == words(t["properties"].get("name_en") or t["properties"].get("label") or "")), None)
        if re.search(r"\b(Village|Town|Township|Settlement|Location)\b", name) and not re.search(r"Museum|Monument|Memorial|Church|School|Cemetery|Hall", name):
            stats["towns_unmatched"] += 1; continue
        if same_town is not None or ((set(types) & TOWNISH or {"Town", "Village", "Suburb", "City"} & set(kws)) and not re.search(r"Museum|Monument|Memorial|Mine|Dam|Battle", tagtext)):
            # a page about a town: link it from the town's card instead of adding a second dot
            w = words(name.split(",")[0])
            best = None
            for t in towns:
                tp = t["properties"]; d = km(pt, t["geometry"]["coordinates"])
                if d < 12 and (w & words(tp.get("name_en") or tp.get("label") or "")):
                    if best is None or d < best[0]: best = (d, tp["qid"])
            if best: links.setdefault(best[1], url); stats["town_links"] += 1
            else: stats["towns_unmatched"] += 1
            continue
        if set(kws) and set(kws) <= SKIP_KW | {"Holiday Destination", "Outdoor Activities", "Wine Estate"} or add in {"Hotel", "Hostel", "Winery"}:
            stats["skipped_tourism"] += 1; continue
        w = words(name.split(",")[0])
        if any(km(pt, c) < 1.5 and len(w & ww) >= max(1, min(len(w), len(ww)) // 2) for c, ww in poi_pts) or \
           any(km(pt, c) < 0.5 and len(w & ww) >= 1 for c, ww in recs):
            stats["duplicates"] += 1; continue
                # the kind is read from the place's own name; SAHO's types and keywords are broad tourism tags, so a
        # place whose name says nothing gets the plain kind "place"
        kind, cat = "place", "landmarks"
        hit = next(((k, c) for pat, k, c in KIND_RULES if re.search(pat, head, re.I)), None)
        if hit: kind, cat = hit
        feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": list(pt)},
                      "properties": {"qid": f"saho:{pid}", "name": name, "kind": kind, "cat": cat, "sort": -3, "src": "saho", "url": url}})

    feats.sort(key=lambda f: f["properties"]["name"])
    json.dump({"type": "FeatureCollection", "features": feats}, open(ROOT / "geo/saho-places.geojson", "w"), ensure_ascii=False, separators=(",", ":"))
    json.dump(dict(sorted(links.items())), open(ROOT / "data/saho-links.json", "w"), ensure_ascii=False, indent=0)
    from collections import Counter
    print(f"{len(feats)} SAHO points; {len(links)} towns linked; {stats}")
    print(dict(Counter(f["properties"]["kind"] for f in feats).most_common()))


if __name__ == "__main__":
    main()
