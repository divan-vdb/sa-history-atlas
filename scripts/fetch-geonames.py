#!/usr/bin/env python3
"""Place names for locating the battles, skirmishes and incidents in the owner's Anglo-Boer War timeline
(8 Dec 2026), many of which were fought on farms, at stations, drifts and hills that are not towns. GeoNames
(CC BY 4.0, https://www.geonames.org) for South Africa, Lesotho, Eswatini, Botswana and Namibia: populated
places, farms, stations, hills, passes, drifts, rivers and areas. Runs on GitHub's runner (fetch-geonames.yml);
output raw/geonames/places.tsv on branch geonames-raw (name, other names, lat, lon, feature code, country, admin1)."""
import csv, io, os, urllib.request, zipfile
UA = "SA-History-Atlas/1.0 (https://github.com/divan-vdb/sa-history-atlas; locating battles)"
KEEP = {"P", "S", "T", "H", "L", "V", "R"}
os.makedirs("raw/geonames", exist_ok=True)
n = 0
with open("raw/geonames/places.tsv", "w", newline="") as out:
    w = csv.writer(out, delimiter="\t")
    for cc in ["ZA", "LS", "SZ", "BW", "NA", "ZW", "MZ"]:
        data = urllib.request.urlopen(urllib.request.Request(f"https://download.geonames.org/export/dump/{cc}.zip", headers={"User-Agent": UA}), timeout=300).read()
        z = zipfile.ZipFile(io.BytesIO(data))
        for row in csv.reader(io.TextIOWrapper(z.open(f"{cc}.txt"), "utf-8"), delimiter="\t", quoting=csv.QUOTE_NONE):
            if row[6] not in KEEP: continue
            if cc in ("ZW", "MZ") and row[6] not in ("P", "T"): continue
            alts = ",".join(a for a in row[3].split(",") if a and len(a) < 40 and not a.startswith("http"))[:300]
            w.writerow([row[0], row[1], alts, row[4], row[5], row[7], cc, row[10]]); n += 1
        print(cc, n, flush=True)
open("raw/geonames/README.txt", "w").write("GeoNames (https://www.geonames.org), CC BY 4.0. Columns: geonameid, name, other names, lat, lon, feature code, country, admin1.\n")
