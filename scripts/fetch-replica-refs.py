#!/usr/bin/env python3
"""Reference photographs for the 3D replicas, from Wikimedia Commons (searches and categories in
scripts/replica-refs.txt). Runs on GitHub's runner (fetch-replica-refs.yml), because the build workspace
cannot reach Commons. For each file: an 800 px thumbnail plus the author, licence and description Commons
records, so every picture stays attributable. Output on branch replica-refs: refs/<set>/<n>.jpg and
refs/index.json. The photos are only looked at while modelling; none is shown on the site unless its
licence is clear and it is credited (owner, 8 Dec 2026)."""
import json, os, re, sys, time, urllib.parse, urllib.request

UA = "SA-History-Atlas/1.0 (https://github.com/divan-vdb/sa-history-atlas; replica reference photos)"
API = "https://commons.wikimedia.org/w/api.php?"


def get(params, tries=4):
    q = urllib.parse.urlencode({"format": "json", **params})
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(API + q, headers={"User-Agent": UA}), timeout=60) as r:
                return json.load(r)
        except Exception as e:
            print("retry", e, file=sys.stderr); time.sleep(5 * (attempt + 1))
    return {}


def search(term, limit):
    out, off = [], 0
    while len(out) < limit:
        d = get({"action": "query", "list": "search", "srsearch": term, "srnamespace": 6, "srlimit": 50, "sroffset": off})
        hits = d.get("query", {}).get("search", [])
        out += [h["title"] for h in hits]
        if "continue" not in d or not hits: break
        off = d["continue"]["sroffset"]; time.sleep(0.5)
    return out[:limit]


def category(cat, depth, limit, seen=None):
    seen = seen if seen is not None else set()
    if cat in seen: return []
    seen.add(cat)
    files, cont = [], {}
    while True:
        d = get({"action": "query", "list": "categorymembers", "cmtitle": cat, "cmlimit": 500, "cmtype": "file|subcat", **cont})
        for m in d.get("query", {}).get("categorymembers", []):
            if m["ns"] == 6: files.append(m["title"])
            elif m["ns"] == 14 and depth > 0: files += category(m["title"], depth - 1, limit, seen)
        if "continue" not in d: break
        cont = {"cmcontinue": d["continue"]["cmcontinue"]}
    return files[:limit]


def info(titles):
    res = {}
    for i in range(0, len(titles), 40):
        d = get({"action": "query", "prop": "imageinfo", "iiprop": "url|extmetadata|size|mime", "iiurlwidth": 800,
                 "titles": "|".join(titles[i:i + 40])})
        for p in d.get("query", {}).get("pages", {}).values():
            if not p.get("imageinfo"): continue
            ii = p["imageinfo"][0]; md = ii.get("extmetadata", {})
            g = lambda k: re.sub(r"<[^>]+>", "", md.get(k, {}).get("value", "")).strip()
            res[p["title"]] = {"title": p["title"], "page": ii.get("descriptionurl"), "thumb": ii.get("thumburl"),
                               "width": ii.get("width"), "height": ii.get("height"), "mime": ii.get("mime"),
                               "artist": g("Artist"), "licence": g("LicenseShortName"), "licence_url": md.get("LicenseUrl", {}).get("value", ""),
                               "date": g("DateTimeOriginal"), "description": g("ImageDescription")[:500],
                               "lat": g("GPSLatitude"), "lng": g("GPSLongitude")}
        time.sleep(0.5)
    return res


index = {}
for line in open("scripts/replica-refs.txt"):
    line = line.strip()
    if not line or line.startswith("#"): continue
    name, kind, arg, limit = [s.strip() for s in line.split("|")]
    limit = int(limit)
    titles = category(arg, 2, limit) if kind == "category" else search(arg, limit)
    titles = [t for t in dict.fromkeys(titles) if re.search(r"\.(jpe?g|png|tiff?|gif|webp)$", t, re.I)]
    meta = info(titles)
    os.makedirs(f"refs/{name}", exist_ok=True)
    items = []
    for n, t in enumerate(titles):
        m = meta.get(t)
        if not m or not m.get("thumb"): continue
        fn = f"refs/{name}/{n:03d}.jpg"
        try:
            with urllib.request.urlopen(urllib.request.Request(m["thumb"], headers={"User-Agent": UA}), timeout=60) as r:
                open(fn, "wb").write(r.read())
            m["file"] = fn; items.append(m)
        except Exception as e:
            print("skip", t, e, file=sys.stderr)
        time.sleep(0.2)
    index[name] = items
    print(name, len(titles), "found,", len(items), "saved")
json.dump(index, open("refs/index.json", "w"), ensure_ascii=False, indent=1)
