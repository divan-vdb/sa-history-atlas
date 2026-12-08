#!/usr/bin/env python3
"""Water on the map (owner, 8 Dec 2026): every lake, pan, lagoon and reservoir, the dam walls and the rivers,
with each man-made dam appearing on the timeline when it was built.

Inputs (fetched on GitHub's runner, see fetch-water.yml and fetch-wiki-titles.yml):
  WATER_RAW    checkout of branch water-raw: OpenStreetMap water, dam walls and rivers (ODbL), HydroBASINS (CC BY 4.0),
               Wikidata dams, reservoirs and lakes (CC0)
  WIKI_TITLES  wiki/titles.jsonl from branch wiki-raw-titles: "List of dams in South Africa" and the dam articles
               (CC BY-SA; only dates and figures are taken, with the article as the source)
  data/sites.json  the atlas's own dam records (Vaal, Gariep…): their verified dates win

Timing of a reservoir (decimal years, the timeline's unit):
  b   building starts (when a source gives it): the wall is shown under construction, growing
  f0  the wall is finished and the water starts to rise: the lake spreads up the valley from the wall
  f1  the lake is full: the first overflow when a source gives it, otherwise half a year after f0 (an illustration,
      said so on the dam's card)
A reservoir no source dates yet is shown only from UNDATED (the year of the OpenStreetMap extract), so that no dam
appears before it existed. Natural lakes, pans, lagoons and rivers are shown at every date.

Outputs, geo/hydro/:
  dams.json            the dam catalogue (dates, sources, figures, discrepancies)
  overview.geojson     water bodies for the whole map at small scales, and the largest at full detail
  cells/X_Y.json       full-detail water, dam walls and rivers per 1-degree cell, loaded as the viewer zooms in
  fill.geojson         the stages of each dated lake as it fills from its wall
  basins.geojson       major drainage basins (HydroBASINS level 4 and 6)

  python3 scripts/build-hydro.py
"""
import json, math, os, re, unicodedata
from collections import defaultdict
from pathlib import Path
from shapely.geometry import shape, mapping, Point, box, LineString, MultiLineString
from shapely.ops import unary_union, nearest_points
from shapely.strtree import STRtree
from shapely.ops import polylabel

ROOT = Path(__file__).resolve().parent.parent
RAW = Path(os.environ.get("WATER_RAW", "/home/claude/water-raw"))
WIKI = Path(os.environ.get("WIKI_TITLES", "/home/claude/work/wiki-titles/wiki/titles.jsonl"))
OUT = ROOT / "geo/hydro"
UNDATED = 2023.0
LIST_URL = "https://en.wikipedia.org/wiki/List_of_dams_in_South_Africa"
MONTHS = {m: i + 1 for i, m in enumerate(["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"])}


def D(y, m=1, d=1):
    return round(y + (m - 1) / 12 + (d - 1) / 372, 4)


def norm(name):
    s = unicodedata.normalize("NFKD", name or "").encode("ascii", "ignore").decode().lower()
    s = re.sub(r"\(.*?\)", " ", s)
    s = re.sub(r"\b(dam|reservoir|lake|barrage|weir|the)\b", " ", s)
    s = re.sub(r"dam$", "", s.strip())
    return re.sub(r"[^a-z0-9]", "", s)


def lines(path_glob):
    for p in sorted(RAW.glob(path_glob)):
        for l in open(p):
            if l.strip(): yield json.loads(l)


def km(a, b):  # (lng, lat) pairs
    k = math.cos(math.radians((a[1] + b[1]) / 2))
    return math.hypot((a[0] - b[0]) * k, a[1] - b[1]) * 111.2


def rnd(c, n=5):
    return [rnd(x, n) for x in c] if isinstance(c[0], (list, tuple)) else [round(c[0], n), round(c[1], n)]


def km2(g):
    return g.area * 111.32 * math.cos(math.radians(g.centroid.y)) * 110.57


# ------------------------------------------------------------------ Wikipedia
pages = {}
if WIKI.exists():
    for l in open(WIKI):
        d = json.loads(l)
        pages[(d["lang"], d["title"])] = d["wikitext"]


def clean(t):
    t = re.sub(r"<ref[^>]*/>", "", t); t = re.sub(r"<ref[^>]*>.*?</ref>", "", t, flags=re.S); t = re.sub(r"<!--.*?-->", "", t, flags=re.S)
    return t


