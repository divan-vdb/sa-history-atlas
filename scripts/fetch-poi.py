#!/usr/bin/env python3
"""Points of interest across South Africa, Lesotho and Eswatini, with summaries and open-licence images.

Runs on GitHub's runner (.github/workflows/fetch-poi.yml): Claude's workspace cannot reach Wikidata,
Wikipedia or Wikimedia Commons. Output goes to the `poi-raw` branch as raw/poi/:
  items.jsonl     one line per Wikidata item with coordinates and an English Wikipedia article
  summaries.jsonl Wikipedia page summaries (EN, and AF where an Afrikaans article exists)
  images.jsonl    Commons file metadata: thumbnail URL, author, licence, licence URL, and whether the
                  file depicts a human (photos of real people are not used on the map)
  records.jsonl   the same image lookup for the atlas's own records (from their Wikipedia sources)
  log.txt
scripts/build-poi.py turns this into geo/poi.geojson and data/media.json.
Wikidata and Wikipedia are a starting map only (plan D7): these points are marked unverified.
"""
import json, os, re, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

UA = "SA-History-Atlas/1.0 (https://github.com/divan-vdb/sa-history-atlas; points of interest)"
WDQS = "https://query.wikidata.org/sparql"
OUT = "raw/poi"
os.makedirs(OUT, exist_ok=True)
LOG = open(f"{OUT}/log.txt", "w")
BOX = ("Point(16.2 -35.2)", "Point(33.2 -21.9)")  # south-west and north-east corners


def log(*a):
    msg = " ".join(str(x) for x in a)
    print(msg, flush=True); LOG.write(msg + "\n"); LOG.flush()


def get(url, data=None, tries=4, timeout=60, accept="application/json"):
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, data=data, headers={"User-Agent": UA, "Accept": accept})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            wait = 5 + attempt * 15
            log(f"  {e.code} on {url[:90]}; retry in {wait}s"); time.sleep(wait)
        except Exception as e:
            wait = 5 + attempt * 15
            log(f"  {e} on {url[:90]}; retry in {wait}s"); time.sleep(wait)
    return None


def sparql(q):
    data = urllib.parse.urlencode({"query": q, "format": "json"}).encode()
    res = get(WDQS, data=data, timeout=180, accept="application/sparql-results+json")
    time.sleep(1.5)
    if res is None: return None
    return [{k: v["value"] for k, v in row.items()} for row in res["results"]["bindings"]]


# kind used on the map -> Wikidata classes (instance of, or of a subclass)
CLASSES = {
 "battle": ["Q178561", "Q188055"],                       # battle, siege
 "massacre": ["Q3199915"],
 "conflict-event": ["Q124734", "Q124757", "Q273120", "Q49776", "Q2223653", "Q3882219"],  # uprising, riot, protest, strike, terrorist attack, assassination
 "disaster": ["Q3839081", "Q171558", "Q8068", "Q7944", "Q744913", "Q1078765", "Q179057", "Q168983"],  # disaster, accident, flood, earthquake, aviation accident, train wreck, explosion, conflagration
 "archaeology": ["Q839954", "Q2319498", "Q1137479"],     # archaeological site, palaeontological site, rock art
 "cave": ["Q35509"],
 "monument": ["Q4989906", "Q5003624", "Q179700"],        # monument, memorial, statue
 "museum": ["Q33506"],
 "fort": ["Q57821", "Q23413"],                           # fortification, castle
 "mine": ["Q820477"],
 "religious": ["Q16970", "Q2977", "Q44613", "Q32815", "Q20819922"],  # church building, cathedral, monastery, mosque, mission station
 "nature": ["Q46169", "Q179049", "Q167346", "Q34038", "Q133056", "Q55818"],  # national park, nature reserve, botanical garden, waterfall, mountain pass, impact crater
 "shipwreck": ["Q852190"],
 "lighthouse": ["Q39715"],
 "dam": ["Q12323"],
 "bridge": ["Q12280"],
 "prison": ["Q40357"],
 "university": ["Q3918"],
 "stadium": ["Q483110"],
 "historic-house": ["Q3947", "Q16560", "Q1802963", "Q41176"],  # house, palace, mansion, building
 "cemetery": ["Q39614", "Q1707610", "Q19817101", "Q173387"],   # cemetery, war cemetery, burial ground (mass grave), grave
 "mountain": ["Q46831", "Q8502", "Q207326", "Q1595289"],     # mountain range, mountain, summit, mountain peak
}

Q_CLASS = """
SELECT DISTINCT ?item ?coord ?article ?afArticle ?sl ?image ?date ?enLabel ?afLabel WHERE {
  VALUES ?cls { %(classes)s }
  SERVICE wikibase:box {
    ?item wdt:P625 ?coord .
    bd:serviceParam wikibase:cornerSouthWest "%(sw)s"^^geo:wktLiteral .
    bd:serviceParam wikibase:cornerNorthEast "%(ne)s"^^geo:wktLiteral .
  }
  ?item wdt:P31/wdt:P279%(path)s ?cls .
  ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> .
  OPTIONAL { ?afArticle schema:about ?item ; schema:isPartOf <https://af.wikipedia.org/> . }
  ?item wikibase:sitelinks ?sl .
  OPTIONAL { ?item wdt:P18 ?image }
  OPTIONAL { ?item wdt:P585|wdt:P580|wdt:P571 ?date }
  OPTIONAL { ?item rdfs:label ?enLabel FILTER(lang(?enLabel) = "en") }
  OPTIONAL { ?item rdfs:label ?afLabel FILTER(lang(?afLabel) = "af") }
}
"""

