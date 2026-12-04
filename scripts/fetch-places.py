#!/usr/bin/env python3
"""Towns and cities for the map's settlement layer.

Runs on GitHub's runner (.github/workflows/fetch-places.yml), because Claude's workspace cannot
reach Wikidata. Output goes to the `places-raw` branch as raw/places/{settlements.jsonl, log.txt};
scripts/build-places.py turns it into geo/places.geojson.

For every human settlement in South Africa, Lesotho and Eswatini with coordinates, it keeps the
English and Afrikaans names, population, inception (founding) date, the kind of settlement and
the number of Wikipedia editions (a rough measure of how well known a place is).
"""
import json, os, time, urllib.parse, urllib.request

UA = "SA-History-Atlas/1.0 (https://github.com/divan-vdb/sa-history-atlas; settlement layer)"
WDQS = "https://query.wikidata.org/sparql"
OUT = "raw/places"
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
            with urllib.request.urlopen(req, timeout=180) as r:
                res = json.loads(r.read().decode("utf-8"))
            time.sleep(1.5)
            return [{k: v["value"] for k, v in row.items()} for row in res["results"]["bindings"]]
        except Exception as e:
            wait = 10 + attempt * 20
            log(f"  retry {attempt + 1}: {e}; waiting {wait}s")
            time.sleep(wait)
    return None


COUNTRIES = {"ZA": "Q258", "LS": "Q1013", "SZ": "Q1050"}

MAIN = """
SELECT ?item ?en ?af ?coord ?pop ?popDate ?inc ?sl ?t ?tLabel ?admin WHERE {
  ?item wdt:P17 wd:%(c)s ; wdt:P625 ?coord ; wdt:P31 ?t .
  ?t wdt:P279* wd:Q486972 .
  FILTER NOT EXISTS { ?item wdt:P576 ?dissolved }
  OPTIONAL { ?item rdfs:label ?en FILTER(lang(?en) = "en") }
  OPTIONAL { ?item rdfs:label ?af FILTER(lang(?af) = "af") }
  OPTIONAL { ?item p:P1082 ?ps . ?ps ps:P1082 ?pop . OPTIONAL { ?ps pq:P585 ?popDate } }
  OPTIONAL { ?item wdt:P571 ?inc }
  OPTIONAL { ?item wdt:P131 ?admin }
  ?item wikibase:sitelinks ?sl .
  OPTIONAL { ?t rdfs:label ?tLabel FILTER(lang(?tLabel) = "en") }
}
"""

# Fallback if the subclass walk times out: direct P31 on the common settlement classes.
FALLBACK_CLASSES = ["Q515", "Q3957", "Q532", "Q1549591", "Q5119", "Q486972", "Q1637706", "Q3184121", "Q13218690"]
FALLBACK = """
SELECT ?item ?en ?af ?coord ?pop ?popDate ?inc ?sl ?t ?admin WHERE {
  VALUES ?t { %(classes)s }
  ?item wdt:P17 wd:%(c)s ; wdt:P625 ?coord ; wdt:P31 ?t .
  OPTIONAL { ?item rdfs:label ?en FILTER(lang(?en) = "en") }
  OPTIONAL { ?item rdfs:label ?af FILTER(lang(?af) = "af") }
  OPTIONAL { ?item p:P1082 ?ps . ?ps ps:P1082 ?pop . OPTIONAL { ?ps pq:P585 ?popDate } }
  OPTIONAL { ?item wdt:P571 ?inc }
  OPTIONAL { ?item wdt:P131 ?admin }
  ?item wikibase:sitelinks ?sl .
}
"""

# Items with a population but none of the settlement classes (census "main places", towns typed oddly).
WITH_POP = """
SELECT ?item ?en ?af ?coord ?pop ?popDate ?inc ?sl ?t ?tLabel ?admin WHERE {
  ?item wdt:P17 wd:%(c)s ; wdt:P625 ?coord ; wdt:P1082 [] ; wdt:P31 ?t .
  FILTER NOT EXISTS { ?item wdt:P576 ?dissolved }
  OPTIONAL { ?item rdfs:label ?en FILTER(lang(?en) = "en") }
  OPTIONAL { ?item rdfs:label ?af FILTER(lang(?af) = "af") }
  OPTIONAL { ?item p:P1082 ?ps . ?ps ps:P1082 ?pop . OPTIONAL { ?ps pq:P585 ?popDate } }
  OPTIONAL { ?item wdt:P571 ?inc }
  OPTIONAL { ?item wdt:P131 ?admin }
  ?item wikibase:sitelinks ?sl .
  OPTIONAL { ?t rdfs:label ?tLabel FILTER(lang(?tLabel) = "en") }
}
"""


def main():
    out = open(f"{OUT}/settlements.jsonl", "w")
    total = 0
    for cc, c in COUNTRIES.items():
        for name, q in (("subclass walk", MAIN % {"c": c}), ("with population", WITH_POP % {"c": c})):
            t0 = time.time()
            rows = sparql(q)
            if rows is None and name == "subclass walk":
                log(f"{cc} {name}: failed; falling back to direct classes")
                rows = sparql(FALLBACK % {"c": c, "classes": " ".join(f"wd:{x}" for x in FALLBACK_CLASSES)})
            if rows is None:
                log(f"{cc} {name}: FAILED"); continue
            for r in rows:
                r["country"] = cc; r["query"] = name
                out.write(json.dumps(r, ensure_ascii=False) + "\n")
            total += len(rows)
            log(f"{cc} {name}: {len(rows)} rows in {time.time() - t0:.0f}s")
    out.close()
    log(f"done: {total} rows")


if __name__ == "__main__":
    main()
