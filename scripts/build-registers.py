#!/usr/bin/env python3
"""Turn the raw Wikidata register scans into the people and topic registers (decision D18).

usage: python3 scripts/build-registers.py RAW_DIR [RAW_DIR ...]
  RAW_DIR holds people.jsonl and topics.jsonl from a scan (raw/registers, raw/registers2, ...)

Writes:
  data/registers/people.json   one person per line
  data/registers/topics.json   one topic per line
  data/registers/summary.json  counts by status, priority, occupation and class
  docs/registers.md            a readable overview with the highest-priority entries still to do

Every entry carries a status: listed -> researched -> verified -> on-map. An entry is marked
on-map when an atlas record already covers it (matched by its Wikipedia article: a person's
portrait_link, or a Wikipedia source cited by a record). Priority comes from the number of
Wikipedia language editions with an article (a rough notability signal, never a judgement of
importance): A >= 40, B 15-39, C 5-14, D < 5. Owner-named entries are pinned to priority A.
"""
import json, os, re, sys
from collections import Counter
from urllib.parse import unquote

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "registers")
os.makedirs(OUT, exist_ok=True)

# People and topics the owner has named (04-owner-requests.md); matched on English Wikipedia titles.
OWNER_NAMED = {
    "Sarah_Baartman", "Shaka", "Sol_Plaatje", "Trevor_Noah", "J._G._Strijdom", "Francois_Pienaar", "Yusuf_Dadoo",
    "Mark_Shuttleworth", "Eugène_Terre'Blanche", "Riaan_Cruywagen", "Joe_Slovo", "Chris_Hani", "Breyten_Breytenbach",
    "Wolraad_Woltemade", "William_Anderson_Soga", "Denel_Rooivalk", "Casspir", "Ponte_City_Apartments",
    "Kruger_National_Park", "James_Stevenson-Hamilton", "Rooibos", "Black_Sash", "Afrikaner_Weerstandsbeweging",
    "Voortrekker_Monument", "Castle_of_Good_Hope", "Cullinan_Diamond", "Church_Street_bombing", "Laingsburg",
}


def wiki_key(url):
    if not url:
        return None
    m = re.match(r"https?://en\.wikipedia\.org/wiki/(.+)$", url)
    return unquote(m.group(1)).replace(" ", "_") if m else None


def day(s):
    """Wikidata timestamps -> YYYY-MM-DD, or YYYY when the day is a placeholder."""
    if not s or s.startswith("http"):
        return None
    m = re.match(r"(-?\d+)-(\d\d)-(\d\d)", s)
    if not m:
        return None
    y, mo, d = m.groups()
    y = str(int(y))
    return y if (mo, d) == ("01", "01") else f"{y}-{mo}-{d}"


def point(s):
    m = re.match(r"Point\(([-\d.]+) ([-\d.]+)\)", s or "")
    return [round(float(m.group(1)), 4), round(float(m.group(2)), 4)] if m else None


def split(s, n=6):
    return [x for x in (s or "").split("|") if x][:n]


def priority(sl, key):
    if key in OWNER_NAMED:
        return "A"
    return "A" if sl >= 40 else "B" if sl >= 15 else "C" if sl >= 5 else "D"


def load_records():
    """Map English Wikipedia titles to atlas record ids."""
    data = os.path.join(ROOT, "data")
    idx = json.load(open(os.path.join(data, "index.json")))
    files = idx["files"] if isinstance(idx, dict) else idx
    sources = {s["id"]: s for s in json.load(open(os.path.join(data, "sources.json")))}
    by_portrait, by_source = {}, {}
    for fname in files:
        for r in json.load(open(os.path.join(data, fname))):
            k = wiki_key(r.get("portrait_link"))
            if k:
                by_portrait.setdefault(k, r["id"])
            for sid in r.get("sources", []):
                k = wiki_key(sources.get(sid, {}).get("url"))
                if k and r["kind"] not in ("appearance",):
                    by_source.setdefault(k, r["id"])
    return {**by_source, **by_portrait}  # a person record wins over an event that cites the same article


def read_jsonl(path):
    if not os.path.exists(path):
        return []
    with open(path) as f:
        return [json.loads(line) for line in f if line.strip()]


