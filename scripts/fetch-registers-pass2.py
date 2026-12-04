#!/usr/bin/env python3
"""Second register pass (D18): retries the queries that timed out in pass 1 in smaller pieces,
and adds the kinds of topic the owner asked for on 3-4 Dec 2026.

Runs on GitHub's runner (.github/workflows/fetch-registers-pass2.yml); output goes to the
`registers-raw-2` branch as raw/registers2/{people.jsonl, topics.jsonl, log.txt}.

Changes from pass 1:
  * offices are queried one polity at a time
  * broad classes (organisation, school, church, settlement ...) use direct P31 only, one
    polity and one location pattern at a time
  * new classes: police, masonic lodges, floods, earthquakes, fires, droughts, bombings,
    skyscrapers and towers, national parks and reserves, legends, trials, sports teams
  * new patterns: things made by South African manufacturers (Rooivalk, Casspir ...),
    things invented or discovered by South Africans, literary works and foods of South
    African origin, species endemic to South Africa
"""
import json, os, time, urllib.parse, urllib.request

UA = "SA-History-Atlas/1.0 (https://github.com/divan-vdb/sa-history-atlas; register builder, pass 2)"
WDQS = "https://query.wikidata.org/sparql"
OUT = "raw/registers2"
os.makedirs(OUT, exist_ok=True)
LOG = open(f"{OUT}/log.txt", "w")


def log(*a):
    msg = " ".join(str(x) for x in a)
    print(msg, flush=True); LOG.write(msg + "\n"); LOG.flush()


def sparql(q, tries=5):
    data = urllib.parse.urlencode({"query": q, "format": "json"}).encode()
    for attempt in range(tries):
        try:
            req = urllib.request.Request(WDQS, data=data, headers={"User-Agent": UA, "Accept": "application/sparql-results+json"})
            with urllib.request.urlopen(req, timeout=120) as r:
                res = json.loads(r.read().decode("utf-8"))
            time.sleep(1.5)
            return [{k: v["value"] for k, v in row.items()} for row in res["results"]["bindings"]]
        except Exception as e:
            wait = 10 + attempt * 20
            log(f"  retry {attempt + 1}: {e}; waiting {wait}s")
            time.sleep(wait)
    raise RuntimeError("gave up")


def qid(uri): return uri.rsplit("/", 1)[-1]


# Polity QIDs exactly as resolved in pass 1 (raw/registers/polities.json on the registers-raw branch)
POLITIES = {
 "South Africa": "Q258",
 "Union of South Africa": "Q193619",
 "South African Republic": "Q550374",
 "Orange Free State": "Q218023",
 "Cape Colony": "Q370736",
 "Dutch Cape Colony": "Q4807130",
 "Colony of Natal": "Q1301901",
 "Natalia Republic": "Q1029847",
 "Zulu Kingdom": "Q729768",
 "Transvaal Colony": "Q1187978",
 "Orange River Colony": "Q1142179",
 "Griqualand West": "Q2547918",
 "Griqualand East": "Q5157575",
 "Stellaland": "Q1269234",
 "Nieuwe Republiek": "Q552157",
 "Transkei": "Q466551",
 "Bophuthatswana": "Q158236",
 "Venda": "Q358230",
 "Ciskei": "Q379042",
 "KwaZulu": "Q594798",
 "Gazankulu": "Q1348750",
 "Lebowa": "Q1433131",
 "KaNgwane": "Q1433125",
 "KwaNdebele": "Q1433142",
 "QwaQwa": "Q179548",
 "Kingdom of Mapungubwe": "Q98085401",
 "Mthethwa Paramountcy": "Q600562",
 "Ndwandwe": "Q3337519",
 "Mutapa Empire": "Q854468",
 "British Bechuanaland": "Q4530733",
 "Klein Vrystaat": "Q1493843",
 "Lydenburg Republic": "Q1836921",
 "Utrecht Republic": "Q1010624",
 "Republic of Upingtonia": "Q8146595",
 "Adam Kok's Land": "Q2678218",
 "Rehoboth": "Q403659",
 "Xhosa people": "Q207996",
 "Basutoland": "Q2340665"
}
# The polities used for topic queries (the rest rarely carry topic links and would cost hundreds of queries)
TOPIC_POLITIES = {k: POLITIES[k] for k in ["South Africa", "Union of South Africa", "South African Republic", "Orange Free State", "Cape Colony", "Dutch Cape Colony", "Colony of Natal", "Natalia Republic", "Zulu Kingdom", "Transvaal Colony", "Orange River Colony", "Griqualand West", "Transkei", "Bophuthatswana", "Venda", "Ciskei", "KwaZulu", "Basutoland"]}
SA = "Q258"
HUMAN = "?p wdt:P31 wd:Q5 . ?p wikibase:sitelinks ?sl . FILTER(?sl > 0)"