def coord(t):
    m = re.search(r"\{\{coord\|([^}]*)\}\}", t, re.I)
    if not m: return None
    parts = [p.strip() for p in m.group(1).split("|") if "=" not in p and p.strip()]
    try:
        nums, dirs = [], []
        for p in parts:
            if p in ("N", "S", "E", "W"): dirs.append(p); nums.append(None)
            elif re.match(r"^-?[\d.]+$", p): nums.append(float(p))
            else: break
        if not dirs:   # decimal: lat|lng
            lat, lng = nums[0], nums[1]
        else:
            i = nums.index(None); lat = sum(v / 60 ** k for k, v in enumerate(nums[:i])); lat = -lat if dirs[0] == "S" else lat
            rest = nums[i + 1:]; j = rest.index(None) if None in rest else len(rest)
            lng = sum(v / 60 ** k for k, v in enumerate(rest[:j])); lng = -lng if dirs[1] == "W" else lng
        return (round(lng, 5), round(lat, 5))
    except Exception:
        return None


def link_title(cell):
    m = re.search(r"\[\[([^\]|]+)(?:\|([^\]]+))?\]\]", cell)
    if m: return m.group(1).strip(), (m.group(2) or m.group(1)).strip()
    t = re.sub(r"<br\s*/?>.*", "", cell).strip()
    return None, re.sub(r"\[\[|\]\]|'''?", "", t)


def list_rows():
    t = pages.get(("en", "List of dams in South Africa"), "")
    rows = []
    for tbl in re.findall(r"\{\|.*?\n\|\}", t, re.S):
        for row in clean(tbl).split("\n|-")[1:]:
            cells = [c.strip() for c in re.split(r"\n\||\|\|", "\n" + row.strip()) if c.strip() and not c.strip().startswith("!")]
            if len(cells) < 5: continue
            title, name = link_title(cells[0])
            yr = re.findall(r"\b(1[6-9]\d\d|20[0-2]\d)\b", cells[4])
            c = coord(row)
            rows.append({"title": title, "name": name, "locale": link_title(cells[1])[1], "river": link_title(cells[3])[1],
                         "year": int(yr[0]) if yr else None, "years": [int(y) for y in yr], "coord": c,
                         "volume_ml": re.sub(r"[^\d.]", "", re.sub(r"<br.*", "", cells[5])) if len(cells) > 5 else "",
                         "area_km2": re.sub(r"[^\d.]", "", cells[6]) if len(cells) > 6 else "", "height_m": re.sub(r"[^\d.]", "", cells[7].split("|")[0]) if len(cells) > 7 else ""})
    return rows


DATE_RX = r"(?:(\d{1,2})\s+)?(?:(" + "|".join(MONTHS) + r")\s+)?(1[6-9]\d\d|20[0-2]\d)"


def find_date(text, verbs):
    """The first sentence with one of the verbs, and the date that follows the verb in it (not merely the first date)."""
    for s in re.split(r"(?<=[.!?])\s+", text):
        sl = s.lower()
        hit = min((sl.find(v) for v in verbs if v in sl), default=-1)
        if hit < 0: continue
        m = re.search(DATE_RX, s[hit:], re.I)
        if not m or m.start() > 60:   # the date must belong to the verb: just after it ("completed in 1923") or just before ("In April 1923 … was completed")
            before = [x for x in re.finditer(DATE_RX, s[:hit], re.I) if hit - x.end() <= 70]
            if not before: continue
            m = before[-1]
        day, mon, yr = m.group(1), m.group(2), int(m.group(3))
        return {"t": D(yr, MONTHS[mon.lower()] if mon else 1, int(day) if (day and mon) else 1), "prec": "day" if (day and mon) else "month" if mon else "year",
                "text": re.sub(r"\s+", " ", s.strip())[:300]}
    return None


