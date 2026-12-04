#!/usr/bin/env python3
"""Mountains on the board (plan D33).

Ranges: a hand-listed course for each major range (a few waypoints), snapped to the high ground
of the atlas's own elevation tiles (geo/terrain, zoom 7) so the label follows the ridge. The course
is for placing the name; it is not a surveyed outline.
Peaks: names and heights from Wikipedia's "List of mountains in South Africa" (fetched by
fetch-wiki.yml), positions from each peak's own article ({{coord}}), plus Natural Earth's named
elevation points. Output: geo/mountains.geojson (kind=range|peak).

Usage: build-mountains.py WIKI_RAW_DIR
"""
import io, json, math, re, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RAW = Path(sys.argv[1]) if len(sys.argv) > 1 else None
Z = 7
_tiles = {}


def elev(lng, lat):
    n = 2 ** Z
    x = (lng + 180) / 360 * n
    y = (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n
    tx, ty = int(x), int(y)
    key = (tx, ty)
    if key not in _tiles:
        p = ROOT / f"geo/terrain/{Z}/{tx}/{ty}.png"
        _tiles[key] = Image.open(p).convert("RGB") if p.exists() else None
    im = _tiles[key]
    if im is None: return -9999
    r, g, b = im.getpixel((min(255, int((x - tx) * 256)), min(255, int((y - ty) * 256))))
    return r * 256 + g + b / 256 - 32768


RANGES = [
    ("Drakensberg", "Drakensberge", [[27.7, -31.0], [28.5, -30.55], [29.1, -29.95], [29.45, -29.3], [29.25, -29.0], [28.9, -28.72]]),
    ("Drakensberg", "Drakensberge", [[29.9, -27.3], [30.35, -26.1], [30.65, -25.2], [30.75, -24.6], [30.55, -24.0]]),
    ("Maloti Mountains", "Malotiberge", [[27.95, -29.15], [28.35, -29.55], [28.6, -30.05]]),
    ("Cederberg", "Sederberg", [[18.95, -32.05], [19.12, -32.4], [19.3, -32.75]]),
    ("Swartberg", "Swartberge", [[21.25, -33.32], [21.9, -33.36], [22.5, -33.36], [23.0, -33.3]]),
    ("Langeberg", "Langeberg", [[19.95, -33.85], [20.5, -33.92], [21.2, -33.96], [21.75, -33.95]]),
    ("Outeniqua Mountains", "Outeniekwaberge", [[22.0, -33.86], [22.5, -33.86], [23.0, -33.82]]),
    ("Tsitsikamma Mountains", "Tsitsikammaberge", [[23.7, -33.86], [24.2, -33.9], [24.6, -33.94]]),
    ("Baviaanskloof Mountains", "Baviaanskloofberge", [[23.5, -33.6], [23.9, -33.62], [24.35, -33.62]]),
    ("Hottentots-Holland Mountains", "Hottentots-Hollandberge", [[18.95, -34.12], [19.05, -33.98], [19.15, -33.9]]),
    ("Hex River Mountains", "Hexrivierberge", [[19.45, -33.35], [19.62, -33.38], [19.78, -33.42]]),
    ("Kouebokkeveld", "Koue Bokkeveld", [[19.25, -32.95], [19.45, -33.15]]),
    ("Roggeveld Mountains", "Roggeveldberge", [[20.1, -32.25], [20.25, -32.55], [20.4, -32.85]]),
    ("Nuweveld Mountains", "Nuweveldberge", [[21.0, -32.3], [21.8, -32.25], [22.5, -32.2]]),
    ("Sneeuberg", "Sneeuberge", [[24.1, -31.95], [24.6, -31.8], [25.1, -31.8]]),
    ("Stormberg", "Stormberge", [[26.2, -31.45], [26.9, -31.3]]),
    ("Winterberg", "Winterberg", [[26.1, -32.3], [26.6, -32.25]]),
    ("Amatola Mountains", "Amatolaberge", [[26.75, -32.62], [27.2, -32.55]]),
    ("Kamiesberg", "Kamiesberge", [[17.8, -30.0], [18.1, -30.4]]),
    ("Magaliesberg", "Magaliesberg", [[27.3, -25.78], [27.7, -25.75], [28.0, -25.74], [28.22, -25.72]]),
    ("Witwatersrand", "Witwatersrand", [[27.45, -26.15], [27.8, -26.16], [28.1, -26.18]]),
    ("Waterberg", "Waterberg", [[27.55, -24.25], [28.0, -24.0], [28.45, -24.15]]),
    ("Soutpansberg", "Soutpansberg", [[29.3, -23.1], [29.8, -22.97], [30.3, -22.97], [30.8, -22.92]]),
    ("Lebombo Mountains", "Lebombogebergte", [[31.98, -22.6], [31.98, -23.6], [31.96, -24.6], [31.95, -25.5], [32.0, -26.4], [32.08, -27.1]]),
]


def snap(coords, step_km=4, reach_km=10):
    out = []
    for (a, b) in zip(coords, coords[1:]):
        dx, dy = (b[0] - a[0]) * 111 * math.cos(math.radians(a[1])), (b[1] - a[1]) * 111
        L = math.hypot(dx, dy); n = max(1, int(L / step_km))
        nx, ny = -dy / L, dx / L  # unit normal in km space
        for i in range(n):
            t = i / n
            lng, lat = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            best = (elev(lng, lat), lng, lat)
            for k in range(-reach_km, reach_km + 1, 2):
                plng = lng + nx * k / (111 * math.cos(math.radians(lat))); plat = lat + ny * k / 111
                e = elev(plng, plat)
                if e > best[0]: best = (e, plng, plat)
            out.append([best[1], best[2]])
    out.append(coords[-1])
    # smooth (moving average) so the label runs along a calm line
    sm = []
    for i in range(len(out)):
        win = out[max(0, i - 2): i + 3]
        sm.append([round(sum(p[0] for p in win) / len(win), 4), round(sum(p[1] for p in win) / len(win), 4)])
    sm[0], sm[-1] = out[0], out[-1]
    return sm


feats = []
for en, af, wp in RANGES:
    feats.append({"type": "Feature", "properties": {"kind": "range", "name_en": en, "name_af": af},
                  "geometry": {"type": "LineString", "coordinates": snap(wp)}})

COORD = re.compile(r"\{\{\s*coord\s*\|([^}]*)\}\}", re.I)


def coord_of(text):
    m = COORD.search(text or "")
    if not m: return None
    parts = [p.strip() for p in m.group(1).split("|") if p.strip() and "=" not in p]
    nums, dirs = [], []
    for p in parts:
        if p.upper() in ("N", "S", "E", "W"): dirs.append(p.upper()); nums.append(None)
        else:
            try: nums.append(float(p))
            except ValueError: pass
    if "S" in dirs or "N" in dirs:
        vals, cur, res = [], [], []
        for p in parts:
            if p.upper() in ("N", "S", "E", "W"):
                v = sum(x / 60 ** i for i, x in enumerate(cur)); res.append(-v if p.upper() in ("S", "W") else v); cur = []
            else:
                try: cur.append(float(p))
                except ValueError: pass
        if len(res) >= 2: return [round(res[1], 4), round(res[0], 4)]
        return None
    fl = [x for x in nums if x is not None]
    if len(fl) >= 2: return [round(fl[1], 4), round(fl[0], 4)]
    return None


peaks = {}
if RAW:
    pages = {}
    for fn in sorted(RAW.glob("pages-*.jsonl")):
        for line in open(fn, encoding="utf-8"):
            r = json.loads(line)
            if r["lang"] == "en": pages.setdefault(r["title"], r["wikitext"])
    lst = pages.get("List of mountains in South Africa", "")
    for m in re.finditer(r"^\|\s*\[\[([^\]|]+)(?:\|([^\]]+))?\]\]\s*\|\|\s*\{\{convert\|(\d+)\|m", lst, re.M):
        title, label, h = m.group(1), m.group(2) or m.group(1), int(m.group(3))
        c = coord_of(pages.get(title) or pages.get(title[0].upper() + title[1:]))
        if c and 16 < c[0] < 33.5 and -35.5 < c[1] < -22: peaks[label] = {"h": h, "c": c, "src": "Wikipedia: List of mountains in South Africa"}
try:
    import urllib.request
    ne = json.loads(urllib.request.urlopen("https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_geography_regions_elevation_points.geojson", timeout=60).read())
    for f in ne["features"]:
        p = f["properties"]; lng, lat = f["geometry"]["coordinates"][:2]
        if 16 < lng < 33.5 and -35.5 < lat < -22 and p.get("name") and p["name"] not in peaks:
            peaks[p["name"]] = {"h": int(p.get("elevation") or 0) or None, "c": [round(lng, 4), round(lat, 4)], "src": "Natural Earth"}
except Exception as e:
    print("Natural Earth peaks:", e)
for name, p in sorted(peaks.items(), key=lambda kv: -(kv[1]["h"] or 0)):
    feats.append({"type": "Feature", "properties": {"kind": "peak", "name_en": name, "name_af": name, "h": p["h"], "src": p["src"]},
                  "geometry": {"type": "Point", "coordinates": p["c"]}})
json.dump({"type": "FeatureCollection", "features": feats}, open(ROOT / "geo/mountains.geojson", "w"), ensure_ascii=False, separators=(",", ":"))
print(f"{len(RANGES)} ranges, {len(peaks)} peaks")