# Anything with an official heritage designation (national and provincial heritage sites ...)
Q_HERITAGE = """
SELECT DISTINCT ?item ?coord ?article ?afArticle ?sl ?image ?date ?enLabel ?afLabel WHERE {
  SERVICE wikibase:box {
    ?item wdt:P625 ?coord .
    bd:serviceParam wikibase:cornerSouthWest "%(sw)s"^^geo:wktLiteral .
    bd:serviceParam wikibase:cornerNorthEast "%(ne)s"^^geo:wktLiteral .
  }
  ?item wdt:P1435 ?heritage .
  ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> .
  OPTIONAL { ?afArticle schema:about ?item ; schema:isPartOf <https://af.wikipedia.org/> . }
  ?item wikibase:sitelinks ?sl .
  OPTIONAL { ?item wdt:P18 ?image }
  OPTIONAL { ?item wdt:P585|wdt:P580|wdt:P571 ?date }
  OPTIONAL { ?item rdfs:label ?enLabel FILTER(lang(?enLabel) = "en") }
  OPTIONAL { ?item rdfs:label ?afLabel FILTER(lang(?afLabel) = "af") }
}
"""


def title_of(url):
    return urllib.parse.unquote(url.rsplit("/wiki/", 1)[-1]) if url else None


def fetch_items():
    items = {}
    jobs = [(k, Q_CLASS % {"classes": " ".join(f"wd:{c}" for c in cls), "sw": BOX[0], "ne": BOX[1], "path": "*"}) for k, cls in CLASSES.items()]
    jobs.append(("heritage", Q_HERITAGE % {"sw": BOX[0], "ne": BOX[1]}))
    for kind, q in jobs:
        t0 = time.time()
        rows = sparql(q)
        if rows is None and "wdt:P279*" in q:
            log(f"{kind}: subclass walk failed; trying direct classes"); rows = sparql(q.replace("wdt:P31/wdt:P279*", "wdt:P31"))
        if rows is None: log(f"{kind}: FAILED"); continue
        n0 = len(items)
        for r in rows:
            q_ = r["item"].rsplit("/", 1)[-1]
            it = items.setdefault(q_, {"qid": q_, "kinds": [], "coord": r["coord"], "en": title_of(r.get("article")), "af": title_of(r.get("afArticle")),
                                       "sl": int(r.get("sl", 0)), "image": None, "dates": [], "en_label": r.get("enLabel"), "af_label": r.get("afLabel")})
            if kind not in it["kinds"]: it["kinds"].append(kind)
            if r.get("image") and not it["image"]: it["image"] = urllib.parse.unquote(r["image"].rsplit("/", 1)[-1])
            if r.get("date") and r["date"][:5] not in [d[:5] for d in it["dates"]]: it["dates"].append(r["date"])
        log(f"{kind}: {len(rows)} rows, {len(items) - n0} new items ({time.time() - t0:.0f}s)")
    return items


def summary(lang, title):
    url = f"https://{lang}.wikipedia.org/api/rest_v1/page/summary/{urllib.parse.quote(title.replace(' ', '_'), safe='')}"
    s = get(url, tries=3, timeout=30)
    if not s: return None
    return {"lang": lang, "title": title, "display": s.get("title"), "extract": s.get("extract"), "description": s.get("description"),
            "url": s.get("content_urls", {}).get("desktop", {}).get("page"), "type": s.get("type")}


def commons_meta(files):
    """Thumbnail, author, licence and categories for up to 50 Commons files per request."""
    out = {}
    for i in range(0, len(files), 50):
        batch = files[i:i + 50]
        params = {"action": "query", "format": "json", "prop": "imageinfo|categories|info", "iiprop": "url|extmetadata|size|mime",
                  "iiurlwidth": "800", "cllimit": "max", "titles": "|".join("File:" + f for f in batch)}
        res = get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params), timeout=60)
        if not res: continue
        for page in res.get("query", {}).get("pages", {}).values():
            name = page.get("title", "")[5:]
            ii = (page.get("imageinfo") or [{}])[0]
            md = ii.get("extmetadata", {})
            val = lambda k: re.sub(r"<[^>]+>", "", md.get(k, {}).get("value", "")).strip()
            out[name] = {"file": name, "pageid": page.get("pageid"), "thumb": ii.get("thumburl"), "url": ii.get("url"), "page": ii.get("descriptionurl"),
                         "width": ii.get("width"), "height": ii.get("height"), "mime": ii.get("mime"),
                         "author": val("Artist")[:200], "credit": val("Credit")[:200], "licence": val("LicenseShortName"),
                         "licence_url": md.get("LicenseUrl", {}).get("value", ""), "date": val("DateTimeOriginal")[:40],
                         "categories": [c["title"][9:] for c in page.get("categories", [])]}
        time.sleep(0.5)
    return out