def article_facts(title):
    t = pages.get(("en", title))
    if not t: return {}
    c = clean(t)
    out = {"url": "https://en.wikipedia.org/wiki/" + title.replace(" ", "_")}
    ib = re.search(r"\{\{Infobox (?:dam|body of water|lake)(.*?)\n\}\}", t, re.S | re.I)
    if ib:
        f = dict((k, v.strip()) for k, v in re.findall(r"\n\s*\|\s*([a-z_0-9]+)\s*=\s*([^\n]*)", ib.group(1)))
        for k in ("construction_began", "opening"):
            y = re.findall(r"\b(1[6-9]\d\d|20[0-2]\d)\b", clean(f.get(k, "")))
            if y: out["ib_" + k] = int(y[0])
        if f.get("coordinates"): out["coord"] = coord(f["coordinates"])
    body = re.sub(r"\{\{(?:[^{}]|\{[^{}]*\})*\}\}", "", c)
    body = re.sub(r"\[\[([^\]|]*\|)?([^\]]*)\]\]", r"\2", body)
    st = find_date(body, ["construction of the dam officially started", "construction started", "construction began", "construction commenced", "work began", "work started", "building began", "construction of the dam began", "construction of the dam started"])
    if st: out["start"] = st
    dn = find_date(body, ["was completed in", "project was completed", "dam was completed", "completed in", "was commissioned", "commissioned in", "was opened", "officially opened"])
    if dn: out["done"] = dn
    fl = find_date(body, ["first overflowed", "first spilled", "overflowed for the first time", "filled for the first time", "first filled", "reached full capacity for the first time"])
    if fl: out["full"] = fl
    return out


# ------------------------------------------------------------------ Wikidata
def wd_items():
    items = {}
    for fn in ("dams", "reservoirs", "lakes", "lagoons", "vleis"):
        p = RAW / "wikidata" / f"{fn}.json"
        if not p.exists(): continue
        for r in json.load(open(p)):
            v = lambda k: r.get(k, {}).get("value")
            q = v("item").rsplit("/", 1)[1]
            it = items.setdefault(q, {"qid": q, "label": v("itemLabel"), "set": fn, "dates": {}})
            if v("af"): it["af"] = v("af")
            if v("coord") and "coord" not in it:
                m = re.match(r"Point\(([-\dEe.+]+) ([-\dEe.+]+)\)", v("coord"))
                if m: it["coord"] = (float(m.group(1)), float(m.group(2)))
            for k in ("inception", "service", "opening", "start"):
                if v(k): it["dates"].setdefault(k, v(k)[:10])
            if v("enwiki"): it["enwiki"] = urllib_unquote(v("enwiki").rsplit("/wiki/", 1)[1]).replace("_", " ")
            if v("afwiki"): it["afwiki"] = urllib_unquote(v("afwiki").rsplit("/wiki/", 1)[1]).replace("_", " ")
            if v("reservoir"): it["reservoir"] = v("reservoir").rsplit("/", 1)[1]
            for k in ("height", "volume", "area"):
                if v(k): it[k] = v(k)
    return items


def urllib_unquote(s):
    from urllib.parse import unquote
    return unquote(s)


def wd_year(it):
    for k in ("service", "opening", "inception"):
        s = it["dates"].get(k)
        if s and re.match(r"^\d{4}", s): return int(s[:4]), k
    return None, None


# ------------------------------------------------------------------ the atlas's own dam records
def site_dams():
    out = {}
    for l in open(ROOT / "data/sites.json"):
        l = l.strip().rstrip(",")
        if not l.startswith("{"): continue
        r = json.loads(l)
        if not re.search(r"\bDam\b", r.get("title", "")): continue
        ph = {p["type"]: p for p in r.get("phases", [])}
        e = {"rec": r["id"], "title": r["title"], "coord": (r["loc"]["lng"], r["loc"]["lat"])}
        if "construction" in ph: e["b"] = parse_t(ph["construction"]["date"])
        if "completed" in ph: e["f0"] = parse_t(ph["completed"]["date"])
        if r.get("anim", {}).get("type") == "fill":
            e["f0"], e["f1"], e["fill_note"], e["fill_note_af"] = parse_t(r["anim"]["from"]), parse_t(r["anim"]["to"]), r["anim"].get("note"), r["anim"].get("note_af")
        out[norm(r["title"])] = e
    return out


def parse_t(s):
    m = re.match(r"^(-?\d{1,4})(?:-(\d\d))?(?:-(\d\d))?", str(s))
    return D(int(m.group(1)), int(m.group(2) or 1), int(m.group(3) or 1))


