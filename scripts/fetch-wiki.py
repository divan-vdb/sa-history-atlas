#!/usr/bin/env python3
"""Wikipedia source text for research: the owner's reading list, every battle, heritage lists,
cemeteries, mountains, floods and shipwrecks, and every town on the map.

Runs on GitHub's runner (.github/workflows/fetch-wiki.yml); Claude's workspace cannot reach
Wikipedia directly. Saves wikitext (with its references, so the research can follow citations to
Tier-A sources, plan D7) and the infobox founding dates of towns. Output: raw/wiki/ on the
wiki-raw branch.
  pages-<n>.jsonl   {lang, title, qid, seed, wikitext}
  towns.jsonl       {qid, en, af, established: {field: value}} for geo/places.geojson
  log.txt
"""
import json, os, re, time, urllib.parse, urllib.request

UA = "SA-History-Atlas/1.0 (https://github.com/divan-vdb/sa-history-atlas; research fetch)"
OUT = "raw/wiki"
os.makedirs(OUT, exist_ok=True)
LOG = open(f"{OUT}/log.txt", "w")

EXTRA = [
    "History of South Africa", "Timeline of South African history", "List of battles in South Africa",
    "List of wars involving South Africa", "Xhosa Wars", "Anglo-Zulu War", "Basotho Wars", "Sekhukhune Wars",
    "List of massacres in South Africa", "List of disasters in South Africa", "List of shipwrecks of South Africa",
    "List of heritage sites in South Africa", "National heritage sites of South Africa",
    "List of mountain ranges of South Africa", "List of mountains in South Africa", "List of cemeteries in South Africa",
    "List of floods", "1987 Natal floods", "2022 KwaZulu-Natal floods", "1969 Ceres–Tulbagh earthquake", "2017 Knysna fires",
    "Assassination of Chris Hani", "Chris Hani", "Janusz Waluś", "Clive Derby-Lewis", "Gaye Derby-Lewis",
    "Drommedaris (ship)", "Reijger", "Goede Hoop (ship)", "Jan van Riebeeck", "Hertzoggie", "Brits, South Africa",
]
CATEGORIES = [
    ("Category:Cemeteries in South Africa", 2), ("Category:Mountain ranges of South Africa", 1),
    ("Category:Floods in South Africa", 1), ("Category:Shipwrecks of the South African coast", 1),
    ("Category:Battles involving South Africa", 1), ("Category:Battles of the Second Boer War", 1),
    ("Category:Battles of the First Boer War", 1), ("Category:Battles of the Anglo-Zulu War", 1),
    ("Category:Battles of the Xhosa Wars", 1), ("Category:Natural disasters in South Africa", 2),
    ("Category:Assassinations in South Africa", 1), ("Category:Treaties of South Africa", 1),
]


def log(*a):
    msg = " ".join(str(x) for x in a)
    print(msg, flush=True); LOG.write(msg + "\n"); LOG.flush()


def api(lang, **params):
    params.update(format="json", formatversion="2")
    url = f"https://{lang}.wikipedia.org/w/api.php?" + urllib.parse.urlencode(params)
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=90) as r:
                time.sleep(0.2)
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:
            log(f"  {e}; retry"); time.sleep(5 + attempt * 10)
    return {}


def owner_titles():
    titles, names = [], []
    for line in open("docs/owner-links.md", encoding="utf-8"):
        m = re.search(r"https://en\.wikipedia\.org/wiki/([^\s#)]+)", line)
        if m:
            titles.append(urllib.parse.unquote(m.group(1)).replace("_", " "))
        elif line.startswith("- ") and "http" not in line and ":" not in line:
            names.append(line[2:].strip())
    for n in names:
        res = api("en", action="query", list="search", srsearch=n, srlimit=1)
        hits = res.get("query", {}).get("search", [])
        if hits: titles.append(hits[0]["title"]); log(f"search '{n}' -> {hits[0]['title']}")
    return titles


def category_members(cat, depth):
    out, cats = [], [(cat, depth)]
    seen = set()
    while cats:
        c, d = cats.pop()
        if c in seen: continue
        seen.add(c)
        cont = {}
        while True:
            res = api("en", action="query", list="categorymembers", cmtitle=c, cmlimit=500, cmtype="page|subcat", **cont)
            for m in res.get("query", {}).get("categorymembers", []):
                if m["ns"] == 14 and d > 0: cats.append((m["title"], d - 1))
                elif m["ns"] == 0: out.append(m["title"])
            if "continue" not in res: break
            cont = {"cmcontinue": res["continue"]["cmcontinue"]}
    return out


