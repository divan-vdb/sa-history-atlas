#!/usr/bin/env python3
"""Personal details for the people in the atlas, and the people it is still missing, from Wikidata and
Wikipedia (owner, 8 Dec 2026: "Wikipedia has birthdays and death dates for most Boer generals, soldiers and
Boer figures ... scrape all the necessary information").

Runs on GitHub's runner (fetch-people.yml): the build workspace cannot reach Wikidata or Wikipedia.

1. Each line of scripts/people-titles.txt ("record id | Wikipedia title | expected birth year") is resolved to
   a Wikidata item: the title itself (following redirects), and if that is missing, a disambiguation page or
   not a person born within 3 years of the expected year, the best English Wikipedia search hit that is.
2. SPARQL: every person on Wikidata who took part in a war fought in South Africa, or was a citizen of a
   Boer republic, and has a Wikipedia article in English or Afrikaans.
3. For every person found: dates of birth and death (with Wikidata's precision), places of birth and death
   (English and Afrikaans names and coordinates), military rank, wars, positions held, occupations, and the
   opening paragraph of the English and Afrikaans Wikipedia articles.

Output on branch people-raw: raw/people/people.jsonl (one person per line), raw/people/log.txt."""
import json, os, re, sys, time, urllib.parse, urllib.request

UA = "SA-History-Atlas/1.0 (https://github.com/divan-vdb/sa-history-atlas; people research)"
OUT = "raw/people"
os.makedirs(OUT, exist_ok=True)
LOG = open(f"{OUT}/log.txt", "w")


def log(*a):
    m = " ".join(str(x) for x in a); print(m, flush=True); LOG.write(m + "\n"); LOG.flush()


def fetch(url, tries=5):
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"}), timeout=120) as r:
                time.sleep(0.15)
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:
            log("  retry", e); time.sleep(4 + attempt * 8)
    return {}


def wp(lang, **p):
    p.update(format="json", formatversion="2")
    return fetch(f"https://{lang}.wikipedia.org/w/api.php?" + urllib.parse.urlencode(p))


