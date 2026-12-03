#!/usr/bin/env python3
"""Scan Wikidata for every person and topic tied to South African history (D18).

Runs on GitHub's runner (.github/workflows/fetch-registers.yml), because Claude's
workspace cannot reach Wikidata. Wikidata/Wikipedia are a *starting map* only (D7):
every entry still has to be researched and verified before it becomes a record.

Output (raw/registers/):
  polities.json       title -> QID for the states and polities used as filters
  people.jsonl        one person per line, with dates, places, occupations, offices
  topics.jsonl        one event, law, place, mine, monument, currency... per line
  log.txt             what each query returned (or why it failed)
"""
import json, os, sys, time, urllib.parse, urllib.request

UA = "SA-History-Atlas/1.0 (https://github.com/divan-vdb/sa-history-atlas; register builder)"
WDQS = "https://query.wikidata.org/sparql"
WPAPI = "https://en.wikipedia.org/w/api.php"
OUT = "raw/registers"
os.makedirs(OUT, exist_ok=True)
LOG = open(f"{OUT}/log.txt", "w")

def log(*a):
    msg = " ".join(str(x) for x in a)
    print(msg); LOG.write(msg + "\n"); LOG.flush()

def http(url, data=None, accept="application/json", tries=6):
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, data=data, headers={"User-Agent": UA, "Accept": accept})
            with urllib.request.urlopen(req, timeout=300) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:
            wait = 5 + attempt * 10
            log(f"  retry {attempt + 1} after error: {e}; waiting {wait}s")
            time.sleep(wait)
    raise RuntimeError(f"giving up: {url[:120]}")

def sparql(q):
    data = urllib.parse.urlencode({"query": q, "format": "json"}).encode()
    res = http(WDQS, data=data, accept="application/sparql-results+json")
    time.sleep(1)
    return [{k: v["value"] for k, v in row.items()} for row in res["results"]["bindings"]]

def qid(uri): return uri.rsplit("/", 1)[-1]

# ------------------------------------------------------------------ polities
POLITY_TITLES = [
    "South Africa", "Union of South Africa", "South African Republic", "Orange Free State", "Cape Colony",
    "Dutch Cape Colony", "Colony of Natal", "Natalia Republic", "Zulu Kingdom", "Transvaal Colony",
    "Orange River Colony", "Griqualand West", "Griqualand East", "Stellaland", "Nieuwe Republiek", "Goshen (state)",
    "Transkei", "Bophuthatswana", "Venda", "Ciskei", "KwaZulu", "Gazankulu", "Lebowa", "KaNgwane", "KwaNdebele",
    "QwaQwa", "Kingdom of Mapungubwe", "Mthethwa Paramountcy", "Ndwandwe", "Maroteng", "Mutapa Empire",
    "British Bechuanaland", "Klein Vrystaat", "Lydenburg Republic", "Zoutpansberg (republic)", "Winburg-Potchefstroom",
    "Utrecht Republic", "Republic of Upingtonia", "Adam Kok's Land", "Rehoboth", "Xhosa people", "Basutoland", "Swaziland (protectorate)",
]
def titles_to_qids(titles):
    out = {}
    for i in range(0, len(titles), 40):
        chunk = titles[i:i + 40]
        q = urllib.parse.urlencode({"action": "query", "prop": "pageprops", "ppprop": "wikibase_item", "redirects": 1,
                                    "titles": "|".join(chunk), "format": "json"})
        res = http(f"{WPAPI}?{q}")
        norm = {n["from"]: n["to"] for n in res["query"].get("normalized", [])}
        redir = {r["from"]: r["to"] for r in res["query"].get("redirects", [])}
        pages = {p["title"]: p.get("pageprops", {}).get("wikibase_item") for p in res["query"]["pages"].values()}
        for t in chunk:
            tt = redir.get(norm.get(t, t), norm.get(t, t))
            if pages.get(tt): out[t] = pages[tt]
    return out

polities = titles_to_qids(POLITY_TITLES)
json.dump(polities, open(f"{OUT}/polities.json", "w"), indent=1)
log("polities resolved:", len(polities), "of", len(POLITY_TITLES), "missing:", [t for t in POLITY_TITLES if t not in polities])
POL = " ".join(f"wd:{q}" for q in polities.values())
SA = "wd:" + polities.get("South Africa", "Q258")

# ------------------------------------------------------------------ people: candidate ids
people = {}  # qid -> set of reasons
def collect(name, query):
    try:
        rows = sparql(query)
    except Exception as e:
        log(f"{name}: FAILED {e}"); return
    n0 = len(people)
    for r in rows:
        people.setdefault(qid(r["p"]), set()).add(name)
    log(f"{name}: {len(rows)} rows, {len(people) - n0} new, total {len(people)}")

