#!/usr/bin/env python3
"""Build the points-of-interest layer and record images from the poi-raw branch.

Outputs
  geo/poi.geojson       light points for the map: qid, name, name_af, kind, cat, year, sort
  data/poi-text.json    the card text, loaded when a point is opened: Wikipedia extracts (EN/AF),
                        article links, and an open-licence image with its credit
  data/media.json       an open-licence image for atlas records (never for people)

Rules
  * only places inside South Africa, Lesotho and Eswatini (the board) are kept
  * a point that duplicates an atlas record (same place, overlapping name) is dropped
  * images that depict people, by Commons' structured data or portrait categories, are not used
  * Wikipedia text is CC BY-SA 4.0 and is credited on the card; images keep their own licence

Usage: python3 scripts/build-poi.py <raw/poi directory>
"""
import json, math, re, sys, importlib.util
from pathlib import Path
from shapely.geometry import Point, shape
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("cl", ROOT / "scripts/check-locations.py")
cl = importlib.util.module_from_spec(spec); spec.loader.exec_module(cl)

PRIORITY = ["battle", "massacre", "conflict-event", "disaster", "shipwreck", "archaeology", "cave", "fort", "mine", "prison", "monument",
            "cemetery", "museum", "religious", "university", "stadium", "lighthouse", "dam", "bridge", "nature", "mountain", "historic-house", "heritage"]
CAT = {"battle": "wars", "massacre": "wars", "conflict-event": "resistance", "disaster": "disasters", "shipwreck": "disasters",
       "archaeology": "deep-past", "cave": "deep-past", "fort": "landmarks", "mine": "economy", "prison": "crime-justice", "monument": "landmarks",
       "museum": "culture-faith", "religious": "culture-faith", "university": "culture-faith", "stadium": "sport", "lighthouse": "infrastructure",
       "dam": "infrastructure", "bridge": "infrastructure", "nature": "nature", "historic-house": "landmarks", "heritage": "landmarks",
       "cemetery": "landmarks", "mountain": "nature"}
BURIAL = re.compile(r"cemet|grave|burial|kramat|tomb|begraaf|memorial park|necropol|heroes'? acre|garden of remembrance|mausoleum", re.I)
FREE = re.compile(r"^(cc|public domain|pd|gfdl|attribution|no restrictions|copyrighted free use)", re.I)


def year_of(s):
    m = re.match(r"^(-?\d{1,4})-", s or "")
    return int(m.group(1)) if m else None


def words(s):
    return {w for w in re.findall(r"[a-zà-ÿ]{4,}", (s or "").lower()) if w not in {"battle", "south", "africa", "african", "national", "museum", "monument", "river", "church"}}