def wd(**p):
    p.update(format="json")
    return fetch("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode(p))


def sparql(q):
    return fetch("https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"query": q, "format": "json"}))


def qid_of(lang, title):
    r = wp(lang, action="query", titles=title, redirects=1, prop="pageprops", ppprop="wikibase_item|disambiguation")
    pages = r.get("query", {}).get("pages", [])
    if not pages or pages[0].get("missing"): return None, None
    pp = pages[0].get("pageprops", {})
    if "disambiguation" in pp: return None, pages[0]["title"]
    return pp.get("wikibase_item"), pages[0]["title"]


ENT = {}


def entities(ids, props="claims|labels|descriptions|sitelinks"):
    ids = [i for i in dict.fromkeys(ids) if i and i not in ENT]
    for i in range(0, len(ids), 50):
        r = wd(action="wbgetentities", ids="|".join(ids[i:i + 50]), props=props, languages="en|af|nl", sitefilter="enwiki|afwiki|nlwiki")
        ENT.update(r.get("entities", {}))
    return ENT


def claim_vals(e, p):
    out = []
    for c in e.get("claims", {}).get(p, []):
        if c.get("rank") == "deprecated": continue
        dv = c.get("mainsnak", {}).get("datavalue")
        if not dv: continue
        v = dv["value"]
        q = {k: [s["datavalue"]["value"] for s in c.get("qualifiers", {}).get(k, []) if s.get("datavalue")] for k in ("P580", "P582", "P585")}
        out.append({"v": v, "rank": c.get("rank"), "q": q})
    return out


def label(e, lang="en"):
    return (e.get("labels", {}).get(lang) or {}).get("value")


def time_of(v):
    if isinstance(v, dict) and "time" in v: return {"time": v["time"], "precision": v["precision"]}
    return None


def is_human(e): return any(c["v"].get("id") == "Q5" for c in claim_vals(e, "P31") if isinstance(c["v"], dict))


def birth_year(e):
    for c in claim_vals(e, "P569"):
        m = re.match(r"([+-]\d+)", c["v"].get("time", ""))
        if m: return int(m.group(1))
    return None


# ------------------------------------------------------------------ 1. the atlas's own people
rows = []
found = {}
for line in open("scripts/people-titles.txt", encoding="utf-8"):
    line = line.strip()
    if not line or line.startswith("#"): continue
    parts = [s.strip() for s in line.split("|")]
    rid, title = parts[0], parts[1]
    want = int(parts[2]) if len(parts) > 2 and parts[2] else None
    rows.append((rid, title, want))

# categories of Boer and South African figures (owner: "all notable public figures ... do not overlook anyone")
CATS = [("en", "Category:Boer generals"), ("en", "Category:Boer military personnel of the Second Boer War"),
        ("en", "Category:South African Republic generals"), ("en", "Category:South African Republic military personnel"),
        ("en", "Category:Orange Free State military personnel"), ("en", "Category:Members of the Volksraad of the South African Republic"),
        ("en", "Category:Members of the Volksraad of the Orange Free State"), ("en", "Category:Presidents of the South African Republic"),
        ("en", "Category:State Presidents of the Orange Free State"), ("en", "Category:Voortrekkers"), ("en", "Category:Boer prisoners of war"),
        ("en", "Category:Bittereinders"), ("en", "Category:People of the First Boer War"), ("en", "Category:Afrikaner nationalists"),
        ("en", "Category:South African military personnel of the Second Boer War"), ("en", "Category:Cape Colony military personnel"),
        ("en", "Category:Colony of Natal military personnel"), ("en", "Category:Zulu royalty"), ("en", "Category:Zulu kings"),
        ("en", "Category:Xhosa people"), ("en", "Category:Basotho royalty"),
        ("af", "Kategorie:Boeregeneraals"), ("af", "Kategorie:Boere-offisiere"), ("af", "Kategorie:Voortrekkers"),
        ("af", "Kategorie:Persone in die Tweede Vryheidsoorlog"), ("af", "Kategorie:Persone in die Eerste Vryheidsoorlog"),
        ("af", "Kategorie:Bittereinders"), ("af", "Kategorie:Volksraadslede van die ZAR")]


def cat_members(lang, cat, depth=1, seen=None):
    seen = seen if seen is not None else set()
    if cat in seen: return []
    seen.add(cat)
    out, cont = [], {}
    while True:
        r = wp(lang, action="query", list="categorymembers", cmtitle=cat, cmlimit=500, cmtype="page|subcat", **cont)
        for m in r.get("query", {}).get("categorymembers", []):
            if m["ns"] == 0: out.append(m["title"])
            elif m["ns"] == 14 and depth > 0: out += cat_members(lang, m["title"], depth - 1, seen)
        if "continue" not in r: break
        cont = {"cmcontinue": r["continue"]["cmcontinue"]}
    return out


matched = {}
for lang, cat in CATS:
    titles = cat_members(lang, cat)
    log("category", lang, cat, len(titles))
    for i in range(0, len(titles), 50):
        r = wp(lang, action="query", titles="|".join(titles[i:i + 50]), redirects=1, prop="pageprops", ppprop="wikibase_item")
        for pg in r.get("query", {}).get("pages", []):
            q = pg.get("pageprops", {}).get("wikibase_item")
            if q: found.setdefault(q, set()).add(f"cat:{lang}:{cat}")

for rid, title, want in rows:
    if rid == "new":
        q, t = qid_of("en", title)
        if q: found.setdefault(q, set()).add("asked:" + title)
        log("asked", title, "->", q, t)
        continue
    q, t = qid_of("en", title)
    ok = False
    if q:
        e = entities([q])[q]
        by = birth_year(e)
        ok = is_human(e) and (want is None or by is None or abs(by - want) <= 3)
    if not ok:
        r = wp("en", action="query", list="search", srsearch=title + " South Africa", srlimit=6)
        for h in r.get("query", {}).get("search", []):
            q2, t2 = qid_of("en", h["title"])
            if not q2: continue
            e = entities([q2])[q2]
            by = birth_year(e)
            if is_human(e) and (want is None or by is None or abs(by - want) <= 3):
                q, t, ok = q2, t2, True; break
    matched[rid] = {"qid": q if ok else None, "title": t if ok else None, "asked": title}
    log(rid, "->", matched[rid]["qid"], matched[rid]["title"], "(asked", title + ")")

# ------------------------------------------------------------------ 2. people the atlas is missing
WARS = ["Second Boer War", "First Boer War", "Anglo-Zulu War", "Xhosa Wars", "Bambatha Rebellion", "Maritz rebellion",
        "Basuto Gun War", "Sekhukhune Wars", "Jameson Raid", "Battle of Blood River", "Free State–Basotho Wars",
        "Ninth Frontier War", "Eighth Xhosa War", "Seventh Xhosa War", "Mapoch War", "Malaboch War", "Siege of Mafeking",
        "Siege of Ladysmith", "Siege of Kimberley", "Zulu Civil War", "South African Border War"]
STATES = ["South African Republic", "Orange Free State", "Natalia Republic", "Nieuwe Republiek", "Stellaland", "Republic of Goshen"]
vals_w = " ".join(f'"{w}"@en' for w in WARS)
vals_s = " ".join(f'"{s}"@en' for s in STATES)
for name, q in [("wars", f"""SELECT DISTINCT ?p ?w WHERE {{ VALUES ?wl {{ {vals_w} }} ?w rdfs:label ?wl . ?p wdt:P607 ?w ; wdt:P31 wd:Q5 .
                     {{ ?a schema:about ?p ; schema:isPartOf <https://en.wikipedia.org/> }} UNION {{ ?a schema:about ?p ; schema:isPartOf <https://af.wikipedia.org/> }} }}"""),
                ("states", f"""SELECT DISTINCT ?p ?w WHERE {{ VALUES ?sl {{ {vals_s} }} ?w rdfs:label ?sl . ?p wdt:P27 ?w ; wdt:P31 wd:Q5 .
                     {{ ?a schema:about ?p ; schema:isPartOf <https://en.wikipedia.org/> }} UNION {{ ?a schema:about ?p ; schema:isPartOf <https://af.wikipedia.org/> }} }}""")]:
    r = sparql(q)
    n = 0
    for b in r.get("results", {}).get("bindings", []):
        p = b["p"]["value"].rsplit("/", 1)[1]; w = b["w"]["value"].rsplit("/", 1)[1]
        found.setdefault(p, set()).add(f"{name}:{w}"); n += 1
    log("sparql", name, n, "rows;", len(found), "people so far")

# ------------------------------------------------------------------ 3. details for everyone
allq = [m["qid"] for m in matched.values() if m["qid"]] + list(found)
entities(allq)
refs = set()
for q in allq:
    e = ENT.get(q, {})
    for p in ("P19", "P20", "P27", "P106", "P410", "P607", "P39", "P241", "P69", "P140", "P1196", "P509", "P119", "P166", "P22", "P25", "P3373", "P40", "P26", "P551", "P1344"):
        for c in claim_vals(e, p):
            if isinstance(c["v"], dict) and c["v"].get("id"): refs.add(c["v"]["id"])
entities(list(refs), props="labels|claims")


def place(qid):
    e = ENT.get(qid, {})
    coord = None
    for c in claim_vals(e, "P625"):
        coord = [round(c["v"]["longitude"], 5), round(c["v"]["latitude"], 5)]; break
    country = None
    for c in claim_vals(e, "P17"):
        country = c["v"].get("id"); break
    return {"qid": qid, "en": label(e, "en"), "af": label(e, "af"), "nl": label(e, "nl"), "coord": coord, "country": country}


def lab_list(e, p):
    return [{"qid": c["v"]["id"], "en": label(ENT.get(c["v"]["id"], {}), "en"), "af": label(ENT.get(c["v"]["id"], {}), "af"),
             "from": [time_of(x) for x in c["q"].get("P580", [])], "to": [time_of(x) for x in c["q"].get("P582", [])]}
            for c in claim_vals(e, p) if isinstance(c["v"], dict) and c["v"].get("id")]


def intro(lang, title):
    if not title: return None
    r = wp(lang, action="query", prop="extracts", exintro=1, explaintext=1, titles=title, redirects=1)
    pages = r.get("query", {}).get("pages", [])
    return (pages[0].get("extract") or "")[:2500] if pages else None


def full(lang, title):
    if not title: return None
    r = wp(lang, action="query", prop="extracts", explaintext=1, titles=title, redirects=1)
    pages = r.get("query", {}).get("pages", [])
    return (pages[0].get("extract") or "")[:120000] if pages else None


rid_of = {m["qid"]: rid for rid, m in matched.items() if m["qid"]}
with open(f"{OUT}/people.jsonl", "w") as f, open(f"{OUT}/articles.jsonl", "w") as arts:
    for rid, m in matched.items():
        if not m["qid"]: f.write(json.dumps({"record": rid, "asked": m["asked"], "qid": None}, ensure_ascii=False) + "\n")
    for n, q in enumerate(dict.fromkeys(allq)):
        e = ENT.get(q)
        if not e: continue
        sl = e.get("sitelinks", {})
        en_t = (sl.get("enwiki") or {}).get("title"); af_t = (sl.get("afwiki") or {}).get("title")
        row = {"record": rid_of.get(q), "qid": q, "via": sorted(found.get(q, [])),
               "en": label(e, "en"), "af": label(e, "af"), "desc_en": (e.get("descriptions", {}).get("en") or {}).get("value"),
               "desc_af": (e.get("descriptions", {}).get("af") or {}).get("value"),
               "enwiki": en_t, "afwiki": af_t, "nlwiki": (sl.get("nlwiki") or {}).get("title"), "sitelinks": len(e.get("sitelinks", {})),
               "born": [time_of(c["v"]) for c in claim_vals(e, "P569")], "died": [time_of(c["v"]) for c in claim_vals(e, "P570")],
               "born_place": [place(c["v"]["id"]) for c in claim_vals(e, "P19") if isinstance(c["v"], dict)],
               "died_place": [place(c["v"]["id"]) for c in claim_vals(e, "P20") if isinstance(c["v"], dict)],
               "buried": [place(c["v"]["id"]) for c in claim_vals(e, "P119") if isinstance(c["v"], dict)],
               "citizen": lab_list(e, "P27"), "occupation": lab_list(e, "P106"), "rank": lab_list(e, "P410"),
               "wars": lab_list(e, "P607"), "positions": lab_list(e, "P39"), "branch": lab_list(e, "P241"),
               "awards": lab_list(e, "P166"), "cause_of_death": lab_list(e, "P509"), "manner_of_death": lab_list(e, "P1196"),
               "father": lab_list(e, "P22"), "mother": lab_list(e, "P25"), "siblings": lab_list(e, "P3373"), "children": lab_list(e, "P40"),
               "spouses": lab_list(e, "P26"), "residence": [place(c["v"]["id"]) for c in claim_vals(e, "P551") if isinstance(c["v"], dict)],
               "participant_in": lab_list(e, "P1344"),
               "intro_en": intro("en", en_t), "intro_af": intro("af", af_t)}
        # the whole article as research notes (never shown on the atlas), for the people the atlas covers in depth
        if row["record"] or any(k in v for v in row["via"] for k in ("Boer", "Voortrekker", "Volksraad", "President", "asked:", "Zulu", "Boeregeneraals", "First Boer War")):
            arts.write(json.dumps({"qid": q, "en": en_t, "af": af_t, "text_en": full("en", en_t), "text_af": full("af", af_t)}, ensure_ascii=False) + "\n")
        f.write(json.dumps(row, ensure_ascii=False) + "\n")
        if n % 100 == 0: log(n, "written")
log("done:", len(matched), "atlas people,", sum(1 for m in matched.values() if m["qid"]), "matched;", len(found), "found by SPARQL")