# ------------------------------------------------------------------ build the catalogue
def catalogue():
    rows = list_rows()
    items = wd_items()
    sites = site_dams()
    by_title = {}
    cat = []

    def entry(key):
        if key in by_title: return by_title[key]
        e = {"id": "", "name": None, "sources": [], "dates": {}, "notes": []}
        by_title[key] = e; cat.append(e)
        return e

    for r in rows:
        e = entry(r["title"] or "name:" + r["name"])
        e.update(name=r["name"], title=r["title"], river=r["river"], locale=r["locale"])
        if r["coord"]: e["coord"] = r["coord"]
        if r["year"]: e["dates"]["list"] = {"t": D(r["year"]), "prec": "year", "years": r["years"]}
        for k in ("volume_ml", "area_km2", "height_m"):
            if r[k]: e[k] = r[k]
        e["sources"].append({"title": "List of dams in South Africa", "url": LIST_URL, "publisher": "Wikipedia", "licence": "CC BY-SA 4.0"})
    for q, it in items.items():
        if it["set"] not in ("dams", "reservoirs"): continue
        key = it.get("enwiki")
        if key is None or key not in by_title:
            # match a list row by name and place
            cand = [e for e in cat if e.get("coord") and it.get("coord") and norm(e["name"]) == norm(it["label"]) and km(e["coord"], it["coord"]) < 25]
            e = cand[0] if cand else entry(key or "wd:" + q)
        else:
            e = by_title[key]
        e.setdefault("name", it["label"]); e["name"] = e["name"] or it["label"]
        e.setdefault("qids", []).append(q)
        if it.get("reservoir"): e["qids"].append(it["reservoir"])
        if it.get("af"): e["name_af"] = it["af"]
        if it.get("afwiki"): e["afwiki"] = it["afwiki"]
        if it.get("enwiki"): e["title"] = e.get("title") or it["enwiki"]
        if it.get("coord") and "coord" not in e: e["coord"] = it["coord"]
        y, k = wd_year(it)
        if y: e["dates"]["wikidata"] = {"t": D(y), "prec": "year", "prop": k}
        if it.get("height") and "height_m" not in e: e["height_m"] = it["height"]
        e["sources"].append({"title": it["label"], "url": f"https://www.wikidata.org/wiki/{q}", "publisher": "Wikidata", "licence": "CC0"})
    # merge duplicates that came in under different keys (same name within 25 km)
    merged = []
    for e in cat:
        twin = next((m for m in merged if norm(m["name"]) == norm(e["name"]) and m.get("coord") and e.get("coord") and km(m["coord"], e["coord"]) < 25), None)
        if twin:
            twin["dates"].update({k: v for k, v in e["dates"].items() if k not in twin["dates"]})
            twin["sources"] += e["sources"]; twin.setdefault("qids", []).extend(e.get("qids", []))
            for k, v in e.items():
                if k not in twin and v: twin[k] = v
        else:
            merged.append(e)
    cat = merged
    for e in cat:
        if e.get("title"):
            f = article_facts(e["title"])
            if f:
                e["sources"].insert(0, {"title": e["title"], "url": f["url"], "publisher": "Wikipedia", "licence": "CC BY-SA 4.0"})
                if f.get("coord") and "coord" not in e: e["coord"] = f["coord"]
                for k in ("start", "done", "full"):
                    if f.get(k): e["dates"]["article_" + k] = f[k]
                for k in ("ib_construction_began", "ib_opening"):
                    if f.get(k): e["dates"][k] = {"t": D(f[k]), "prec": "year"}
        s = sites.get(norm(e["name"]))
        if s: e["site"] = s
        resolve_dates(e)
    for i, e in enumerate(sorted(cat, key=lambda e: e["name"] or "")):
        e["id"] = "dam-" + re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFKD", e["name"] or f"x{i}").encode("ascii", "ignore").decode().lower()).strip("-")
    seen = defaultdict(int)
    for e in cat:
        seen[e["id"]] += 1
        if seen[e["id"]] > 1: e["id"] += f"-{seen[e['id']]}"
    return cat


