#!/usr/bin/env python3
"""Founding years for towns that Wikidata leaves undated (plan D32).

Reads the wiki-raw branch (scripts/fetch-wiki.py): each town's English Wikipedia infobox
("established_date") and, failing that, the earliest sentence in the article that says the town was
founded, established, laid out, proclaimed or settled in a given year. Writes
scripts/data/town-founding.json ({qid: {year, src, evidence}}) and patches geo/places.geojson.
A starting map (plan D7): each year keeps its evidence so it can be checked; the town card says
where the year came from.

Usage: build-town-years.py WIKI_RAW_DIR
"""
import json, re, sys
from pathlib import Path
import mwparserfromhell as mw

ROOT = Path(__file__).resolve().parent.parent
RAW = Path(sys.argv[1])
VERB = r"(?:was |were |is )?(?:founded|established|laid out|proclaimed|surveyed|settled|formed|incorporated|declared a (?:town|municipality))"
AFTER = re.compile(rf"\b{VERB}\b[^.]{{0,80}}?\b(1[5-9]\d\d|20[0-2]\d)\b", re.I)
BEFORE = re.compile(rf"\b[Ii]n (1[5-9]\d\d|20[0-2]\d)\b[^.]{{0,60}}?\b{VERB}\b")
YEAR = re.compile(r"\b(1[5-9]\d\d|20[0-2]\d)\b")

towns = {}
for line in open(RAW / "towns.jsonl", encoding="utf-8"):
    r = json.loads(line); towns[r["qid"]] = r
text = {}
for fn in sorted(RAW.glob("pages-*.jsonl")):
    for line in open(fn, encoding="utf-8"):
        r = json.loads(line)
        if r["seed"] == "town" and r["lang"] == "en": text[r["title"]] = r["wikitext"]

out = {}
for q, t in towns.items():
    est = t.get("established") or {}
    d = est.get("established_date") or est.get("established_date1") or est.get("established") or est.get("founded")
    if d:
        clean = mw.parse(re.sub(r"<ref[^>]*>.*?</ref>|<ref[^/]*/>", "", d, flags=re.S)).strip_code()
        m = YEAR.search(clean)
        if m:
            out[q] = {"year": int(m.group(1)), "src": "wikipedia-infobox", "evidence": clean.strip()[:120], "title": t["en"]}
            continue
    w = text.get(t.get("en") or "")
    if not w: continue
    plain = re.sub(r"\s+", " ", mw.parse(w).strip_code())
    hits = [(int(m.group(1)), m.group(0)) for m in AFTER.finditer(plain)] + [(int(m.group(1)), m.group(0)) for m in BEFORE.finditer(plain)]
    if hits:
        y, ev = min(hits)
        out[q] = {"year": y, "src": "wikipedia-text", "evidence": ev[:160], "title": t["en"]}

(ROOT / "scripts/data").mkdir(exist_ok=True)
json.dump(out, open(ROOT / "scripts/data/town-founding.json", "w"), ensure_ascii=False, indent=0)
g = json.load(open(ROOT / "geo/places.geojson"))
n = 0
for f in g["features"]:
    p = f["properties"]
    if p.get("from") is None and p.get("qid") in out:
        p["from"] = out[p["qid"]]["year"]; p["from_src"] = out[p["qid"]]["src"]; n += 1
json.dump(g, open(ROOT / "geo/places.geojson", "w"), ensure_ascii=False, separators=(",", ":"))
print(f"{len(out)} founding years found; {n} undated towns now dated; "
      f"{sum(1 for f in g['features'] if f['properties'].get('from') is None)} of {len(g['features'])} still undated")
