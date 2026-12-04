#!/usr/bin/env python3
"""geo/biomes-hi.geojson: the biome polygons cut exactly to the board's outline, for the sharp
close-up texture (repeating patterns that stay crisp at any zoom). From geo/biomes.geojson
(RESOLVE Ecoregions 2017, CC BY 4.0) and the board in geo/base.topo.json."""
import json
from pathlib import Path
from shapely.geometry import shape, mapping
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parent.parent


def topo_features(topo, name):
    """Minimal TopoJSON decoder for one object (arcs quantised or not)."""
    tr = topo.get("transform"); arcs = []
    for a in topo["arcs"]:
        x = y = 0; pts = []
        for p in a:
            if tr: x += p[0]; y += p[1]; pts.append([x * tr["scale"][0] + tr["translate"][0], y * tr["scale"][1] + tr["translate"][1]])
            else: pts.append(p)
        arcs.append(pts)
    def ring(ids):
        out = []
        for i in ids:
            pts = arcs[i] if i >= 0 else arcs[~i][::-1]
            out.extend(pts if not out else pts[1:])
        return out
    obj = topo["objects"][name]
    geoms = obj["geometries"] if obj["type"] == "GeometryCollection" else [obj]
    for g in geoms:
        if g["type"] == "Polygon": yield {"type": "Polygon", "coordinates": [ring(r) for r in g["arcs"]]}
        elif g["type"] == "MultiPolygon": yield {"type": "MultiPolygon", "coordinates": [[ring(r) for r in p] for p in g["arcs"]]}


topo = json.load(open(ROOT / "geo/base.topo.json"))
board = unary_union([shape(g).buffer(0) for g in topo_features(topo, "board")])
out = []
for f in json.load(open(ROOT / "geo/biomes.geojson"))["features"]:
    g = shape(f["geometry"]).buffer(0).intersection(board).simplify(0.002, preserve_topology=True)
    if g.is_empty: continue
    gj = mapping(g)
    def rnd(c): return [rnd(x) for x in c] if isinstance(c[0], (list, tuple)) else [round(c[0], 4), round(c[1], 4)]
    gj = {"type": gj["type"], "coordinates": rnd(gj["coordinates"])}
    out.append({"type": "Feature", "properties": f["properties"], "geometry": gj})
json.dump({"type": "FeatureCollection", "features": out}, open(ROOT / "geo/biomes-hi.geojson", "w"), separators=(",", ":"))
print(len(out), "biomes cut to the board;", (ROOT / "geo/biomes-hi.geojson").stat().st_size // 1024, "KB")
