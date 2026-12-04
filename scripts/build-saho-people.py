#!/usr/bin/env python3
"""Add SAHO's biographies to the people register.

  python3 scripts/build-saho-people.py <dir with saho/people/people.jsonl>

For each SAHO biography page (fetched by fetch-saho.py, branch saho-raw-people), this takes only the
person's name, SAHO's dates and places of birth and death, its topic labels and the page address.
Not used: SAHO's photos (the atlas shows no photos of real people) and its biography text.

  * A person already in data/registers/people.json gets `saho` (link), `saho_id` and, where SAHO gives
    them, `saho_born`, `saho_died` (kept beside the Wikidata dates, never over them, so differences show).
  * A person not yet in the register gets a new line: status "listed", priority D, reason
    "saho-biography", with SAHO's dates and places.

Matching: same full name; or same first and last name where that pair is unique on both sides; in both
cases a birth year that disagrees by more than one year blocks the match. Safe to run again: earlier
SAHO fields and lines are removed first. Run it again after scripts/build-registers.py.
"""
import json, re, sys, unicodedata
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TITLES = {"dr", "sir", "rev", "reverend", "chief", "king", "queen", "prof", "professor", "mr", "mrs", "ms", "miss", "gen", "general",
          "bishop", "archbishop", "inkosi", "kgosi", "kgosigadi", "prince", "princess", "lady", "lord", "judge", "advocate", "adv", "col", "colonel",
          "captain", "capt", "major", "father", "sister", "mother", "imam", "sheikh", "rabbi", "mama", "tata", "comrade", "the", "hon", "nkosi", "jr", "snr", "sr"}
DATE = re.compile(r"^-?\d{4}(-\d{2}(-\d{2})?)?$")


def norm(s, keep_paren=False):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    if not keep_paren: s = re.sub(r"\(.*?\)", " ", s)
    toks = [t for t in re.findall(r"[a-z]+", s) if t not in TITLES]
    return toks


def nick(s):
    """Names SAHO puts in brackets, e.g. "Martin Thembisile (Chris) Hani" → ["chris"]."""
    return [t for m in re.findall(r"\((.*?)\)", s or "") for t in norm(m)]


def year(d):
    m = re.match(r"^(-?\d{4})", d or "")
    return int(m.group(1)) if m else None


def clean_date(d):
    d = (d or "").strip()
    return d if DATE.match(d) else None


def i_has(r, g):
    return g in norm(r["name"])


