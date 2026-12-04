#!/usr/bin/env python3
"""Temporary water on the map (plan D31): flood outlines, one feature per flood, in geo/water.geojson.

Each outline is an illustration built from the sources' descriptions (which streets and parts of town
were under water), not a surveyed flood line; the record's water.note says so on its card.
"""
import json, math
from pathlib import Path
from shapely.geometry import LineString, Point, mapping
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parent.parent


def m2deg(lat, metres):  # approximate degrees for a buffer at this latitude
    return metres / (111_320 * math.cos(math.radians(lat)))


def corridor(points, width_m):
    lat = points[0][1]
    return LineString(points).buffer(m2deg(lat, width_m), cap_style=1, join_style=1)


FLOODS = {
    # Laingsburg, 25 January 1981. The Buffels River runs north to south through the town; it meets the
    # Baviaans (Bobbejaans) and Wilgehout rivers just upstream of the poort through the ridge south of town,
    # and the ridge pushed the water back north into the southern part of town (Wikipedia, Laingsburg Flood).
    "flood-laingsburg-1981": lambda: unary_union([
        corridor([[20.851, -33.165], [20.855, -33.180], [20.859, -33.193], [20.862, -33.204], [20.866, -33.214], [20.870, -33.226]], 260),
        corridor([[20.900, -33.197], [20.884, -33.203], [20.868, -33.208]], 180),   # Baviaans (Bobbejaans) River from the east
        corridor([[20.828, -33.206], [20.846, -33.207], [20.863, -33.209]], 160),   # Wilgehout River from the west
        Point(20.861, -33.201).buffer(m2deg(-33.2, 620)),                            # the lower town, almost fully covered by 14:00
    ]).simplify(0.0002),
}
feats = []
for fid, make in FLOODS.items():
    g = make()
    m = mapping(g)
    feats.append({"type": "Feature", "properties": {"id": fid, "kind": "flood"}, "geometry": m})
json.dump({"type": "FeatureCollection", "features": feats}, open(ROOT / "geo/water.geojson", "w"), separators=(",", ":"))
print(len(feats), "flood outlines")
