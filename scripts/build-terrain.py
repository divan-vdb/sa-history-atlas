#!/usr/bin/env python3
# Usage: python3 scripts/build-terrain.py <raw dir from the terrain-raw branch, e.g. raw/terrarium> <board GeoJSON (the "board" object of geo/base.topo.json)> geo/terrain
"""Build the atlas's hillshade DEM (geo/terrain/{z}/{x}/{y}.png, Terrarium encoding)
from raw zoom-8 Terrarium tiles. Elevation is kept inside South Africa, Lesotho and
Eswatini (the raised board) and flattened to 0 outside, so relief shading stops at the
board's edge."""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw

RAW, BOARD, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
Z = 8
xs = sorted(int(d) for d in os.listdir(f"{RAW}/{Z}"))
ys = sorted({int(f[:-4]) for x in xs for f in os.listdir(f"{RAW}/{Z}/{x}")})
X0, Y0 = xs[0], ys[0]
W, H = len(xs) * 256, len(ys) * 256
elev = np.zeros((H, W), dtype=np.float32)
for x in xs:
    for y in ys:
        a = np.asarray(Image.open(f"{RAW}/{Z}/{x}/{y}.png").convert("RGB"), dtype=np.float32)
        e = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
        elev[(y - Y0) * 256:(y - Y0 + 1) * 256, (x - X0) * 256:(x - X0 + 1) * 256] = e

def gpx(lng, lat, z=Z):
    n = 256 * 2 ** z
    s = math.sin(math.radians(lat))
    return ((lng + 180) / 360 * n, (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * n)

board = json.load(open(BOARD))
geoms = board["geometries"] if board["type"] == "GeometryCollection" else [f["geometry"] for f in board["features"]]
mask = Image.new("L", (W, H), 0)
dr = ImageDraw.Draw(mask)
for g in geoms:
    polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
    for poly in polys:
        for i, ring in enumerate(poly):
            pts = [(px - X0 * 256, py - Y0 * 256) for px, py in (gpx(lng, lat) for lng, lat in ring)]
            dr.polygon(pts, fill=255 if i == 0 else 0)
m = np.asarray(mask) > 127
elev = np.where(m, np.maximum(elev, 0), 0).astype(np.float32)
print("mosaic", W, H, "tiles x", xs[0], xs[-1], "y", ys[0], ys[-1], "max elev inside", float(elev.max()))

def encode(e):
    v = np.clip(e, -32768, 32767) + 32768
    r = np.floor(v / 256); g = np.floor(v) - r * 256; b = np.floor((v - np.floor(v)) * 256)
    return Image.fromarray(np.dstack([r, g, b]).astype(np.uint8), "RGB")

count = 0
for z in range(3, Z + 1):
    f = 2 ** (Z - z)
    tx0, tx1 = (X0 * 256) // (256 * f), (X0 * 256 + W - 1) // (256 * f)
    ty0, ty1 = (Y0 * 256) // (256 * f), (Y0 * 256 + H - 1) // (256 * f)
    for tx in range(tx0, tx1 + 1):
        for ty in range(ty0, ty1 + 1):
            win = np.zeros((256 * f, 256 * f), dtype=np.float32)
            gx0, gy0 = tx * 256 * f - X0 * 256, ty * 256 * f - Y0 * 256
            sx0, sy0 = max(0, gx0), max(0, gy0)
            sx1, sy1 = min(W, gx0 + 256 * f), min(H, gy0 + 256 * f)
            if sx1 <= sx0 or sy1 <= sy0: continue
            win[sy0 - gy0:sy1 - gy0, sx0 - gx0:sx1 - gx0] = elev[sy0:sy1, sx0:sx1]
            if f > 1: win = win.reshape(256, f, 256, f).mean(axis=(1, 3))
            path = f"{OUT}/{z}/{tx}/{ty}.png"
            os.makedirs(os.path.dirname(path), exist_ok=True)
            encode(win).save(path, optimize=True)
            count += 1
nw = (X0 * 256, Y0 * 256); se = (X0 * 256 + W, Y0 * 256 + H)
def lnglat(px, py, z=Z):
    n = 256 * 2 ** z
    return px / n * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * py / n))))
print("tiles written", count, "bounds", [round(v, 4) for v in (*lnglat(*nw)[:1], lnglat(*se)[1], lnglat(*se)[0], lnglat(*nw)[1])])
