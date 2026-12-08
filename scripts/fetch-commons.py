#!/usr/bin/env python3
"""Look up Wikimedia Commons files (scripts/commons-files.txt): whether each exists, its image URL and a 480 px
thumbnail, and the author, licence and date that Commons records for it. Runs on GitHub's runner
(fetch-commons.yml); output raw/commons/files.json on branch commons-raw. Used to clear portraits before
they are shown (owner, 8 Dec 2026: only portraits whose rights are clear)."""
import json, os, re, time, urllib.parse, urllib.request

UA = "SA-History-Atlas/1.0 (https://github.com/divan-vdb/sa-history-atlas; portrait rights check)"
names = [l.strip() for l in open("scripts/commons-files.txt") if l.strip() and not l.startswith("#")]
out = {}
for i in range(0, len(names), 40):
    batch = names[i:i + 40]
    q = urllib.parse.urlencode({"action": "query", "format": "json", "prop": "imageinfo", "iiprop": "url|extmetadata|size|mime",
                                "iiurlwidth": 480, "titles": "|".join("File:" + n for n in batch)})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request("https://commons.wikimedia.org/w/api.php?" + q, headers={"User-Agent": UA}), timeout=60) as r:
                data = json.load(r); break
        except Exception as e:
            print("retry", e); time.sleep(5 * (attempt + 1))
    norm = {n["to"]: n["from"] for n in data["query"].get("normalized", [])}
    for p in data["query"]["pages"].values():
        asked = norm.get(p["title"], p["title"])[5:]
        if "missing" in p or not p.get("imageinfo"):
            out[asked] = {"missing": True}; continue
        ii = p["imageinfo"][0]; md = ii.get("extmetadata", {})
        g = lambda k: re.sub(r"<[^>]+>", "", md.get(k, {}).get("value", "")).strip()
        out[asked] = {"title": p["title"], "url": ii.get("url"), "thumb": ii.get("thumburl"), "page": ii.get("descriptionurl"),
                      "width": ii.get("width"), "height": ii.get("height"), "mime": ii.get("mime"),
                      "artist": g("Artist"), "credit": g("Credit"), "licence": g("LicenseShortName"), "licence_url": md.get("LicenseUrl", {}).get("value", ""),
                      "usage_terms": g("UsageTerms"), "date": g("DateTimeOriginal"), "description": g("ImageDescription")[:400],
                      "copyrighted": g("Copyrighted"), "restrictions": g("Restrictions")}
    time.sleep(1)
os.makedirs("raw/commons", exist_ok=True)
json.dump(out, open("raw/commons/files.json", "w"), ensure_ascii=False, indent=1)
print(len(out), "files;", sum(1 for v in out.values() if v.get("missing")), "missing")
