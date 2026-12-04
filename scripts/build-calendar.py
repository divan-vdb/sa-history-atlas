#!/usr/bin/env python3
"""The calendar of days (plan D28): index entries for every dated day, by decade.

Sources (index entries, plan D35: credited, marked "not yet verified" until researched):
  data/registers/people.json   births and deaths with a full date (Wikidata)
  data/registers/topics.json   events, laws, organisations ... with a full date (Wikidata)
  SAHO dated events            from the saho-raw-timeline branch (fetch-saho.yml), if given
The atlas's own records are added in the browser from the loaded data, so they are not repeated here.

Output: data/calendar/index.json ({decade: count}) and data/calendar/<decade>.json, each a list of
  [date, type, title, title_af or null, ref, lng or null, lat or null, source, note]
type: b birth · d death · e event · bt battle · l law · o organisation · c construction or opening ·
      p office · w letter or document · z disaster
source: wd (Wikidata/Wikipedia) · saho (South African History Online)

Usage: build-calendar.py [SAHO_TIMELINE_DIR]
"""
import json, re, sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data/calendar"
OUT.mkdir(exist_ok=True)
DAY = re.compile(r"^\d{4}-\d{2}-\d{2}$")
rows = defaultdict(list)


def add(date, *rest):
    y = int(date[:4])
    if y < 1488: return
    rows[str(y // 10 * 10)].append([date, *rest])


people = json.load(open(ROOT / "data/registers/people.json"))
for p in people:
    desc = (p.get("desc") or "")[:90] or None
    wiki = p.get("enwiki")
    # people known only from a SAHO biography (no Wikidata item) are credited to SAHO and link to its page
    ref, src = (wiki or p["qid"], "wd") if p.get("qid") else (p.get("saho"), "saho")
    if not ref: continue
    born = p.get("born") or p.get("saho_born"); died = p.get("died") or p.get("saho_died")
    bsrc = src if p.get("born") else "saho"; dsrc = src if p.get("died") else "saho"
    if born and DAY.match(born):
        at = p.get("born_at") or [None, None]
        add(born, "b", p["name"], p.get("name_af") if p.get("name_af") != p["name"] else None, ref if bsrc == src else (p.get("saho") or ref), at[0], at[1], bsrc, desc)
    if died and DAY.match(died):
        at = p.get("died_at") or [None, None]
        add(died, "d", p["name"], p.get("name_af") if p.get("name_af") != p["name"] else None, ref if dsrc == src else (p.get("saho") or ref), at[0], at[1], dsrc, desc)

TOPIC_TYPE = [({"battle", "siege"}, "bt"), ({"law", "act", "legal-case"}, "l"), ({"organisation", "political-party", "newspaper", "sports-team"}, "o"),
              ({"disaster", "flood", "earthquake", "fire", "epidemic", "shipwreck", "explosion", "accident"}, "z"),
              ({"dam", "building", "bridge", "railway-station", "stadium", "monument", "memorial", "power-station", "lighthouse"}, "c"),
              ({"election"}, "p")]
for tp in json.load(open(ROOT / "data/registers/topics.json")):
    d = tp.get("date") or ""
    if not DAY.match(d): continue
    cls = set(tp.get("classes") or [])
    typ = next((t for keys, t in TOPIC_TYPE if cls & keys), "e")
    at = tp.get("at") or [None, None]
    add(d, typ, tp["name"], tp.get("name_af") if tp.get("name_af") != tp["name"] else None, tp.get("enwiki") or tp["qid"], at[0], at[1], "wd", (tp.get("desc") or "")[:90] or None)

SAHO_TYPE = [(r"\b(is|was) born\b|^birth of\b", "b"), (r"\b(dies|died|passes away|death of)\b", "d"), (r"\b(battle|siege|skirmish)\b", "bt"),
             (r"\b(flood|floods|earthquake|drought|epidemic|storm|disaster|shipwreck|wrecked|explosion|plane crash|train crash|fire destroys)\b", "z"),
             (r"\b(sworn in|is elected|was elected|is appointed|was appointed|inaugurated as|becomes (the )?(first )?(president|prime minister|premier|leader|chief|king|governor|mayor))\b", "p"),
             (r"\b(act|bill)\b.*\b(passed|promulgated|introduced|comes into (force|effect)|enacted)\b|\blegislation\b|\bthe .* act\b", "l"),
             (r"\b(is formed|was formed|is founded|was founded|is established|was established|is launched|was launched|formation of|founding of)\b", "o"),
             (r"\b(opens|opened|is opened|construction|completed|foundation stone|is built|unveil)\w*", "c"),
             (r"\b(letter|memorandum|petition|telegram|writes to|manifesto|charter)\b", "w")]
n_saho = 0
if len(sys.argv) > 1:
    src = Path(sys.argv[1]) / "events.jsonl"
    for line in open(src, encoding="utf-8"):
        e = json.loads(line)
        d = e.get("date") or ""
        if e.get("precision") not in (None, "d") or not DAY.match(d): continue
        title = re.sub(r"\s+", " ", e.get("title") or "").strip()
        if not title: continue
        typ = next((t for pat, t in SAHO_TYPE if re.search(pat, title, re.I)), "e")
        url = "https://www.sahistory.org.za" + e["url"] if (e.get("url") or "").startswith("/") else e.get("url")
        add(d, typ, title, None, url, None, None, "saho", None)
        n_saho += 1

index = {}
for dec, items in sorted(rows.items()):
    items.sort(key=lambda r: (r[0], r[1], r[2]))
    json.dump(items, open(OUT / f"{dec}.json", "w"), ensure_ascii=False, separators=(",", ":"))
    index[dec] = len(items)
json.dump({"decades": index, "saho": n_saho}, open(OUT / "index.json", "w"), indent=0)
print(f"{sum(index.values())} calendar entries in {len(index)} decades ({n_saho} from SAHO)")