people, topics = {}, {}


def add(store, rows, var, reason):
    n0 = len(store)
    for r in rows:
        store.setdefault(qid(r[var]), set()).add(reason)
    return len(store) - n0


def run(store, var, reason, query):
    try:
        rows = sparql(query)
    except Exception as e:
        log(f"{reason}: FAILED {e}"); return
    log(f"{reason}: {len(rows)} rows, {add(store, rows, var, reason)} new")


# ------------------------------------------------------------------ people: offices, one polity at a time
for name, q in POLITIES.items():
    run(people, "p", "office", f"""SELECT DISTINCT ?p WHERE {{
      ?pos wdt:P1001 wd:{q} . ?p wdt:P39 ?pos . {HUMAN} }}""")
    run(people, "p", "office", f"""SELECT DISTINCT ?p WHERE {{
      ?pos wdt:P17 wd:{q} . ?p wdt:P39 ?pos . {HUMAN} }}""")
# members of South African political parties and organisations (catches exiles abroad)
run(people, "p", "party-member", f"""SELECT DISTINCT ?p WHERE {{
  ?party wdt:P31/wdt:P279? wd:Q7278 ; wdt:P17 wd:{SA} . ?p wdt:P102 ?party . {HUMAN} }}""")
run(people, "p", "member-of-sa-org", f"""SELECT DISTINCT ?p WHERE {{
  ?org wdt:P17 wd:{SA} . ?p wdt:P463 ?org . {HUMAN} }}""")
# people educated in South Africa (catches immigrants and visitors who studied here)
run(people, "p", "educated-in-sa", f"""SELECT DISTINCT ?p WHERE {{
  ?s wdt:P17 wd:{SA} . ?p wdt:P69 ?s . {HUMAN} }}""")

# ------------------------------------------------------------------ topics
LOCATION_PATTERNS = {
    "P17": "?e wdt:P17 wd:{c} .",
    "P1001": "?e wdt:P1001 wd:{c} .",
    "P131": "?e wdt:P131 ?a . ?a wdt:P17 wd:{c} .",
    "P276": "?e wdt:P276 ?l . ?l wdt:P17 wd:{c} .",
}
RETRY_DEEP = {  # P31/P279? as in pass 1, but one polity and one pattern at a time
    "coin": "Q41207", "monument": "Q4989906", "memorial": "Q5003624", "railway-station": "Q55488",
    "archaeological-site": "Q839954", "mosque": "Q32815", "temple": "Q44539", "sports-event": "Q16510064",
}
RETRY_FLAT = {  # very broad classes: direct P31 only
    "organisation": "Q43229", "school": "Q3914", "church": "Q16970", "settlement": "Q486972",
    "town": "Q3957", "city": "Q515", "village": "Q532", "municipality": "Q15284",
}
NEW_DEEP = {
    "police": "Q35535", "law-enforcement-agency": "Q732717", "masonic-lodge": "Q1454597",
    "flood": "Q8068", "earthquake": "Q7944", "wildfire": "Q169950", "fire": "Q3196", "drought": "Q43059",
    "storm": "Q81054", "tropical-cyclone": "Q8092", "bombing": "Q17912683", "car-bombing": "Q1088174",
    "attack": "Q645883", "skyscraper": "Q11303", "tower": "Q12518", "national-park": "Q46169",
    "nature-reserve": "Q179049", "protected-area": "Q473972", "world-heritage-site": "Q9259",
    "legend": "Q44342", "trial": "Q8016240", "legal-case": "Q2334719", "murder": "Q132821",
    "sports-team": "Q12973014", "national-team": "Q1194951", "stadium": "Q483110", "hospital": "Q16917",
    "prison": "Q40357", "airport": "Q1248784", "power-station": "Q159719", "military-unit": "Q176799",
    "military-base": "Q18691599", "radio-station": "Q14350", "television-station": "Q1616075",
}


