#!/usr/bin/env python3
"""geo/footprints.geojson: real outlines for the 3D replicas, from the OpenStreetMap extract on branch
osm-raw (scripts/fetch-osm.py). OpenStreetMap data © OpenStreetMap contributors, ODbL 1.0.

  python3 scripts/build-footprints.py /path/to/osm-raw/osm/footprints.json

Each feature: {target: site record id, role: pit|fort|wall|building|statue, name, height, osm}.
"""
import json, math, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# target id → (lat, lng, radius in metres for what to keep)
KEEP = {}
for line in (ROOT / "scripts/fetch-osm.py").read_text().splitlines():
    line = line.strip()
    if line.startswith('("site-'):
        tid, lat, lng, r = eval(line.rstrip(","))
        KEEP[tid] = (lat, lng, r)


def dist(lat0, lng0, lat, lng):
    return math.hypot((lng - lng0) * 111320 * math.cos(math.radians(lat0)), (lat - lat0) * 110540)


def ring_of(geom):
    pts = [[round(p["lon"], 7), round(p["lat"], 7)] for p in geom]
    return pts


def join_ways(ways):
    """Join member ways into closed rings."""
    ways = [w[:] for w in ways if len(w) > 1]
    rings = []
    while ways:
        cur = ways.pop(0)
        changed = True
        while cur[0] != cur[-1] and changed:
            changed = False
            for i, w in enumerate(ways):
                if w[0] == cur[-1]: cur += w[1:]
                elif w[-1] == cur[-1]: cur += w[::-1][1:]
                elif w[-1] == cur[0]: cur = w + cur[1:]
                elif w[0] == cur[0]: cur = w[::-1] + cur[1:]
                else: continue
                ways.pop(i); changed = True; break
        if cur[0] == cur[-1] and len(cur) >= 4: rings.append(cur)
    return rings


def role(tags):
    if tags.get("historic") in ("castle", "fort") or tags.get("military") == "fort": return "fort"
    if tags.get("landuse") == "quarry" or tags.get("historic") == "mine" or tags.get("man_made") == "mineshaft" and False: return "pit"
    if tags.get("natural") == "water" and "hole" in tags.get("name", "").lower(): return "pit"
    if "big hole" in tags.get("name", "").lower(): return "pit"
    if tags.get("barrier") == "wall": return "wall"
    if tags.get("memorial") in ("statue", "bust") or tags.get("historic") == "memorial" and tags.get("memorial") in (None, "statue"): return "statue"
    if "building" in tags or tags.get("building:part"): return "building"
    if tags.get("historic") == "monument" or tags.get("man_made") == "obelisk": return "building"
    return None


def main(src):
    raw = json.load(open(src))
    out = []
    for tid, els in raw.items():
        if tid not in KEEP: continue
        lat0, lng0, r = KEEP[tid]
        n_build = 0
        for e in els:
            tags = e.get("tags", {})
            rl = role(tags)
            if not rl: continue
            props = {"target": tid, "role": rl, "osm": f"{e['type']}/{e['id']}"}
            if tags.get("name"): props["name"] = tags["name"]
            for k in ("height", "building:levels", "historic", "memorial", "building", "landuse", "natural"):
                if tags.get(k): props[k.replace(":", "_")] = tags[k]
            geom = None
            if e["type"] == "node":
                if dist(lat0, lng0, e["lat"], e["lon"]) > r: continue
                geom = {"type": "Point", "coordinates": [round(e["lon"], 7), round(e["lat"], 7)]}
            elif e["type"] == "way" and e.get("geometry"):
                pts = ring_of(e["geometry"])
                c = pts[len(pts) // 2]
                if dist(lat0, lng0, c[1], c[0]) > r * 1.2: continue
                if pts[0] == pts[-1] and len(pts) >= 4: geom = {"type": "Polygon", "coordinates": [pts]}
                elif rl == "wall": geom = {"type": "LineString", "coordinates": pts}
            elif e["type"] == "relation" and e.get("members"):
                outer = [ring_of(m["geometry"]) for m in e["members"] if m.get("role") == "outer" and m.get("geometry")]
                rings = join_ways(outer)
                if rings: geom = {"type": "MultiPolygon", "coordinates": [[rg] for rg in rings]}
            if not geom: continue
            if rl == "building":
                n_build += 1
                if n_build > 80: continue
            out.append({"type": "Feature", "properties": props, "geometry": geom})
    # a wall drawn as a closed line becomes a polygon too, so the laager's size can be measured
    for f in out:
        g = f["geometry"]
        if g["type"] == "LineString" and len(g["coordinates"]) >= 4 and g["coordinates"][0] == g["coordinates"][-1]:
            f["geometry"] = {"type": "Polygon", "coordinates": [g["coordinates"]]}
    fc = {"type": "FeatureCollection",
          "attribution": "© OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright)",
          "features": out}
    (ROOT / "geo/footprints.geojson").write_text(json.dumps(fc, ensure_ascii=False, separators=(",", ":")))
    from collections import Counter
    print(len(out), "features;", dict(Counter((f["properties"]["target"], f["properties"]["role"]) for f in out)))


if __name__ == "__main__":
    main(sys.argv[1])