HUMAN_WITH_ARTICLE = "?p wdt:P31 wd:Q5 . ?p wikibase:sitelinks ?sl . FILTER(?sl > 0)"
collect("citizen", f"SELECT DISTINCT ?p WHERE {{ VALUES ?c {{ {POL} }} ?p wdt:P27 ?c . {HUMAN_WITH_ARTICLE} }}")
collect("born-in-sa", f"SELECT DISTINCT ?p WHERE {{ ?p wdt:P19 ?b . ?b wdt:P17 {SA} . {HUMAN_WITH_ARTICLE} }}")
collect("died-in-sa", f"SELECT DISTINCT ?p WHERE {{ ?p wdt:P20 ?b . ?b wdt:P17 {SA} . {HUMAN_WITH_ARTICLE} }}")
collect("office", f"SELECT DISTINCT ?p WHERE {{ VALUES ?j {{ {POL} }} ?p wdt:P39 ?pos . {{ ?pos wdt:P1001 ?j }} UNION {{ ?pos wdt:P17 ?j }} . {HUMAN_WITH_ARTICLE} }}")
collect("ethnic-group-sa", f"SELECT DISTINCT ?p WHERE {{ ?p wdt:P172 ?g . ?g wdt:P17 {SA} . {HUMAN_WITH_ARTICLE} }}")
collect("residence-sa", f"SELECT DISTINCT ?p WHERE {{ ?p wdt:P551 ?r . ?r wdt:P17 {SA} . {HUMAN_WITH_ARTICLE} }}")

# ------------------------------------------------------------------ people: details in batches
FIELDS = """
SELECT ?p ?sl ?en ?af ?desc ?birth ?death ?bplace ?bplaceLabel ?bcoord ?dplace ?dplaceLabel ?dcoord ?enwiki ?afwiki
  (GROUP_CONCAT(DISTINCT ?occL; SEPARATOR="|") AS ?occ)
  (GROUP_CONCAT(DISTINCT ?posL; SEPARATOR="|") AS ?pos)
  (GROUP_CONCAT(DISTINCT ?citL; SEPARATOR="|") AS ?cit)
WHERE {
  VALUES ?p { %s }
  ?p wikibase:sitelinks ?sl .
  OPTIONAL { ?p rdfs:label ?en FILTER(LANG(?en) = "en") }
  OPTIONAL { ?p rdfs:label ?af FILTER(LANG(?af) = "af") }
  OPTIONAL { ?p schema:description ?desc FILTER(LANG(?desc) = "en") }
  OPTIONAL { ?p wdt:P569 ?birth } OPTIONAL { ?p wdt:P570 ?death }
  OPTIONAL { ?p wdt:P19 ?bplace . ?bplace rdfs:label ?bplaceLabel FILTER(LANG(?bplaceLabel) = "en") OPTIONAL { ?bplace wdt:P625 ?bcoord } }
  OPTIONAL { ?p wdt:P20 ?dplace . ?dplace rdfs:label ?dplaceLabel FILTER(LANG(?dplaceLabel) = "en") OPTIONAL { ?dplace wdt:P625 ?dcoord } }
  OPTIONAL { ?enwiki schema:about ?p ; schema:isPartOf <https://en.wikipedia.org/> }
  OPTIONAL { ?afwiki schema:about ?p ; schema:isPartOf <https://af.wikipedia.org/> }
  OPTIONAL { ?p wdt:P106 ?o . ?o rdfs:label ?occL FILTER(LANG(?occL) = "en") }
  OPTIONAL { ?p wdt:P39 ?ps . ?ps rdfs:label ?posL FILTER(LANG(?posL) = "en") }
  OPTIONAL { ?p wdt:P27 ?ct . ?ct rdfs:label ?citL FILTER(LANG(?citL) = "en") }
}
GROUP BY ?p ?sl ?en ?af ?desc ?birth ?death ?bplace ?bplaceLabel ?bcoord ?dplace ?dplaceLabel ?dcoord ?enwiki ?afwiki
"""
def details(ids, path, reasons, batch=150):
    seen = set()
    with open(path, "w") as f:
        for i in range(0, len(ids), batch):
            chunk = ids[i:i + batch]
            try:
                rows = sparql(FIELDS % " ".join(f"wd:{q}" for q in chunk))
            except Exception as e:
                log(f"  batch {i}: FAILED {e}"); continue
            for r in rows:
                q = qid(r["p"])
                if q in seen: continue  # keep the first row when dates or places have several values
                seen.add(q)
                r["qid"] = q; r.pop("p", None)
                r["reasons"] = sorted(reasons.get(q, []))
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
            if i % 3000 == 0: log(f"  {path}: {i + len(chunk)} / {len(ids)}")
    log(f"{path}: wrote {len(seen)}")