def main():
    src = Path(sys.argv[1]) / "saho/people/people.jsonl"
    reg_path = ROOT / "data/registers/people.json"
    reg = json.load(open(reg_path))
    # drop what an earlier run added
    reg = [r for r in reg if "saho-biography" not in (r.get("reasons") or []) or r.get("qid")]
    for r in reg:
        for k in ("saho", "saho_id", "saho_born", "saho_died", "saho_topics"): r.pop(k, None)

    full, pair, surname = defaultdict(list), defaultdict(list), defaultdict(list)
    for i, r in enumerate(reg):
        t = norm(r["name"])
        if not t: continue
        full[" ".join(t)].append(i)
        for g in set(t[:-1]): pair[(g, t[-1])].append(i)  # any given name with the surname
        surname[t[-1]].append(i)

    people = []
    for line in open(src):
        row = json.loads(line)
        me = next((o["mainEntity"] for o in row.get("jsonld") or [] if isinstance(o, dict) and isinstance(o.get("mainEntity"), dict) and o["mainEntity"].get("@type") == "Person"), None)
        if not me or not (me.get("name") or "").strip(): continue
        name = re.sub(r"\s+", " ", me["name"]).strip()
        url = (me.get("url") or row["url"]).replace("https://sahistory.org.za", "https://www.sahistory.org.za")
        pid = re.sub(r".*/ref/|#person", "", me.get("@id", "")) or None
        topics = [re.sub(r"&amp;", "&", k) for k in (me.get("knowsAbout") or []) if isinstance(k, str)][:6]
        people.append({"name": name, "url": url, "id": pid, "born": clean_date(me.get("birthDate")), "died": clean_date(me.get("deathDate")),
                       "born_place": (me.get("birthPlace") or {}).get("name") if isinstance(me.get("birthPlace"), dict) else me.get("birthPlace"),
                       "died_place": (me.get("deathPlace") or {}).get("name") if isinstance(me.get("deathPlace"), dict) else me.get("deathPlace"),
                       "topics": topics, "toks": norm(name), "nick": nick(name)})
    saho_pairs = Counter((g, p["toks"][-1]) for p in people if len(p["toks"]) >= 2 for g in set(p["toks"][:-1] + p["nick"]))

    stats = Counter(); taken = set(); added = []
    for p in people:
        t = p["toks"]
        if not t: stats["no_name"] += 1; continue
        y = year(p["born"])
        def ok(i):
            ry = year(reg[i].get("born"))
            return i not in taken and (y is None or ry is None or abs(y - ry) <= 1)
        cands = [i for i in full.get(" ".join(t), []) if ok(i)]
        how = "full"
        if len(cands) != 1 and len(t) >= 2:
            givens = list(dict.fromkeys(p["nick"] + t[:-1]))
            pc = list(dict.fromkeys(i for g in givens for i in pair.get((g, t[-1]), []) if ok(i)))
            years_agree = [i for i in pc if y is not None and year(reg[i].get("born")) is not None]
            if len(years_agree) == 1: cands, how = years_agree, "pair+year"
            elif len(pc) == 1 and all(saho_pairs[(g, t[-1])] == 1 for g in givens if i_has(reg[pc[0]], g)): cands, how = pc, "pair"
            elif len(cands) > 1: cands = [i for i in cands if year(reg[i].get("born")) is not None and y is not None] or cands
        if not cands and len(t) >= 2 and y is not None:
            # same surname and birth year, and a given name that is the same or shortened (Steve/Stephen, Paul/Paulus)
            givens = p["nick"] + t[:-1]
            def close(a, b): return a == b or (min(len(a), len(b)) >= 3 and (a.startswith(b) or b.startswith(a))) or (a[:4] == b[:4] and len(a) >= 4 and len(b) >= 4)
            sc = [i for i in surname.get(t[-1], []) if ok(i) and year(reg[i].get("born")) is not None and abs(year(reg[i]["born"]) - y) <= 1
                  and any(close(g, h) for g in givens for h in norm(reg[i]["name"])[:-1])]
            exact = [i for i in surname.get(t[-1], []) if ok(i) and p["born"] and len(p["born"]) == 10 and reg[i].get("born") == p["born"]]
            if len(exact) == 1: cands, how = exact, "surname+date"
            elif len(sc) == 1: cands, how = sc, "surname+year"
        if len(cands) == 1:
            r = reg[cands[0]]; taken.add(cands[0])
            r["saho"] = p["url"]; r["saho_id"] = p["id"]
            if p["born"]: r["saho_born"] = p["born"]
            if p["died"]: r["saho_died"] = p["died"]
            if p["topics"]: r["saho_topics"] = p["topics"]
            stats[f"matched_{how}"] += 1
            if r.get("born") and p["born"] and r["born"][:len(p["born"])] != p["born"] and year(r["born"]) != year(p["born"]): stats["born_differs"] += 1
        elif len(cands) > 1:
            stats["ambiguous"] += 1
        else:
            line = {"name": p["name"], "sl": 0, "reasons": ["saho-biography"], "priority": "D", "status": "listed",
                    "saho": p["url"], "saho_id": p["id"]}
            if p["born"]: line["born"] = p["born"]
            if p["died"]: line["died"] = p["died"]
            if p["born_place"]: line["born_place"] = p["born_place"]
            if p["died_place"]: line["died_place"] = p["died_place"]
            if p["topics"]: line["saho_topics"] = p["topics"]
            line["src"] = "saho"
            added.append(line); stats["new_lines"] += 1

    reg.extend(sorted(added, key=lambda r: r["name"]))
    with open(reg_path, "w") as f:
        f.write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in reg) + "\n]\n")
    summ_path = ROOT / "data/registers/summary.json"
    summ = json.load(open(summ_path))
    summ["saho"] = {"biographies": len(people), **dict(stats), "people_total": len(reg),
                    "note": "SAHO biographies linked by name (CC BY-NC-SA 4.0, credited, unverified); see scripts/build-saho-people.py"}
    json.dump(summ, open(summ_path, "w"), ensure_ascii=False, indent=1)
    print(len(people), "SAHO biographies;", dict(stats), "; register now", len(reg))


if __name__ == "__main__":
    main()