def resolve_dates(e):
    d = e["dates"]
    s = e.get("site")
    # building starts
    if s and s.get("b"): e["b"], e["b_src"] = s["b"], "atlas record " + s["rec"]
    elif "article_start" in d and (not d.get("list") or 0 < d["list"]["t"] - d["article_start"]["t"] < 16):
        e["b"], e["b_src"] = d["article_start"]["t"], "Wikipedia article: " + d["article_start"]["text"]
    elif "ib_construction_began" in d: e["b"], e["b_src"] = d["ib_construction_began"]["t"], "Wikipedia article infobox (construction began)"
    # finished: the atlas's record; else the structured sources (the list, the infobox, Wikidata), refined to the month by
    # the article's own sentence when that sentence agrees with them to within two years
    order = [("list", d.get("list", {}).get("t")), ("ib_opening", d.get("ib_opening", {}).get("t")), ("wikidata", d.get("wikidata", {}).get("t"))]
    got = [(k, v) for k, v in order if v]
    ad = d.get("article_done")
    if s and s.get("f0"):
        e["f0"], e["f0_src"] = s["f0"], "atlas record " + s["rec"]
    elif ad and ad["prec"] != "year" and (not got or min(abs(ad["t"] - v) for _, v in got) <= 2.5):
        e["f0"], e["f0_src"] = ad["t"], "Wikipedia article: " + ad["text"]
    elif got:
        e["f0"], e["f0_src"] = got[0][1], {"list": "List of dams in South Africa (year completed)", "ib_opening": "Wikipedia article infobox (opening)", "wikidata": "Wikidata"}[got[0][0]]
    if got:
        years = sorted({int(v) for _, v in got} | ({int(ad["t"])} if ad else set()))
        if years[-1] - years[0] >= 2:
            e["notes"].append("Sources differ on the year of completion: " + ", ".join(f"{k.replace('_', ' ')} {int(v)}" for k, v in got + ([("article", ad["t"])] if ad else [])) + ".")
    if s and s.get("f1"): e["f1"], e["f1_src"] = s["f1"], "atlas record " + s["rec"]
    elif "article_full" in d and e.get("f0") and d["article_full"]["t"] > e["f0"]: e["f1"], e["f1_src"] = d["article_full"]["t"], "Wikipedia article: " + d["article_full"]["text"]
    elif e.get("f0"): e["f1"], e["f1_src"] = round(e["f0"] + 0.5, 4), "illustration"
    if e.get("b") and e.get("f0") and e["b"] >= e["f0"]: e["notes"].append("Building start given as not before completion; start ignored."); e.pop("b")
    if "article_start" in d and "ib_construction_began" in d and abs(d["article_start"]["t"] - d["ib_construction_began"]["t"]) >= 1:
        e["notes"].append(f"The article's text dates the start of building to {int(d['article_start']['t'])}; its infobox gives {int(d['ib_construction_began']['t'])}.")


# ------------------------------------------------------------------ OpenStreetMap water, walls, rivers
NATURAL_WATER = {"lake", "pan", "lagoon", "oxbow", "river", "stream", "riverbank", "estuary", "pond_natural", "salt_pan", "rapids", "spring", "lake;pan"}
MAN_MADE_WATER = {"reservoir", "basin", "canal", "lock", "wastewater", "fishpond", "pond", "moat", "reflecting_pool", "harbour", "dock", "marina", "fountain", "swimming_pool", "quarry"}