def depicts_humans(meta):
    """Mark files whose structured data says they depict a human, or whose categories look like portraits."""
    pageids = {m["pageid"]: k for k, m in meta.items() if m.get("pageid")}
    depicted = {}
    ids = list(pageids)
    for i in range(0, len(ids), 50):
        mids = "|".join(f"M{p}" for p in ids[i:i + 50])
        res = get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({"action": "wbgetentities", "format": "json", "ids": mids, "props": "claims"}), timeout=60)
        for mid, ent in (res or {}).get("entities", {}).items():
            qs = [c["mainsnak"].get("datavalue", {}).get("value", {}).get("id") for c in (ent.get("statements") or ent.get("claims") or {}).get("P180", [])]
            depicted[pageids.get(int(mid[1:]))] = [q for q in qs if q]
        time.sleep(0.3)
    all_q = sorted({q for qs in depicted.values() for q in qs})
    humans = set()
    for i in range(0, len(all_q), 200):
        vals = " ".join(f"wd:{q}" for q in all_q[i:i + 200])
        rows = sparql(f"SELECT ?q WHERE {{ VALUES ?q {{ {vals} }} ?q wdt:P31 wd:Q5 . }}") or []
        humans |= {r["q"].rsplit("/", 1)[-1] for r in rows}
    portrait = re.compile(r"portrait|headshot|\bpeople\b|\bmen\b|\bwomen\b|\bpersons?\b|politicians|selfies?", re.I)
    for k, m in meta.items():
        d = depicted.get(k, [])
        m["depicts"] = d
        m["depicts_human"] = any(q in humans for q in d) or any(portrait.search(c) for c in m["categories"])


def main():
    items = fetch_items()
    with open(f"{OUT}/items.jsonl", "w") as f:
        for it in items.values(): f.write(json.dumps(it, ensure_ascii=False) + "\n")
    log(f"items: {len(items)}")

    # the atlas's own records: Wikipedia titles from their sources
    rec_titles = {}
    try:
        idx = json.load(open("data/index.json"))
        srcs = {s["id"]: s for s in json.load(open("data/" + idx["sources"]))}
        for fn in idx["files"]:
            for rec in json.load(open("data/" + fn)):
                if rec.get("kind") in ("person", "appearance"): continue  # no photos of real people
                for sid in rec.get("sources", []):
                    u = srcs.get(sid, {}).get("url", "")
                    m = re.match(r"https://en\.wikipedia\.org/wiki/(.+)$", u)
                    if m: rec_titles.setdefault(rec["id"], urllib.parse.unquote(m.group(1)).replace("_", " ")); break
    except Exception as e:
        log("records:", e)
    rec_rows = []
    titles = sorted(set(rec_titles.values()))
    for i in range(0, len(titles), 50):
        params = {"action": "query", "format": "json", "prop": "pageprops|pageimages", "piprop": "name", "redirects": 1, "titles": "|".join(titles[i:i + 50])}
        res = get("https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode(params)) or {}
        norm = {n["from"]: n["to"] for n in res.get("query", {}).get("normalized", []) + res.get("query", {}).get("redirects", [])}
        pages = {p["title"]: p for p in res.get("query", {}).get("pages", {}).values()}
        for rid, t in rec_titles.items():
            if t not in titles[i:i + 50]: continue
            t2 = norm.get(norm.get(t, t), norm.get(t, t))
            p = pages.get(t2, {})
            rec_rows.append({"id": rid, "title": t2, "qid": p.get("pageprops", {}).get("wikibase_item"), "image": p.get("pageimage")})
    log(f"records with a Wikipedia source: {len(rec_rows)}")

    # summaries
    pairs = [("en", it["en"]) for it in items.values() if it["en"]] + [("af", it["af"]) for it in items.values() if it["af"]]
    t0 = time.time()
    with ThreadPoolExecutor(max_workers=8) as ex, open(f"{OUT}/summaries.jsonl", "w") as f:
        for n, s in enumerate(ex.map(lambda p: summary(*p), pairs)):
            if s: f.write(json.dumps(s, ensure_ascii=False) + "\n")
            if n % 500 == 0: log(f"  summaries {n}/{len(pairs)} ({time.time() - t0:.0f}s)")
    log(f"summaries done in {time.time() - t0:.0f}s")

    # images
    files = sorted({it["image"] for it in items.values() if it["image"]} | {r["image"] for r in rec_rows if r.get("image")})
    meta = commons_meta(files)
    depicts_humans(meta)
    with open(f"{OUT}/images.jsonl", "w") as f:
        for m in meta.values(): f.write(json.dumps(m, ensure_ascii=False) + "\n")
    with open(f"{OUT}/records.jsonl", "w") as f:
        for r in rec_rows: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    log(f"images: {len(meta)} files, {sum(1 for m in meta.values() if m['depicts_human'])} depict people (not used)")


if __name__ == "__main__":
    main()
