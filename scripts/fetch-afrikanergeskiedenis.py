#!/usr/bin/env python3
"""Facts from afrikanergeskiedenis.co.za (owner, 8 Dec 2026: "another well documented website. Please scan and scrape
missing info from here and see what info, heritage and monuments you can list"). Its robots.txt blocks nothing.

Runs on GitHub's runner (fetch-afrikanergeskiedenis.yml). Reads the site's sitemaps and, politely (one page a
second), every article. The articles are the site's copyright, so their text is NOT kept: for each article only the
title, address, date, categories and tags, and the short sentences that state a birth, death, burial, unveiling,
erection, inauguration or declaration (each cut to 240 characters) are saved, as research notes pointing back to the
article. Output: raw/afrgesk/articles.jsonl on branch afrgesk-raw."""
import html, json, os, re, sys, time, urllib.request
from html.parser import HTMLParser

UA = "SA-History-Atlas/1.0 (https://github.com/divan-vdb/sa-history-atlas; research notes, one request a second)"
BASE = "https://afrikanergeskiedenis.co.za"
os.makedirs("raw/afrgesk", exist_ok=True)
LOG = open("raw/afrgesk/log.txt", "w")


def log(*a):
    m = " ".join(str(x) for x in a); print(m, flush=True); LOG.write(m + "\n"); LOG.flush()


def get(url, tries=3):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60) as r:
                time.sleep(1.0)
                return r.read().decode("utf-8", "replace")
        except Exception as e:
            log("retry", url, e); time.sleep(5 * (i + 1))
    return ""


def locs(xml): return re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", xml)


index = get(BASE + "/sitemap_index.xml")
maps = locs(index)
log("sitemaps", len(maps), maps)
urls = []
for m in maps:
    kind = m.rsplit("/", 1)[-1]
    if not any(k in kind for k in ("post-sitemap", "page-sitemap")): continue
    urls += locs(get(m))
urls = list(dict.fromkeys(u for u in urls if u.startswith(BASE)))
log("articles", len(urls))


class Text(HTMLParser):
    def __init__(self):
        super().__init__(); self.out = []; self.skip = 0; self.inart = 0
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ("script", "style", "nav", "footer", "header", "aside", "form"): self.skip += 1
        if tag in ("p", "li", "h1", "h2", "h3", "h4", "br", "div"): self.out.append("\n")
    def handle_endtag(self, tag):
        if tag in ("script", "style", "nav", "footer", "header", "aside", "form") and self.skip: self.skip -= 1
    def handle_data(self, d):
        if not self.skip: self.out.append(d)


KEY = re.compile(r"\b(gebore|gebore op|oorlede|oorlee|sterf|sterwe|gesterf|begrawe|ter aarde bestel|onthul|ingewy|opgerig|gebou|verklaar|gedenkteken|monument|standbeeld|borsbeeld|gedenkplaat|grafte|kerkhof|born|died|buried|unveiled|erected|inaugurated|declared)\b", re.I)
DATE = re.compile(r"\b(\d{1,2}\s+(?:Januarie|Februarie|Maart|April|Mei|Junie|Julie|Augustus|September|Oktober|November|Desember|January|February|March|May|June|July|August|October|December)\s+\d{4}|1[5-9]\d\d|20[0-2]\d)\b")

n = 0
with open("raw/afrgesk/articles.jsonl", "w") as out:
    for u in urls:
        page = get(u)
        if not page: continue
        title = html.unescape((re.search(r"<title>(.*?)</title>", page, re.S) or [None, ""])[1]).split(" - Afrikanergeskiedenis")[0].strip()
        pub = (re.search(r'"datePublished":"([^"]+)"', page) or [None, None])[1]
        cats = list(dict.fromkeys(html.unescape(c) for c in re.findall(r'rel="category tag">([^<]+)<', page)))
        tags = list(dict.fromkeys(html.unescape(c) for c in re.findall(r'rel="tag">([^<]+)<', page)))
        body = re.search(r'<div class="entry-content[^"]*">(.*?)</div>\s*<!-- \.entry-content|<article[^>]*>(.*?)</article>', page, re.S)
        t = Text(); t.feed(body.group(1) or body.group(2) if body else page)
        text = re.sub(r"[ \t\r\f\v]+", " ", "".join(t.out))
        sents = re.split(r"(?<=[.!?])\s+|\n+", text)
        facts = []
        for s in sents:
            s = s.strip()
            if 20 < len(s) and KEY.search(s) and DATE.search(s):
                facts.append(s[:240])
            if len(facts) >= 12: break
        life = re.search(r"\((\d{4})\s*[-–]\s*(\d{4})\)", title)
        out.write(json.dumps({"url": u, "title": title, "published": pub, "categories": cats, "tags": tags,
                              "life": [int(life.group(1)), int(life.group(2))] if life else None, "facts": facts,
                              "words": len(text.split())}, ensure_ascii=False) + "\n")
        n += 1
        if n % 100 == 0: log(n, "articles read")
log("done", n)