def topic_class(name, cls, deep=True):
    step = "wdt:P31/wdt:P279?" if deep else "wdt:P31"
    total = 0
    for c in TOPIC_POLITIES.values():
        for pname, pat in LOCATION_PATTERNS.items():
            if c != SA and pname in ("P131", "P276"):
                continue  # historical polities rarely use these; saves hundreds of queries
            q = f"""SELECT DISTINCT ?e WHERE {{ ?e {step} wd:{cls} . {pat.format(c=c)}
              ?e wikibase:sitelinks ?sl . FILTER(?sl > 0) }}"""
            try:
                rows = sparql(q)
            except Exception as e:
                log(f"topic {name} [{c} {pname}]: FAILED {e}"); continue
            total += add(topics, rows, "e", name)
    log(f"topic {name}: {total} new")


for name, cls in RETRY_DEEP.items():
    topic_class(name, cls, deep=True)
for name, cls in RETRY_FLAT.items():
    topic_class(name, cls, deep=False)
for name, cls in NEW_DEEP.items():
    topic_class(name, cls, deep=True)

# special patterns
POL = " ".join(f"wd:{q}" for q in POLITIES.values())
run(topics, "e", "made-by-sa-manufacturer", f"""SELECT DISTINCT ?e WHERE {{
  VALUES ?c {{ {POL} }} ?e wdt:P176 ?m . ?m wdt:P17 ?c . ?e wikibase:sitelinks ?sl . FILTER(?sl > 0) }}""")
run(topics, "e", "invented-or-discovered-by-south-african", f"""SELECT DISTINCT ?e WHERE {{
  VALUES ?c {{ {POL} }} {{ ?e wdt:P61 ?who }} UNION {{ ?e wdt:P575 ?d . ?e wdt:P61 ?who }} . ?who wdt:P27 ?c .
  ?e wikibase:sitelinks ?sl . FILTER(?sl > 0) }}""")
run(topics, "e", "literary-work-from-sa", f"""SELECT DISTINCT ?e WHERE {{
  ?e wdt:P31/wdt:P279? wd:Q7725634 ; wdt:P495 wd:{SA} . ?e wikibase:sitelinks ?sl . FILTER(?sl > 1) }}""")
run(topics, "e", "literary-work-by-sa-author", f"""SELECT DISTINCT ?e WHERE {{
  ?e wdt:P31 wd:Q7725634 ; wdt:P50 ?a . ?a wdt:P27 wd:{SA} . ?e wikibase:sitelinks ?sl . FILTER(?sl > 1) }}""")
run(topics, "e", "food-or-drink-from-sa", f"""SELECT DISTINCT ?e WHERE {{
  VALUES ?k {{ wd:Q2095 wd:Q40050 wd:Q746549 }} ?e wdt:P31/wdt:P279? ?k ; wdt:P495 wd:{SA} .
  ?e wikibase:sitelinks ?sl . FILTER(?sl > 0) }}""")
run(topics, "e", "endemic-species", f"""SELECT DISTINCT ?e WHERE {{
  ?e wdt:P183 wd:{SA} . ?e wikibase:sitelinks ?sl . FILTER(?sl > 5) }}""")
run(topics, "e", "national-symbol", f"""SELECT DISTINCT ?e WHERE {{
  wd:{SA} ?prop ?e . VALUES ?prop {{ wdt:P1451 wdt:P85 wdt:P237 wdt:P163 wdt:P1584 }} }}""")

# ------------------------------------------------------------------ details (same fields as pass 1)
PFIELDS = """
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
TFIELDS = """
SELECT ?e ?sl ?en ?af ?desc ?when ?start ?end ?inception ?coord ?enwiki ?afwiki WHERE {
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


def details(store, query, var, path, tag, batch):
    ids, seen = sorted(store), set()
    with open(path, "w") as f:
        for i in range(0, len(ids), batch):
            chunk = ids[i:i + batch]
            try:
                rows = sparql(query % " ".join(f"wd:{q}" for q in chunk))
            except Exception as e:
                log(f"  {path} batch {i}: FAILED {e}"); continue
            for r in rows:
                q = qid(r[var])
                if q in seen:
                    continue
                seen.add(q)
                r["qid"] = q; r.pop(var, None)
                r[tag] = sorted(store.get(q, []))
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
    log(f"{path}: wrote {len(seen)} of {len(ids)}")


details(people, PFIELDS, "p", f"{OUT}/people.jsonl", "reasons", 150)
details(topics, TFIELDS, "e", f"{OUT}/topics.jsonl", "classes", 200)
log("done")
