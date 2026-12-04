#!/usr/bin/env python3
"""South African History Online (SAHO): dated events, places and biographies.

Runs on GitHub's runner (.github/workflows/fetch-saho.yml); Claude's workspace cannot reach SAHO.
Uses the access routes SAHO documents for programs in its /llm.txt: the Timeline API for dated
events, and the Schema.org JSON-LD that every page embeds for places and people. One request at a
time with a pause between requests (robots.txt asks AI crawlers for 1 s); the user agent names the
project.

SAHO content is licensed CC BY-NC-SA 4.0 and SAHO asks to be credited and notified (see
https://sahistory.org.za/policy). The atlas keeps what it takes in separate files under that
licence, credits SAHO on every item, links back to the SAHO page, and treats SAHO as a Tier B
source (plan §7): a starting point until checked.

Usage: fetch-saho.py timeline|places|people|archives
Output: raw/saho/<part>/... (pushed to the saho-raw-<part> branch by the workflow)
"""
import gzip, json, os, re, sys, time, urllib.parse, urllib.request
import xml.etree.ElementTree as ET

UA = "SA-History-Atlas/1.0 (https://github.com/divan-vdb/sa-history-atlas; non-commercial history atlas; credits SAHO)"
BASE = "https://www.sahistory.org.za"
PAUSE = 1.1
PART = sys.argv[1] if len(sys.argv) > 1 else "timeline"
OUT = f"raw/saho/{PART}"
os.makedirs(OUT, exist_ok=True)
LOG = open(f"{OUT}/log.txt", "w")
DEADLINE = time.time() + float(os.environ.get("SAHO_MAX_SECONDS", 5.3 * 3600))


def log(*a):
    msg = " ".join(str(x) for x in a)
    print(msg, flush=True); LOG.write(msg + "\n"); LOG.flush()


def fetch(url, tries=5, accept="*/*"):
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": accept, "Accept-Encoding": "gzip"})
            with urllib.request.urlopen(req, timeout=90) as r:
                data = r.read()
                if r.headers.get("Content-Encoding") == "gzip": data = gzip.decompress(data)
                time.sleep(PAUSE)
                return data.decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            if e.code in (404, 410, 403): time.sleep(PAUSE); return None
            wait = 10 + attempt * 30 if e.code in (429, 503) else 5 + attempt * 10
            log(f"  {e.code} on {url[:100]}; waiting {wait}s"); time.sleep(wait)
        except Exception as e:
            wait = 5 + attempt * 15
            log(f"  {e} on {url[:100]}; waiting {wait}s"); time.sleep(wait)
    return None


def timeline():
    idx = fetch(f"{BASE}/api/timeline/v2/index", accept="application/json")
    if idx:
        open(f"{OUT}/index.json", "w").write(idx)
        log(f"index: {len(idx)} bytes")
    buckets = ["pre1500"] + [str(y) for y in range(1500, 2030, 10)]
    try:
        j = json.loads(idx)
        for k in ("buckets", "decades"):
            if isinstance(j.get(k), list) and j[k]:
                buckets = [str(b.get("bucket", b) if isinstance(b, dict) else b) for b in j[k]]
    except Exception:
        pass
    n = 0
    with open(f"{OUT}/events.jsonl", "w") as f:
        for b in buckets:
            txt = fetch(f"{BASE}/api/timeline/v2/events/{b}", accept="application/json")
            if not txt: log(f"bucket {b}: none"); continue
            try:
                j = json.loads(txt)
            except Exception as e:
                log(f"bucket {b}: bad JSON ({e})"); continue
            evs = j.get("events", [])
            for e in evs: f.write(json.dumps(e, ensure_ascii=False) + "\n")
            n += len(evs)
            log(f"bucket {b}: {len(evs)} events (count {j.get('count')})")
    log(f"timeline: {n} events")


def fix_host(u):
    """SAHO's sitemap writes every address with the placeholder host "http://default" (seen 4 Dec 2026),
    which does not resolve; put the real site back."""
    return re.sub(r"^https?://default(?=/)", BASE, u.strip())


