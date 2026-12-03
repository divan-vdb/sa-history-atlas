#!/usr/bin/env python3
"""Download raw elevation tiles (Terrarium encoding) for southern Africa.

Runs on GitHub's servers (see .github/workflows/fetch-terrain.yml), because Claude's
workspace cannot reach the AWS Open Data bucket. Source: Terrain Tiles on AWS
(Mapzen/Linux Foundation; data from SRTM, GMTED, ETOPO1 and others).
Output: raw/terrarium/{z}/{x}/{y}.png for zoom Z, covering the bounding box below.
"""
import math, os, sys, time, urllib.request

Z = int(os.environ.get("Z", "8"))
W, S, E, N = 13.0, -37.5, 37.0, -19.5   # lon/lat box: South Africa, Lesotho, Eswatini and some context
URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"

def tile(lon, lat, z):
    n = 2 ** z
    x = int((lon + 180) / 360 * n)
    y = int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    return x, y

x0, y0 = tile(W, N, Z)
x1, y1 = tile(E, S, Z)
count = 0
for x in range(x0, x1 + 1):
    for y in range(y0, y1 + 1):
        path = f"raw/terrarium/{Z}/{x}/{y}.png"
        os.makedirs(os.path.dirname(path), exist_ok=True)
        for attempt in range(4):
            try:
                with urllib.request.urlopen(URL.format(z=Z, x=x, y=y), timeout=60) as r, open(path, "wb") as f:
                    f.write(r.read())
                break
            except Exception as e:  # retry transient errors
                print("retry", x, y, e, file=sys.stderr); time.sleep(2 + attempt * 3)
        else:
            sys.exit(f"failed {x},{y}")
        count += 1
print(f"z{Z}: x {x0}-{x1}, y {y0}-{y1}: {count} tiles")