details(sorted(people), f"{OUT}/people.jsonl", people)

# ------------------------------------------------------------------ topics
CLASSES = {
    "battle": "Q178561", "war": "Q198", "siege": "Q188055", "massacre": "Q3199915", "rebellion": "Q124734",
    "uprising": "Q1323212", "protest": "Q273120", "strike": "Q49776", "riot": "Q124757", "treaty": "Q131569",
    "peace-treaty": "Q625298", "election": "Q40231", "referendum": "Q43109", "natural-disaster": "Q8065",
    "disaster": "Q3839081", "epidemic": "Q44512", "shipwreck": "Q852190", "terrorist-attack": "Q2223653",
    "assassination": "Q3882219", "law": "Q820655", "constitution": "Q7755", "currency": "Q8142", "coin": "Q41207",
    "mine": "Q820477", "diamond": "Q5283", "gold-rush": "Q216986", "monument": "Q4989906", "memorial": "Q5003624",
    "museum": "Q33506", "fort": "Q57821", "blockhouse": "Q1067009", "castle": "Q23413", "dam": "Q12323",
    "bridge": "Q12280", "mountain-pass": "Q133056", "lighthouse": "Q39715", "railway-line": "Q728937",
    "railway-station": "Q55488", "harbour": "Q283202", "archaeological-site": "Q839954", "rock-art": "Q2627570",
    "concentration-camp": "Q152081", "internment-camp": "Q1378239", "mission-station": "Q2363036",
    "political-party": "Q7278", "organisation": "Q43229", "newspaper": "Q11032", "university": "Q3918",
    "school": "Q3914", "church": "Q16970", "mosque": "Q32815", "synagogue": "Q34627", "temple": "Q44539",
    "sports-event": "Q16510064", "historical-period": "Q11514315", "movement": "Q2198291", "commission": "Q1752346",
    "ship": "Q11446", "settlement": "Q486972", "colony": "Q133156", "homeland": "Q1093294",
}
TOPIC_FIELDS = """
SELECT ?e ?sl ?en ?af ?desc ?when ?start ?end ?inception ?coord ?enwiki ?afwiki
WHERE {
  VALUES ?e { %s }
  ?e wikibase:sitelinks ?sl .
  OPTIONAL { ?e rdfs:label ?en FILTER(LANG(?en) = "en") }
  OPTIONAL { ?e rdfs:label ?af FILTER(LANG(?af) = "af") }
  OPTIONAL { ?e schema:description ?desc FILTER(LANG(?desc) = "en") }
  OPTIONAL { ?e wdt:P585 ?when } OPTIONAL { ?e wdt:P580 ?start } OPTIONAL { ?e wdt:P582 ?end } OPTIONAL { ?e wdt:P571 ?inception }
  OPTIONAL { ?e wdt:P625 ?coord }
  OPTIONAL { ?enwiki schema:about ?e ; schema:isPartOf <https://en.wikipedia.org/> }
  OPTIONAL { ?afwiki schema:about ?e ; schema:isPartOf <https://af.wikipedia.org/> }
}
"""
topics = {}
for name, cls in CLASSES.items():
    q = f"""SELECT DISTINCT ?e WHERE {{
      VALUES ?c {{ {POL} }}
      ?e wdt:P31/wdt:P279? wd:{cls} .
      {{ ?e wdt:P17 ?c }} UNION {{ ?e wdt:P1001 ?c }} UNION {{ ?e wdt:P276 ?l . ?l wdt:P17 ?c }} UNION {{ ?e wdt:P131 ?a . ?a wdt:P17 ?c }}
      ?e wikibase:sitelinks ?sl . FILTER(?sl > 0)
    }}"""
    try:
        rows = sparql(q)
    except Exception as e:
        log(f"topic {name}: FAILED {e}"); continue
    for r in rows: topics.setdefault(qid(r["e"]), set()).add(name)
    log(f"topic {name}: {len(rows)}")

TOPIC_FIELDS_Q = TOPIC_FIELDS
def topic_details(ids, path, batch=200):
    seen = set()
    with open(path, "w") as f:
        for i in range(0, len(ids), batch):
            chunk = ids[i:i + batch]
            try:
                rows = sparql(TOPIC_FIELDS_Q % " ".join(f"wd:{q}" for q in chunk))
            except Exception as e:
                log(f"  topics batch {i}: FAILED {e}"); continue
            for r in rows:
                q = qid(r["e"])
                if q in seen: continue
                seen.add(q)
                r["qid"] = q; r.pop("e", None)
                r["classes"] = sorted(topics.get(q, []))
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
    log(f"{path}: wrote {len(seen)}")

topic_details(sorted(topics), f"{OUT}/topics.jsonl")
log("done")
