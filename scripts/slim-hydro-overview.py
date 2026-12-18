"""Slim geo/hydro/overview.geojson for the first visit (owner's go-ahead, 18 Dec 2026).

Split: the big reservoirs, the dam markers and labels, and every water body of 5 km2 or more stay in overview.geojson
(loaded at the start); the smaller pans and dams go to overview-detail.geojson, which js/hydro.js loads only once the
map is zoomed in to 6 or closer (at the opening zoom they are smaller than a pixel).

The small reservoirs and pans in the overview are drawn only up to zoom 9.1 (js/hydro.js: CELL_MINZOOM + 0.6), where one
screen pixel is about 0.0026 degrees, so their outlines are simplified to 0.0006 degrees (about a quarter of a pixel) and
rounded to 4 decimals (about 11 m). The 7 big reservoirs are drawn at every zoom and keep their full outlines. Points
(dam markers and labels) are untouched. Run again after re-fetching the water data: python3 scripts/slim-hydro-overview.py
"""
import json
from shapely.geometry import shape, mapping

P = 'geo/hydro/overview.geojson'
D = 'geo/hydro/overview-detail.geojson'
SPLIT_KM2 = 5
TOL = 0.0006

def rnd(c):
    return [round(c[0], 4), round(c[1], 4)] if isinstance(c[0], (int, float)) else [rnd(x) for x in c]

def count(c):
    return 1 if isinstance(c[0], (int, float)) else sum(count(x) for x in c)

g = json.load(open(P, encoding='utf-8'))
before = sum(count(f['geometry']['coordinates']) for f in g['features'])
for f in g['features']:
    geom = f['geometry']
    if geom['type'] == 'Point' or f['properties'].get('big'):
        continue
    s = shape(geom).simplify(TOL, preserve_topology=True)
    if s.is_empty or s.area == 0:
        continue                                     # keep the original rather than lose a tiny pan
    geom = mapping(s)
    f['geometry'] = {'type': geom['type'], 'coordinates': rnd(json.loads(json.dumps(geom['coordinates'])))}
after = sum(count(f['geometry']['coordinates']) for f in g['features'])
small = lambda f: f['geometry']['type'] != 'Point' and not f['properties'].get('big') and (f['properties'].get('a') or 0) < SPLIT_KM2
core = [f for f in g['features'] if not small(f)]
detail = [f for f in g['features'] if small(f)]
for path, feats in ((P, core), (D, detail)):
    with open(path, 'w', encoding='utf-8') as out:
        json.dump({'type': 'FeatureCollection', 'features': feats}, out, ensure_ascii=False, separators=(',', ':'))
print(f'{len(g["features"])} features, points {before} -> {after}; start file {len(core)}, zoomed-in file {len(detail)}')
