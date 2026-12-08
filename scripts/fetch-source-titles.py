#!/usr/bin/env python3
"""Real titles for sources the V12 import could only name from their web address (8 Dec 2026). Reads the page's
<title>, og:title and first headings for each URL in scripts/source-title-urls.txt; nothing else is kept.
South African History Online is not fetched here (its content is used only through its documented API), nor are
Britannica or other copyrighted reference works (their URL slugs serve as titles). Runs on GitHub's runner
(fetch-source-titles.yml); output raw/titles.json on branch source-titles-raw."""
import html, json, os, re, time, urllib.request

UA = "SA-History-Atlas/1.0 (https://github.com/divan-vdb/sa-history-atlas; source titles for citations)"
SKIP = re.compile(r"sahistory\.org\.za|britannica\.com|wereldspektrum", re.I)
urls = [u.strip() for u in open("scripts/source-title-urls.txt") if u.strip() and not u.startswith("#")]
out = {}
for u in urls:
    if SKIP.search(u): continue
    try:
        req = urllib.request.Request(u, headers={"User-Agent": UA, "Accept": "text/html"})
        with urllib.request.urlopen(req, timeout=30) as r:
            if "html" not in (r.headers.get("Content-Type") or ""): out[u] = {"type": r.headers.get("Content-Type")}; continue
            raw = r.read(400000).decode(r.headers.get_content_charset() or "utf-8", "replace")
    except Exception as e:
        out[u] = {"error": str(e)[:200]}; continue
    clean = lambda s: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()[:300]
    t = re.search(r"<title[^>]*>(.*?)</title>", raw, re.S | re.I)
    og = re.search(r'<meta[^>]+property=["\']og:title["\'][^>]+content=["\']([^"\']+)', raw, re.I)
    heads = [clean(h) for h in re.findall(r"<h[1-3][^>]*>(.*?)</h[1-3]>", raw, re.S | re.I)][:6]
    out[u] = {"title": clean(t.group(1)) if t else "", "og": clean(og.group(1)) if og else "", "h": [h for h in heads if h]}
    time.sleep(0.7)
os.makedirs("raw", exist_ok=True)
json.dump(out, open("raw/titles.json", "w"), ensure_ascii=False, indent=1)
print(len(out), "pages read")