def wikitexts(lang, titles, seed):
    rows = []
    titles = list(dict.fromkeys(t for t in titles if t))
    for i in range(0, len(titles), 50):
        res = api(lang, action="query", prop="revisions|pageprops", rvprop="content", rvslots="main", ppprop="wikibase_item",
                  redirects=1, titles="|".join(titles[i:i + 50]))
        for p in res.get("query", {}).get("pages", []):
            if p.get("missing"): continue
            rev = (p.get("revisions") or [{}])[0]
            text = rev.get("slots", {}).get("main", {}).get("content")
            if text:
                rows.append({"lang": lang, "title": p["title"], "qid": p.get("pageprops", {}).get("wikibase_item"), "seed": seed, "wikitext": text})
    return rows


LINK = re.compile(r"\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]")


def links_of(text):
    out = []
    for m in LINK.finditer(text):
        t = m.group(1).strip()
        if ":" in t: continue
        out.append(t[0].upper() + t[1:])
    return out


INFOBOX_FIELDS = re.compile(r"^\s*\|\s*(established_title\d?|established_date\d?|established|founded|founder|foundation|named_for|etymology)\s*=\s*(.+?)\s*$", re.M)


def towns():
    g = json.load(open("geo/places.geojson"))
    qids = [f["properties"]["qid"] for f in g["features"] if f["properties"].get("qid")]
    links = {}
    for i in range(0, len(qids), 50):
        url = "https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({"action": "wbgetentities", "ids": "|".join(qids[i:i + 50]),
                                                                            "props": "sitelinks", "sitefilter": "enwiki|afwiki", "format": "json"})
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=90) as r:
                j = json.loads(r.read().decode("utf-8"))
        except Exception as e:
            log("wikidata", e); continue
        for q, ent in j.get("entities", {}).items():
            sl = ent.get("sitelinks", {})
            links[q] = {"en": sl.get("enwiki", {}).get("title"), "af": sl.get("afwiki", {}).get("title")}
        time.sleep(0.3)
    log(f"towns: {len(links)} with sitelinks")
    by_title = {}
    for lang in ("en", "af"):
        titles = [v[lang] for v in links.values() if v[lang]]
        for r in wikitexts(lang, titles, "town"):
            by_title[(lang, r["title"])] = r
    rows = []
    for q, v in links.items():
        row = {"qid": q, "en": v["en"], "af": v["af"], "established": {}, "established_af": {}}
        for lang, key in (("en", "established"), ("af", "established_af")):
            r = by_title.get((lang, v[lang])) if v[lang] else None
            if not r: continue
            for m in INFOBOX_FIELDS.finditer(r["wikitext"][:20000]):
                row[key][m.group(1)] = m.group(2)[:300]
            row[f"lead_{lang}"] = re.split(r"\n==", r["wikitext"], 1)[0][-4000:]
        rows.append(row)
    with open(f"{OUT}/towns.jsonl", "w") as f:
        for r in rows: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    # whole town articles too: the source text for province facts ("did you know")
    return [r for r in by_title.values()]


def main():
    seeds = {"owner": owner_titles(), "extra": EXTRA}
    for cat, depth in CATEGORIES:
        m = category_members(cat, depth)
        log(f"{cat}: {len(m)} pages")
        seeds.setdefault("category", []).extend(m)
    rows = []
    for seed, titles in seeds.items():
        got = wikitexts("en", titles, seed)
        log(f"{seed}: {len(got)} of {len(set(titles))} pages")
        rows += got
    # one level down from the list pages (every battle in the list of battles, every heritage list ...)
    have = {r["title"] for r in rows}
    expand = []
    for r in rows:
        if r["title"].startswith(("List of battles", "List of heritage sites", "National heritage sites", "List of wars", "List of massacres",
                                  "List of disasters", "List of shipwrecks", "List of mountain", "List of cemeteries", "Xhosa Wars", "Anglo-Zulu War",
                                  "First Boer War", "Second Boer War", "Basotho Wars", "Sekhukhune Wars", "Military history of South Africa")):
            expand += [t for t in links_of(r["wikitext"]) if t not in have]
    got = wikitexts("en", expand, "list-link")
    log(f"list links: {len(got)} of {len(set(expand))} pages")
    rows += got
    rows += towns()
    n, part = 0, 0
    f = open(f"{OUT}/pages-{part}.jsonl", "w")
    for r in rows:
        f.write(json.dumps(r, ensure_ascii=False) + "\n"); n += 1
        if f.tell() > 60_000_000:
            f.close(); part += 1; f = open(f"{OUT}/pages-{part}.jsonl", "w")
    f.close()
    log(f"saved {n} pages in {part + 1} files")


if __name__ == "__main__":
    main()