def classify(p):
    name = (p.get("name") or "").strip()
    w = p.get("water")
    if re.search(r"(?i)\bdam\b|dam$|\breservoir\b|\bbarrage\b", name): return "res"
    if p.get("landuse") in ("reservoir", "basin") or w in MAN_MADE_WATER: return "res" if w not in ("harbour",) else "natural"
    if w in NATURAL_WATER or re.search(r"(?i)\b(pan|vlei|lake|meer|lagoon|lagune|estuary|pan)\b|pan$|vlei$|meer$", name): return "natural"
    if p.get("intermittent") == "yes" or p.get("salt") == "yes": return "natural"
    return "unknown"


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "cells").mkdir(exist_ok=True)
    for f in (OUT / "cells").glob("*.json"): f.unlink()
    cat = catalogue()
    print(len(cat), "dams in the catalogue;", sum(1 for e in cat if e.get("f0")), "dated;", sum(1 for e in cat if e.get("b")), "with a building start")

    water = [f for f in lines("osm/water-*.geojsonl")]
    walls = [f for f in lines("osm/dams-*.geojsonl")]
    rivers = [f for f in lines("osm/rivers-*.geojsonl")]
    wg = [shape(f["geometry"]) for f in water]
    wg = [g if g.is_valid else g.buffer(0) for g in wg]
    lg = [shape(f["geometry"]) for f in walls]
    wtree, ltree = STRtree(wg), STRtree(lg)

    # walls touching each water body
    touch = defaultdict(list)
    for j, g in enumerate(lg):
        for i in wtree.query(g.buffer(0.0004)):
            if wg[i].distance(g) < 0.0004: touch[int(i)].append(j)

    # match catalogue dams to water bodies and walls
    by_qid = defaultdict(list)
    for i, f in enumerate(water):
        q = f["properties"].get("wikidata")
        if q: by_qid[q].append(i)
    wall_qid = defaultdict(list)
    for j, f in enumerate(walls):
        q = f["properties"].get("wikidata")
        if q: wall_qid[q].append(j)
    owner = {}
    for e in cat:
        hits = set()
        for q in e.get("qids", []):
            hits.update(by_qid.get(q, []))
            for j in wall_qid.get(q, []):
                for i in wtree.query(lg[j].buffer(0.0006)):
                    if wg[i].distance(lg[j]) < 0.0006 and classify(water[i]["properties"]) != "natural": hits.add(int(i))
        if not hits and e.get("coord"):
            pt = Point(e["coord"])
            near = [int(i) for i in wtree.query(pt.buffer(0.06))]
            named = [i for i in near if norm(water[i]["properties"].get("name")) == norm(e["name"]) and norm(e["name"])]
            if named: hits.update(named)
            else:
                cand = sorted((wg[i].distance(pt), i) for i in near if classify(water[i]["properties"]) in ("res", "unknown") and not water[i]["properties"].get("name"))
                if cand and cand[0][0] < 0.012: hits.add(cand[0][1])
        for i in hits:
            if i in owner:   # two dams claim one lake (a dam and its reservoir item): keep the dated one
                o = owner[i]
                if (o.get("f0") or 9e9) <= (e.get("f0") or 9e9): continue
            owner[i] = e
        e["_water"] = sorted(hits)

    stats = defaultdict(int)
    feats_ov, cells = [], defaultdict(list)
    fill_feats = []
    labels = []
    for i, f in enumerate(water):
        p = f["properties"]; g = wg[i]
        cls = classify(p)
        if cls == "unknown": cls = "res" if touch.get(i) else "unknown"
        e = owner.get(i)
        props = {"id": p["osm"], "k": "lake"}
        if p.get("water") in ("pan", "salt_pan") or (p.get("intermittent") == "yes" and cls == "natural"): props["k"] = "pan"
        if p.get("water") in ("lagoon", "estuary"): props["k"] = "lagoon"
        if p.get("water") in ("river", "riverbank", "stream", "canal") or p.get("waterway") == "riverbank": props["k"] = "river"
        if e and e.get("f0"):
            props.update(k="res", dam=e["id"], f0=e["f0"], f1=e["f1"]); stats["res dated"] += 1
        elif cls in ("res", "unknown") or e:
            sd = re.match(r"^(\d{4})", p.get("start_date") or "")
            props.update(k="res", f0=D(int(sd.group(1))) if sd else UNDATED, f1=D(int(sd.group(1))) + 0.5 if sd else UNDATED)
            if e: props["dam"] = e["id"]
            if not sd: props["undated"] = 1
            stats["res undated" if not sd else "res osm-dated"] += 1
            if cls == "unknown": stats["unknown→undated"] += 1
        else:
            stats["natural"] += 1
        a = p["km2"]
        props["a"] = round(a, 3)
        if p.get("name"):
            props["n"] = p["name"]
            if p.get("name:af"): props["na"] = p["name:af"]
            elif e and e.get("name_af"): props["na"] = e["name_af"]
            if a >= 0.15:
                try: lp = polylabel(max(g.geoms, key=lambda x: x.area) if g.geom_type == "MultiPolygon" else g, tolerance=0.0005)
                except Exception: lp = g.representative_point()
                labels.append({"type": "Feature", "properties": {k: v for k, v in props.items() if k in ("id", "n", "na", "k", "f0", "f1", "a", "dam", "undated")},
                               "geometry": {"type": "Point", "coordinates": [round(lp.x, 5), round(lp.y, 5)]}})
        # the lake filling from its wall, in stages
        if e and e.get("f0") and touch.get(i) and a >= 1.0:
            props["st"] = 1
            wall = unary_union([lg[j] for j in touch[i]])
            far = max(Point(x, y).distance(wall) for x, y in (g.exterior.coords if g.geom_type == "Polygon" else max(g.geoms, key=lambda x: x.area).exterior.coords))
            N = 8
            for k in range(1, N):
                lv = g.intersection(wall.buffer(far * (k / N) ** 1.3)).simplify(0.00025, preserve_topology=True)
                if lv.is_empty: continue
                fill_feats.append({"type": "Feature", "properties": {"id": p["osm"], "dam": e["id"], "lv": k, "n": N, "f0": e["f0"], "f1": e["f1"]},
                                   "geometry": {"type": lv.geom_type, "coordinates": rnd(mapping(lv)["coordinates"])}})
            stats["filling lakes"] += 1
        minx, miny, maxx, maxy = g.bounds
        big = (maxx - minx) > 0.5 or (maxy - miny) > 0.5
        if big or a >= (1.5 if props.get("undated") else 0.4):
            go = g.simplify(0.00008 if big else 0.0004, preserve_topology=True)
            if not go.is_empty:
                feats_ov.append({"type": "Feature", "properties": {**props, "big": 1 if big else 0}, "geometry": {"type": go.geom_type, "coordinates": rnd(mapping(go)["coordinates"], 5 if big else 4)}})
        if not big:
            c = g.representative_point()
            cells[f"{math.floor(c.x)}_{math.floor(c.y)}"].append({"type": "Feature", "properties": props, "geometry": f["geometry"]})

    # dam walls (with their dam's dates) and their 3D form
    for j, f in enumerate(walls):
        p = f["properties"]
        e = None
        for q in [p.get("wikidata")] if p.get("wikidata") else []:
            e = next((x for x in cat if q in x.get("qids", [])), None)
        if not e:
            for i in wtree.query(lg[j].buffer(0.0004)):
                if int(i) in owner and wg[i].distance(lg[j]) < 0.0004: e = owner[int(i)]; break
        props = {"id": p["osm"], "n": p.get("name") or (e["name"] if e else None)}
        if e and e.get("f0"):
            props.update(dam=e["id"], f0=e["f0"], b=e.get("b") or round(e["f0"] - 0.25, 4), h=float(re.sub(r"[^\d.]", "", str(e.get("height_m") or "")) or 0) or None)
        else:
            sd = re.match(r"^(\d{4})", p.get("start_date") or "")
            props.update(f0=D(int(sd.group(1))) if sd else UNDATED, b=(D(int(sd.group(1))) - 0.25) if sd else UNDATED)
            if not sd: props["undated"] = 1
        if not props.get("h"):
            try: props["h"] = float(re.sub(r"[^\d.]", "", p.get("height") or "")) or None
            except ValueError: props["h"] = None
        props = {k: v for k, v in props.items() if v is not None}
        c = lg[j].representative_point()
        cells[f"{math.floor(c.x)}_{math.floor(c.y)}"].append({"type": "Feature", "properties": {**props, "wall": 1}, "geometry": f["geometry"]})
        stats["walls"] += 1
        if props.get("h") and lg[j].length * 111000 >= 60:   # the wall as a solid, for the 3D view close up
            width_m = max(5.0, min(30.0, props["h"] * 0.25))
            wp = lg[j].buffer(width_m / 2 / 111000 / math.cos(math.radians(c.y)) if lg[j].geom_type != "Polygon" else 0, cap_style=2, join_style=2)
            wp = wp.simplify(0.00001)
            cells[f"{math.floor(c.x)}_{math.floor(c.y)}"].append({"type": "Feature", "properties": {**props, "wallp": 1}, "geometry": {"type": wp.geom_type, "coordinates": rnd(mapping(wp)["coordinates"], 6)}})

    # rivers, cut at the cell edges
    for f in rivers:
        p = f["properties"]; g = shape(f["geometry"])
        props = {"id": p["osm"], "w": p.get("waterway")}
        if p.get("name"): props["n"] = p["name"]
        if p.get("name:af"): props["na"] = p["name:af"]
        minx, miny, maxx, maxy = g.bounds
        for x in range(math.floor(minx), math.floor(maxx) + 1):
            for y in range(math.floor(miny), math.floor(maxy) + 1):
                part = g if (math.floor(minx) == math.floor(maxx) and math.floor(miny) == math.floor(maxy)) else g.intersection(box(x, y, x + 1, y + 1))
                if part.is_empty or part.length == 0: continue
                if part.geom_type == "GeometryCollection":
                    part = unary_union([q for q in part.geoms if q.geom_type in ("LineString", "MultiLineString")])
                    if part.is_empty: continue
                cells[f"{x}_{y}"].append({"type": "Feature", "properties": {**props, "river": 1}, "geometry": {"type": part.geom_type, "coordinates": rnd(mapping(part)["coordinates"])}})
        stats["river lines"] += 1

    dump = lambda path, obj: path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")))
    dampts = [{"type": "Feature", "properties": {k: v for k, v in {"dampt": 1, "dam": e["id"], "n": e["name"], "na": e.get("name_af"), "b": e.get("b"), "f0": e["f0"], "f1": e.get("f1")}.items() if v is not None},
               "geometry": {"type": "Point", "coordinates": list(e["coord"])}} for e in cat if e.get("coord") and e.get("f0")]
    dump(OUT / "overview.geojson", {"type": "FeatureCollection", "features": feats_ov + labels_as(labels) + dampts})
    dump(OUT / "fill.geojson", {"type": "FeatureCollection", "features": fill_feats})
    for key, fs in cells.items():
        dump(OUT / "cells" / f"{key}.json", {"type": "FeatureCollection", "features": fs})
    dump(OUT / "cells" / "index.json", sorted(cells))
    # the catalogue for cards and checks
    keep = ("id", "name", "name_af", "title", "afwiki", "river", "locale", "coord", "b", "b_src", "f0", "f0_src", "f1", "f1_src", "height_m", "volume_ml", "area_km2", "qids", "notes", "sources")
    cat_out = [{k: e[k] for k in keep if e.get(k)} | ({"site": e["site"]["rec"]} if e.get("site") else {}) | {"water": [water[i]["properties"]["osm"] for i in e.get("_water", [])]} for e in cat]
    (OUT / "dams.json").write_text("[\n" + ",\n".join(json.dumps(e, ensure_ascii=False) for e in cat_out) + "\n]\n")
    basins()
    catchments(cat, owner, water, wg)
    print(dict(stats))
    print("overview", (OUT / "overview.geojson").stat().st_size // 1024, "KB; fill", (OUT / "fill.geojson").stat().st_size // 1024, "KB;",
          len(cells), "cells,", sum(p.stat().st_size for p in (OUT / "cells").glob("*.json")) // 1024, "KB")


def labels_as(labels):
    for f in labels: f["properties"]["label"] = 1
    return labels


def basins():
    out = []
    for lev in (4,):
        for f in lines(f"hydrobasins/lev{lev:02d}-*.geojsonl"):
            g = shape(f["geometry"]).simplify(0.01, preserve_topology=True)
            p = f["properties"]
            out.append({"type": "Feature", "properties": {"lev": lev, "id": p["HYBAS_ID"], "down": p.get("NEXT_DOWN"), "main": p.get("MAIN_BAS"), "up": p.get("UP_AREA")},
                        "geometry": {"type": g.geom_type, "coordinates": rnd(mapping(g)["coordinates"], 4)}})
    (OUT / "basins.geojson").write_text(json.dumps({"type": "FeatureCollection", "features": out}, separators=(",", ":")))


def catchments(cat, owner, water, wg):
    """Each dated dam's catchment: the HydroBASINS level-10 basin holding its wall and every basin upstream of it."""
    basins10 = list(lines("hydrobasins/lev10-*.geojsonl"))
    if not basins10: return
    geoms = [shape(f["geometry"]) for f in basins10]
    geoms = [g if g.is_valid else g.buffer(0) for g in geoms]
    ids = [f["properties"]["HYBAS_ID"] for f in basins10]
    index = {h: i for i, h in enumerate(ids)}
    up = defaultdict(list)
    for f in basins10:
        up[f["properties"]["NEXT_DOWN"]].append(f["properties"]["HYBAS_ID"])
    tree = STRtree(geoms)
    out = []
    water_by_id = {water[i]["properties"]["osm"]: i for i in range(len(water))}
    for e in cat:
        if not (e.get("f0") and e.get("coord")): continue
        pt = Point(e["coord"])
        # the wall end of the lake, if we have the lake: the point of the lake nearest the dam's coordinate
        hits = [int(i) for i in tree.query(pt) if geoms[int(i)].contains(pt)]
        if not hits: continue
        start = ids[hits[0]]
        seen, stack = set(), [start]
        while stack:
            h = stack.pop()
            if h in seen: continue
            seen.add(h); stack.extend(up.get(h, []))
        g = unary_union([geoms[index[h]] for h in seen if h in index]).simplify(0.004, preserve_topology=True)
        a = round(sum(basins10[index[h]]["properties"]["SUB_AREA"] for h in seen if h in index))
        out.append({"type": "Feature", "properties": {"dam": e["id"], "n": e["name"], "na": e.get("name_af"), "b": e.get("b") or e["f0"], "f0": e["f0"], "f1": e.get("f1") or e["f0"], "km2": a},
                    "geometry": {"type": g.geom_type, "coordinates": rnd(mapping(g)["coordinates"], 4)}})
    out.sort(key=lambda f: -f["properties"]["km2"])   # big first, so the small ones draw on top
    (OUT / "catchments.geojson").write_text(json.dumps({"type": "FeatureCollection", "features": out}, ensure_ascii=False, separators=(",", ":")))
    print(len(out), "dam catchments,", (OUT / "catchments.geojson").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