def main(raw_dirs):
    on_map = load_records()
    people, topics = {}, {}
    for d in raw_dirs:
        for r in read_jsonl(os.path.join(d, "people.jsonl")):
            q = r["qid"]
            if r.get("reasons") == ["ethnic-group-sa"]:
                continue  # pass 1's ethnic-group query matched groups wrongly tagged with South Africa (Renaissance painters ...)
            if q in people:
                people[q]["reasons"] = sorted(set(people[q]["reasons"]) | set(r.get("reasons", [])))
                continue
            key = wiki_key(r.get("enwiki"))
            sl = int(r.get("sl") or 0)
            rec = on_map.get(key) if key else None
            people[q] = {k: v for k, v in {
                "qid": q, "name": r.get("en") or r.get("af") or q, "name_af": r.get("af"),
                "desc": r.get("desc"), "born": day(r.get("birth")), "died": day(r.get("death")),
                "born_place": r.get("bplaceLabel"), "died_place": r.get("dplaceLabel"),
                "born_at": point(r.get("bcoord")), "occ": split(r.get("occ")), "pos": split(r.get("pos"), 4),
                "cit": split(r.get("cit"), 4), "enwiki": r.get("enwiki"), "afwiki": r.get("afwiki"),
                "sl": sl, "reasons": r.get("reasons", []), "priority": priority(sl, key),
                "status": "on-map" if rec else "listed", "record": rec,
            }.items() if v not in (None, [], "")}
        for r in read_jsonl(os.path.join(d, "topics.jsonl")):
            q = r["qid"]
            if q in topics:
                topics[q]["classes"] = sorted(set(topics[q]["classes"]) | set(r.get("classes", [])))
                continue
            key = wiki_key(r.get("enwiki"))
            sl = int(r.get("sl") or 0)
            rec = on_map.get(key) if key else None
            topics[q] = {k: v for k, v in {
                "qid": q, "name": r.get("en") or r.get("af") or q, "name_af": r.get("af"), "desc": r.get("desc"),
                "date": day(r.get("when") or r.get("start") or r.get("inception")), "end": day(r.get("end")),
                "at": point(r.get("coord")), "enwiki": r.get("enwiki"), "afwiki": r.get("afwiki"), "sl": sl,
                "classes": r.get("classes", []), "priority": priority(sl, key),
                "status": "on-map" if rec else "listed", "record": rec,
            }.items() if v not in (None, [], "")}

    # people on the map that no Wikidata query returned (e.g. William Anderson Soga): add them from the records
    seen = {p.get("record") for p in people.values()}
    data = os.path.join(ROOT, "data")
    for fname in json.load(open(os.path.join(data, "index.json")))["files"]:
        for r in json.load(open(os.path.join(data, fname))):
            if r["kind"] != "person" or r["id"] in seen: continue
            key = wiki_key(r.get("portrait_link"))
            people["rec:" + r["id"]] = {k: v for k, v in {
                "qid": None, "name": r["title"], "name_af": r.get("i18n", {}).get("af", {}).get("title"),
                "born": (r.get("born") or {}).get("date"), "died": (r.get("died") or {}).get("date"),
                "born_place": (r.get("born") or {}).get("place"), "enwiki": r.get("portrait_link"), "sl": 0,
                "reasons": ["atlas-record"], "priority": priority(0, key), "status": "on-map", "record": r["id"],
            }.items() if v not in (None, [], "")}

    order = lambda e: (-e["sl"], e["name"])
    P = sorted(people.values(), key=order)
    T = sorted(topics.values(), key=order)
    for name, rows in (("people", P), ("topics", T)):
        with open(os.path.join(OUT, f"{name}.json"), "w") as f:
            f.write("[\n" + ",\n".join(json.dumps(e, ensure_ascii=False, separators=(",", ":")) for e in rows) + "\n]\n")

    occ = Counter(o for p in P for o in p.get("occ", []))
    cls = Counter(c for t in T for c in t.get("classes", []))
    summary = {
        "people": len(P), "topics": len(T),
        "people_by_status": Counter(p["status"] for p in P), "topics_by_status": Counter(t["status"] for t in T),
        "people_by_priority": Counter(p["priority"] for p in P), "topics_by_priority": Counter(t["priority"] for t in T),
        "people_by_reason": Counter(r for p in P for r in p.get("reasons", [])),
        "top_occupations": occ.most_common(60), "topic_classes": cls.most_common(),
    }
    json.dump(summary, open(os.path.join(OUT, "summary.json"), "w"), indent=1, ensure_ascii=False)

    # readable overview
    lines = ["# Registers (D18): everyone and everything still to cover",
             "*Generated by `scripts/build-registers.py` from Wikidata scans run on GitHub. Wikidata is a starting map only (D7): every line still needs research and Tier-A verification before it becomes a record. Priority reflects how many Wikipedia language editions have an article (a rough signal, not a judgement); owner-named entries are pinned to A.*", "",
             f"**People:** {len(P):,} · **Topics:** {len(T):,}", "",
             "| | listed | on map | A | B | C | D |", "|---|---|---|---|---|---|---|"]
    for name, rows in (("People", P), ("Topics", T)):
        st, pr = Counter(e["status"] for e in rows), Counter(e["priority"] for e in rows)
        lines.append(f"| {name} | {st['listed']:,} | {st['on-map']:,} | {pr['A']:,} | {pr['B']:,} | {pr['C']:,} | {pr['D']:,} |")
    lines += ["", "## Most common occupations in the people register", "",
              ", ".join(f"{o} ({n:,})" for o, n in occ.most_common(40)), "",
              "## Topic kinds", "", ", ".join(f"{c} ({n:,})" for c, n in cls.most_common()), "",
              "## Priority A people not yet on the map", "", "| Person | Born–died | Description |", "|---|---|---|"]
    for p in [p for p in P if p["priority"] == "A" and p["status"] == "listed"][:250]:
        life = f"{p.get('born', '?')[:4] if p.get('born') else '?'}–{p.get('died', '')[:4] if p.get('died') else ''}"
        lines.append(f"| [{p['name']}]({p.get('enwiki', '')}) | {life} | {(p.get('desc') or '').replace('|', '/')} |")
    lines += ["", "## Priority A and B topics not yet on the map", "", "| Topic | Date | Kind |", "|---|---|---|"]
    for t in [t for t in T if t["priority"] in ("A", "B") and t["status"] == "listed"][:300]:
        lines.append(f"| [{t['name']}]({t.get('enwiki', '')}) | {t.get('date', '') or ''} | {', '.join(t.get('classes', []))} |")
    open(os.path.join(ROOT, "docs", "registers.md"), "w").write("\n".join(lines) + "\n")
    print(json.dumps({k: summary[k] for k in ("people", "topics", "people_by_status", "topics_by_status", "people_by_priority", "topics_by_priority")}, default=dict))


if __name__ == "__main__":
    main(sys.argv[1:] or [os.path.join(ROOT, "raw", "registers")])
