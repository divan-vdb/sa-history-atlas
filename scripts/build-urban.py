#!/usr/bin/env python3
"""Town and city outlines through time (plan D32) from the Global Human Settlement Layer
(GHS-BUILT-S R2023A, 30 arc-second grid, JRC, CC BY 4.0; fetched by fetch-ghsl.yml to urban-raw).

A grid cell counts as built-up when buildings cover at least THRESH m² of it (about a tenth of the
cell). Cells are joined into outlines, smoothed and simplified; one set per five-year epoch
1975-2020, all in geo/urban.geojson with an `ep` property. The map shows the latest epoch at or
before the selected year; before 1975 there is no satellite record, so towns show as markers only.

Usage: build-urban.py URBAN_RAW_DIR
"""
import json, sys
from pathlib import Path
import numpy as np
import rasterio
from rasterio.features import shapes
from shapely.geometry import shape, mapping, Polygon, MultiPolygon
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parent.parent
RAW = Path(sys.argv[1])
THRESH = 80_000      # m² of buildings in a ~0.8 km² cell
MIN_CELLS = 3        # drop specks smaller than about 2.5 km²
board = None
try:
    import topojson  # noqa: F401
except ImportError:
    pass

feats = []
for ep in range(1975, 2025, 5):
    src = rasterio.open(RAW / f"built_{ep}.tif")
    a = src.read(1)
    mask = (a >= THRESH).astype(np.uint8)
    cell_area = abs(src.transform.a * src.transform.e)
    polys = [shape(g) for g, v in shapes(mask, mask=mask.astype(bool), transform=src.transform) if v == 1]
    u = unary_union(polys)
    # smooth the stair-step cell edges a little, then simplify
    u = u.buffer(0.004, join_style=1).buffer(-0.003, join_style=1).simplify(0.0025, preserve_topology=True)
    parts = list(u.geoms) if isinstance(u, MultiPolygon) else [u]
    kept = 0
    for p in parts:
        if p.is_empty or p.area < MIN_CELLS * cell_area: continue
        g = mapping(p)
        def rnd(c): return [round(c[0], 3), round(c[1], 3)]
        g["coordinates"] = [[rnd(c) for c in ring] for ring in g["coordinates"]]
        feats.append({"type": "Feature", "properties": {"ep": ep, "km2": round(p.area * 111 * 111 * 0.86, 1)}, "geometry": g})
        kept += 1
    print(ep, f"{int(mask.sum())} built-up cells -> {kept} outlines")
json.dump({"type": "FeatureCollection", "features": feats}, open(ROOT / "geo/urban.geojson", "w"), separators=(",", ":"))
print(f"geo/urban.geojson: {len(feats)} outlines, {(ROOT / 'geo/urban.geojson').stat().st_size // 1024} KB")
