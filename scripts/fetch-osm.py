#!/usr/bin/env python3
"""Fetch real outlines (footprints, walls, pits, cemeteries) around the atlas's landmarks from
OpenStreetMap's Overpass API, for the 3D replicas and shapes on the map. Runs on GitHub's runner
(fetch-osm.yml); output on branch osm-raw. OpenStreetMap data © OpenStreetMap contributors, ODbL 1.0.

  python3 scripts/fetch-osm.py            → raw/osm/footprints.json  {target id: [elements]}
"""
import json, os, time, urllib.parse, urllib.request

APIS = [os.environ.get("OVERPASS", "https://overpass-api.de/api/interpreter"), "https://overpass.kumi.systems/api/interpreter",
        "https://overpass.private.coffee/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"]
UA = "SA-History-Atlas/1.0 (https://github.com/divan-vdb/sa-history-atlas; footprints for an open history atlas)"
# id, lat, lng, radius in metres
TARGETS = [
    ("site-big-hole-kimberley", -28.7389, 24.7589, 700),
    ("site-voortrekker-monument", -25.7764, 28.1775, 400),
    ("site-union-buildings", -25.7404, 28.2121, 450),
    ("site-castle-of-good-hope", -33.9258, 18.4278, 260),
    ("site-vrouemonument", -29.1410, 26.2080, 450),
    ("site-paardekraal-monument", -26.0936, 27.7789, 450),
    ("site-fort-harlech", -26.09693, 27.78871, 200),
    ("site-ponte-city", -26.19056, 28.057083, 160),
    ("site-heroes-acre-pretoria", -25.7464, 28.1747, 450),
    ("site-tana-baru", -33.9186, 18.4150, 300),
    ("site-braamfontein-cemetery", -26.1900, 28.0270, 900),
    ("site-avalon-cemetery", -26.2964, 27.8622, 1200),
    ("site-taal-monument", -33.7656, 18.9573, 400),
    ("site-settlers-monument", -33.3123, 26.5193, 400),
    ("site-freedom-park", -25.7642, 28.1856, 600),
    ("site-rhodes-memorial", -33.9525, 18.4682, 250),
    ("site-hector-pieterson-memorial", -26.2394, 27.9081, 250),
]
KEYS = ['["building"]', '["historic"]', '["barrier"="wall"]', '["landuse"~"quarry|cemetery|grass"]', '["natural"="water"]',
        '["man_made"]', '["leisure"~"park|garden"]', '["amenity"="grave_yard"]', '["tourism"~"attraction|museum"]', '["memorial"]']


def query(lat, lng, r):
    parts = "".join(f"nwr(around:{r},{lat},{lng}){k};" for k in KEYS)
    q = f"[out:json][timeout:50];({parts});out geom;"   # full verbosity, so relations (the Castle) come with their members
    data = urllib.parse.urlencode({"data": q}).encode()
    for attempt in range(8):
        api = APIS[attempt % len(APIS)]
        try:
            req = urllib.request.Request(api, data=data, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=70) as resp:
                return json.load(resp)["elements"]
        except Exception as e:
            print("retry", attempt, api, e, flush=True); time.sleep(5 + 5 * attempt)
    return None


def main():
    os.makedirs("raw/osm", exist_ok=True)
    out = {}
    try:   # the previous extract (copied from branch osm-raw by the workflow): keep what this run cannot refetch
        out = json.load(open("raw/osm/footprints.json"))
    except Exception:
        pass
    for tid, lat, lng, r in TARGETS:
        els = query(lat, lng, r)
        if els is None: print(tid, "FAILED", flush=True); continue
        out[tid] = els
        print(tid, len(els), flush=True)
        json.dump(out, open("raw/osm/footprints.json", "w"), ensure_ascii=False)   # keep what we have so far
        time.sleep(4)
    open("raw/osm/README.md", "w").write("OpenStreetMap data © OpenStreetMap contributors, available under the Open Database Licence (ODbL 1.0).\n")


if __name__ == "__main__":
    main()