def main():
    raw = Path(sys.argv[1])
    load = lambda n: [json.loads(l) for l in open(raw / n)] if (raw / n).exists() else []
    items, sums, imgs, recs = load("items.jsonl"), load("summaries.jsonl"), load("images.jsonl"), load("records.jsonl")
    sum_by = {(s["lang"], s["title"]): s for s in sums}
    img_by = {m["file"]: m for m in imgs}

    topo = json.load(open(ROOT / "geo/base.topo.json"))
    board = unary_union([shape(f["geometry"]) for f in cl.topo_features(topo, "board")]).buffer(0.02)

    # atlas records, to avoid duplicates
    idx = json.load(open(ROOT / "data/index.json"))
    records = [r for fn in idx["files"] for r in json.load(open(ROOT / "data" / fn)) if r.get("loc")]

    def km(a, b):
        return math.hypot((a[0] - b[0]) * 111 * math.cos(math.radians(a[1])), (a[1] - b[1]) * 111)

    def clean(meta):
        m = dict(meta)
        m["thumb"] = (m.get("thumb") or "").split("?")[0]
        a = (m.get("author") or "").strip()
        h = len(a) // 2
        if a and len(a) % 2 == 0 and a[:h] == a[h:]: a = a[:h]  # "Unknown authorUnknown author"
        m["author"] = a
        return m

    def usable(meta):
        return meta and meta.get("thumb") and not meta.get("depicts_human") and FREE.search(meta.get("licence") or "") and (meta.get("mime") or "").startswith("image/")

    feats, texts, dropped = [], {}, {"outside": 0, "duplicate": 0, "nocoord": 0}
    dup_images = {}  # record id -> Commons file of the Wikidata item about the same article
    rec_by_title = {r["title"]: r["id"] for r in recs if r.get("title")}
    SENSITIVE = {"evt-1960-sharpeville"}  # no images of the killings themselves
    for it in items:
        m = re.match(r"Point\(([-\d.]+) ([-\d.]+)\)", it.get("coord") or "")
        if not m: dropped["nocoord"] += 1; continue
        lng, lat = float(m.group(1)), float(m.group(2))
        if not board.contains(Point(lng, lat)): dropped["outside"] += 1; continue
        # the same Wikipedia article as an atlas record: its image can illustrate the record
        rid = rec_by_title.get((it.get("en") or "").replace("_", " "))
        if rid and it.get("image"): dup_images.setdefault(rid, it["image"])
        # Wikidata's burial-place classes also catch bays and harbours; keep "cemetery" only for real burial grounds
        label0 = it.get("en_label") or it.get("en") or ""
        if "cemetery" in it["kinds"] and not BURIAL.search(label0):
            it["kinds"] = [k for k in it["kinds"] if k != "cemetery"]
            if not it["kinds"]: dropped["outside"] += 0; continue
        kind = next((k for k in PRIORITY if k in it["kinds"]), it["kinds"][0])
        en = sum_by.get(("en", it["en"])) if it.get("en") else None
        af = sum_by.get(("af", it["af"])) if it.get("af") else None
        name = (en or {}).get("display") or it.get("en_label") or (it.get("en") or "").replace("_", " ")
        if not name: continue
        name_af = (af or {}).get("display") or it.get("af_label") or ""
        # drop if an atlas record covers the same thing
        nw = words(name)
        dup = next((r for r in records if km((lng, lat), (r["loc"]["lng"], r["loc"]["lat"])) < 3 and nw & (words(r.get("title")) | {w for a in r.get("alt_titles", []) for w in words(a)})), None)
        if dup:
            dropped["duplicate"] += 1
            continue
        years = sorted(y for y in (year_of(d) for d in it.get("dates", [])) if y is not None and y <= 2023)
        year = years[0] if years else None
        props = {"qid": it["qid"], "name": name, "kind": kind, "cat": CAT.get(kind, "landmarks"), "sort": -int(it.get("sl", 0))}
        if name_af and name_af != name: props["name_af"] = name_af
        if year is not None: props["year"] = year
        feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [round(lng, 5), round(lat, 5)]}, "properties": props})
        tx = {}
        if en and en.get("extract"): tx["extract"] = en["extract"][:900]
        if af and af.get("extract"): tx["extract_af"] = af["extract"][:900]
        if en and en.get("url"): tx["url"] = en["url"]
        if af and af.get("url"): tx["url_af"] = af["url"]
        meta = img_by.get(it.get("image"))
        if usable(meta):
            meta = clean(meta)
            tx.update({"thumb": meta["thumb"], "img_page": meta["page"], "img_author": meta.get("author") or "", "img_licence": meta.get("licence") or ""})
        texts[it["qid"]] = tx

    # cemeteries with a Wikipedia article but no matching Wikidata class (fetch-wiki.yml category scan)
    if len(sys.argv) > 2:
        import mwparserfromhell as mw
        have = {f["properties"]["name"] for f in feats}
        for fn in sorted(Path(sys.argv[2]).glob("pages-*.jsonl")):
            for line in open(fn, encoding="utf-8"):
                r = json.loads(line)
                if r["lang"] != "en" or r["seed"] not in ("category", "extra") or not BURIAL.search(r["title"]) or r["title"] in have: continue
                m = re.search(r"\{\{\s*coord\s*\|([^}]*)\}\}", r["wikitext"], re.I)
                if not m: continue
                parts = [x.strip() for x in m.group(1).split("|") if x.strip() and "=" not in x]
                try:
                    if any(x.upper() in "NSEW" and len(x) == 1 for x in parts):
                        vals, cur, res = [], [], []
                        for x in parts:
                            if x.upper() in ("N", "S", "E", "W"):
                                v = sum(float(c) / 60 ** i for i, c in enumerate(cur)); res.append(-v if x.upper() in "SW" else v); cur = []
                            else: cur.append(x)
                        lat, lng = res[0], res[1]
                    else: lat, lng = float(parts[0]), float(parts[1])
                except (ValueError, IndexError): continue
                if not board.contains(Point(lng, lat)): continue
                lead = re.split(r"\n==", r["wikitext"], 1)[0]
                text = re.sub(r"\s+", " ", mw.parse(re.sub(r"<ref[^>]*>.*?</ref>|<ref[^/]*/>|\{\{[^{}]*\}\}", "", lead, flags=re.S)).strip_code()).strip()
                qid = r.get("qid") or f"wp-{r['title']}"
                have.add(r["title"])
                feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [round(lng, 5), round(lat, 5)]},
                              "properties": {"qid": qid, "name": r["title"], "kind": "cemetery", "cat": "landmarks", "sort": -5}})
                texts[qid] = {"extract": text[:900], "url": "https://en.wikipedia.org/wiki/" + r["title"].replace(" ", "_")}
    feats.sort(key=lambda f: f["properties"]["sort"])
    (ROOT / "geo/poi.geojson").write_text(json.dumps({"type": "FeatureCollection", "source": "Wikidata (CC0), Wikipedia (CC BY-SA 4.0); unverified starting map (plan D7)", "features": feats}, ensure_ascii=False, separators=(",", ":")) + "\n")
    (ROOT / "data/poi-text.json").write_text(json.dumps(texts, ensure_ascii=False, separators=(",", ":")) + "\n")

    # names of the people linked to each record: an image named after one of them is a portrait, not used
    people = {r["id"]: r for fn in idx["files"] for r in json.load(open(ROOT / "data" / fn)) if r.get("kind") == "person"}
    allrecs = {r["id"]: r for fn in idx["files"] for r in json.load(open(ROOT / "data" / fn))}
    common = {"battle", "south", "african", "cape", "town", "river", "great", "king", "queen", "general", "chief"}
    pnames = {w.lower() for pr in people.values() for w in re.findall(r"[A-Za-zÀ-ÿ]{4,}", pr["title"] + " " + " ".join(pr.get("alt_titles", []))) if w.lower() not in common}
    def person_words(rid):
        return pnames
    media = {}
    recs = list(recs) + [{"id": rid, "image": f} for rid, f in dup_images.items() if rid not in {x["id"] for x in recs if img_by.get(x.get("image"))}]
    for r in recs:
        if r["id"] in media or r["id"] in SENSITIVE: continue
        meta = img_by.get(r.get("image"))
        if meta and any(w in meta["file"].lower() for w in person_words(r["id"])) and allrecs.get(r["id"], {}).get("kind") != "site":
            continue  # likely a portrait of a person
        if usable(meta):
            meta = clean(meta)
            media[r["id"]] = {"thumb": meta["thumb"], "page": meta["page"], "author": meta.get("author") or "", "licence": meta.get("licence") or "", "file": meta["file"]}
    # keep hand-added pictures (portraits of people with a "kind", the owner's images) that this build does not make
    try:
        old = json.load(open(ROOT / "data/media.json"))
        for k, v in old.items():
            if k not in media and (v.get("kind") or k.startswith("per-")): media[k] = v
    except FileNotFoundError:
        pass
    (ROOT / "data/media.json").write_text(json.dumps(media, ensure_ascii=False, indent=1) + "\n")

    by_kind = {}
    for f in feats: by_kind[f["properties"]["kind"]] = by_kind.get(f["properties"]["kind"], 0) + 1
    with_img = sum(1 for t in texts.values() if "thumb" in t)
    print(f"{len(feats)} points ({with_img} with an image); dropped {dropped}; by kind {dict(sorted(by_kind.items(), key=lambda x: -x[1]))}")
    print(f"record images: {len(media)} of {len(recs)}")


if __name__ == "__main__":
    main()
