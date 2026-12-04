#!/usr/bin/env python3
"""The sea around the board (plan D30): depth bands from Natural Earth's 1:10m bathymetry (public
domain), the two great currents along the coast, and the names of the oceans.

Downloads the shapefiles from Natural Earth's GitHub repository, clips them to the map's extent and
writes geo/sea.geojson:
  kind=depth   polygons deeper than `d` metres (200, 1000, 2000, 3000, 4000, 5000)
  kind=current the Agulhas (warm, flowing south-west) and Benguela (cold, flowing north) currents,
               drawn along their general course (approximate; for orientation, not navigation)
  kind=ocean   label points for the Atlantic and Indian oceans
"""
import io, json, urllib.request
from pathlib import Path
import shapefile
from shapely.geometry import shape, box, mapping

ROOT = Path(__file__).resolve().parent.parent
BASE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/10m_physical/ne_10m_bathymetry_all/"
CLIP = box(4, -48, 45, -12)
feats = []
for code, d in (("K_200", 200), ("J_1000", 1000), ("I_2000", 2000), ("H_3000", 3000), ("G_4000", 4000), ("F_5000", 5000)):
    parts = {ext: io.BytesIO(urllib.request.urlopen(f"{BASE}ne_10m_bathymetry_{code}.{ext}", timeout=120).read()) for ext in ("shp", "shx", "dbf")}
    r = shapefile.Reader(shp=parts["shp"], shx=parts["shx"], dbf=parts["dbf"])
    n = 0
    for s in r.shapes():
        g = shape(s.__geo_interface__)
        if not g.intersects(CLIP): continue
        g = g.intersection(CLIP).simplify(0.03, preserve_topology=True)
        if g.is_empty: continue
        m = mapping(g)
        def rnd(o):
            if isinstance(o, (list, tuple)) and o and isinstance(o[0], (int, float)): return [round(o[0], 3), round(o[1], 3)]
            return [rnd(x) for x in o]
        m["coordinates"] = rnd(m["coordinates"])
        feats.append({"type": "Feature", "properties": {"kind": "depth", "d": d}, "geometry": m}); n += 1
    print(code, n)

CURRENTS = [
    {"name_en": "Agulhas Current (warm)", "name_af": "Agulhasstroom (warm)", "warm": True,
     "line": [[33.4, -26.8], [32.6, -28.9], [31.4, -30.6], [29.8, -32.1], [27.8, -33.6], [25.4, -34.7], [22.8, -35.7], [20.6, -36.9]]},
    {"name_en": "Benguela Current (cold)", "name_af": "Benguelastroom (koud)", "warm": False,
     "line": [[17.2, -35.4], [16.6, -33.2], [15.6, -30.6], [14.4, -27.6], [13.3, -24.6], [12.4, -21.8]]},
]
for c in CURRENTS:
    feats.append({"type": "Feature", "properties": {"kind": "current", "name_en": c["name_en"], "name_af": c["name_af"], "warm": c["warm"]},
                  "geometry": {"type": "LineString", "coordinates": c["line"]}})
for en, af, at in (("Atlantic Ocean", "Atlantiese Oseaan", [14.4, -31.4]), ("Indian Ocean", "Indiese Oseaan", [30.2, -35.2])):
    feats.append({"type": "Feature", "properties": {"kind": "ocean", "name_en": en.upper(), "name_af": af.upper()}, "geometry": {"type": "Point", "coordinates": at}})
json.dump({"type": "FeatureCollection", "features": feats}, open(ROOT / "geo/sea.geojson", "w"), separators=(",", ":"), ensure_ascii=False)
print("geo/sea.geojson", (ROOT / "geo/sea.geojson").stat().st_size // 1024, "KB")