def sitemap_urls():
    seen, urls, queue = set(), [], [f"{BASE}/sitemap.xml"]
    while queue:
        sm = queue.pop(0)
        if sm in seen: continue
        seen.add(sm)
        txt = fetch(sm, accept="application/xml")
        if not txt: continue
        try:
            root = ET.fromstring(txt.encode("utf-8"))
        except ET.ParseError as e:
            # one page (page=8 on 4 Dec 2026) holds a character XML rejects: read its entries by pattern instead
            n0 = len(urls)
            for blk in re.findall(r"<url>(.*?)</url>", txt, re.S):
                m = re.search(r"<loc>\s*(.*?)\s*</loc>", blk, re.S); lm = re.search(r"<lastmod>\s*(.*?)\s*</lastmod>", blk, re.S)
                if m: urls.append((fix_host(m.group(1)), lm.group(1) if lm else None))
            for m in re.findall(r"<sitemap>.*?<loc>\s*(.*?)\s*</loc>", txt, re.S): queue.append(fix_host(m))
            log(f"sitemap {sm}: {e}; read {len(urls) - n0} entries by pattern"); continue
        ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
        for loc in root.findall(".//s:sitemap/s:loc", ns): queue.append(fix_host(loc.text))
        for u in root.findall(".//s:url", ns):
            loc = u.find("s:loc", ns); lm = u.find("s:lastmod", ns)
            if loc is not None: urls.append((fix_host(loc.text), lm.text.strip() if lm is not None else None))
    log(f"sitemap: {len(urls)} URLs from {len(seen)} sitemap files")
    return urls


LD = re.compile(r'<script[^>]+type="application/ld\+json"[^>]*>(.*?)</script>', re.S)
TITLE = re.compile(r"<title>(.*?)</title>", re.S)
GEO = re.compile(r'"(?:latitude|lat)"\s*:\s*"?(-?\d+\.\d+)"?.{0,80}?"(?:longitude|lng|lon)"\s*:\s*"?(-?\d+\.\d+)"?', re.S)


def pages(kind):
    """kind: 'place' or 'people'. Saves each page's JSON-LD blocks (and the page title)."""
    urls = [u for u, _ in sitemap_urls() if re.search(rf"sahistory\.org\.za/{kind}/", u)]
    urls = sorted(set(urls))
    log(f"{kind}: {len(urls)} pages")
    done = set()
    path = f"{OUT}/{kind}.jsonl"
    with open(path, "w") as f:
        for i, u in enumerate(urls):
            if time.time() > DEADLINE:
                log(f"stopping at the time limit after {i} of {len(urls)} pages; the rest come in the next run"); break
            html = fetch(u, accept="text/html")
            if not html: continue
            blocks = []
            for b in LD.findall(html):
                try: blocks.append(json.loads(b.strip()))
                except Exception: pass
            t = TITLE.search(html)
            row = {"url": u, "title": re.sub(r"\s+", " ", t.group(1)).strip() if t else None, "jsonld": blocks}
            if kind == "place" and not any("geo" in json.dumps(b) for b in blocks):
                g = GEO.search(html)
                if g: row["geo_fallback"] = [float(g.group(1)), float(g.group(2))]
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
            done.add(u)
            if i % 250 == 0: log(f"  {i}/{len(urls)}")
    with open(f"{OUT}/{kind}-todo.txt", "w") as f:
        for u in urls:
            if u not in done: f.write(u + "\n")
    log(f"{kind}: saved {len(done)} pages")


def archives():
    """The archive holds ~30,000 items, mostly made by others and protected by copyright (SAHO's
    policy): only their addresses and dates are listed here, to be linked, never copied."""
    with open(f"{OUT}/urls.tsv", "w") as f:  # every listed address, archives included
        for u, lm in sitemap_urls():
            if re.search(r"sahistory\.org\.za/(archive|article|dated-event|people|place|organisations|topic)/", u):
                f.write(f"{u}\t{lm or ''}\n")


if __name__ == "__main__":
    {"timeline": timeline, "places": lambda: pages("place"), "people": lambda: pages("people"), "archives": archives}[PART]()
