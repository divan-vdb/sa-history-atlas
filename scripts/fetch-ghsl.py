#!/usr/bin/env python3
"""Built-up areas over time from the Global Human Settlement Layer (GHS-BUILT-S R2023A, 30 arc-second
grid, epochs 1975-2020; European Commission JRC, CC BY 4.0). Runs on GitHub's runner
(.github/workflows/fetch-ghsl.yml); clips each global grid to southern Africa and saves a small
GeoTIFF per epoch in raw/ghsl/ (branch urban-raw). scripts/build-urban.py turns them into town outlines."""
import io, os, re, subprocess, sys, urllib.request, zipfile
import rasterio
from rasterio.windows import from_bounds

UA = "SA-History-Atlas/1.0 (https://github.com/divan-vdb/sa-history-atlas)"
ROOT = "https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_BUILT_S_GLOBE_R2023A"
BOX = (16.0, -35.2, 33.5, -21.8)
os.makedirs("raw/ghsl", exist_ok=True)
for ep in range(1975, 2025, 5):
    d = f"{ROOT}/GHS_BUILT_S_E{ep}_GLOBE_R2023A_4326_30ss/V1-0/"
    html = urllib.request.urlopen(urllib.request.Request(d, headers={"User-Agent": UA}), timeout=120).read().decode()
    z = sorted(set(re.findall(r'href="([^"]+\.zip)"', html)))
    if not z: print(ep, "no zip in", d); continue
    url = z[0] if z[0].startswith("http") else d + z[0]
    print(ep, url, flush=True)
    subprocess.run(["curl", "-sSL", "-A", UA, "-o", "/tmp/g.zip", url], check=True)
    with zipfile.ZipFile("/tmp/g.zip") as zf:
        tif = [n for n in zf.namelist() if n.endswith(".tif")][0]
        zf.extract(tif, "/tmp/g")
    with rasterio.open(f"/tmp/g/{tif}") as src:
        w = from_bounds(*BOX, transform=src.transform)
        a = src.read(1, window=w)
        prof = src.profile.copy()
        prof.update(width=a.shape[1], height=a.shape[0], transform=src.window_transform(w), compress="deflate", predictor=2, tiled=False)
        prof.pop("blockxsize", None); prof.pop("blockysize", None)
        with rasterio.open(f"raw/ghsl/built_{ep}.tif", "w", **prof) as dst: dst.write(a, 1)
    os.remove("/tmp/g.zip"); subprocess.run(["rm", "-rf", "/tmp/g"])
    print(ep, a.shape, a.max(), flush=True)
