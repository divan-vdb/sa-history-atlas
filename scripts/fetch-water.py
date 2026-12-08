#!/usr/bin/env python3
"""Water for the atlas (owner, 8 Dec 2026: "all water masses and dams, and rivers ... accurately added"):
lakes, pans and reservoirs, dam walls and rivers from OpenStreetMap (Geofabrik extracts, ODbL 1.0),
drainage basins from HydroBASINS (HydroSHEDS, CC BY 4.0), dam facts from Wikidata (CC0) and the
Department of Water and Sanitation's register of dams, where it can be downloaded.
Runs on GitHub's runner (fetch-water.yml); output on branch water-raw, processed by scripts/build-hydro.py.

  python3 scripts/fetch-water.py [osm] [basins] [wikidata] [dws]     (default: all)
"""
import io, json, math, os, re, subprocess, sys, time, urllib.parse, urllib.request, zipfile

UA = "SA-History-Atlas/1.0 (https://github.com/divan-vdb/sa-history-atlas; water layer for an open history atlas)"
OUT = "raw"
BBOX = (11.0, -36.0, 36.5, -16.0)          # wide enough for the Orange and Limpopo headwaters
PBF = [["https://download.geofabrik.de/africa/south-africa-latest.osm.pbf", "https://download.geofabrik.de/africa/south-africa-and-lesotho-latest.osm.pbf"],
       ["https://download.geofabrik.de/africa/swaziland-latest.osm.pbf", "https://download.geofabrik.de/africa/eswatini-latest.osm.pbf"],
       ["https://download.geofabrik.de/africa/lesotho-latest.osm.pbf"]]
KEEP_TAGS = ("name", "name:en", "name:af", "natural", "water", "landuse", "waterway", "intermittent", "salt", "seasonal", "basin",
             "reservoir_type", "start_date", "construction_date", "opening_date", "wikidata", "wikipedia", "ref", "operator",
             "height", "dam:type", "material", "tidal", "lock", "usage", "boat", "width")


def get(url, timeout=300, tries=4, data=None, headers=None):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, data=data, headers={"User-Agent": UA, **(headers or {})})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except Exception as e:
            print("retry", i, url, e, flush=True); time.sleep(10 * (i + 1))
    return None


def download(urls, path):
    for u in urls:
        r = subprocess.run(["curl", "-fsSL", "--retry", "4", "-A", UA, "-o", path, u])
        if r.returncode == 0 and os.path.getsize(path) > 1000:
            print("downloaded", u, os.path.getsize(path) // 2**20, "MB", flush=True)
            return u
    return None


def km2(geom):
    from shapely.geometry import shape
    lat = geom.centroid.y
    return geom.area * 111.32 * math.cos(math.radians(lat)) * 110.57


def rnd(c, n=5):
    return [rnd(x, n) for x in c] if isinstance(c[0], (list, tuple)) else [round(c[0], n), round(c[1], n)]


class Chunked:
    """Line-delimited GeoJSON features, split into parts under 90 MB (GitHub's file limit is 100 MB)."""
    def __init__(self, stem):
        self.stem, self.part, self.size, self.n, self.f = stem, 0, 0, 0, None
        self._open()

    def _open(self):
        if self.f: self.f.close()
        self.f = open(f"{self.stem}-{self.part}.geojsonl", "w")
        self.size = 0

    def write(self, feat):
        s = json.dumps(feat, ensure_ascii=False, separators=(",", ":")) + "\n"
        if self.size + len(s) > 90 * 2**20:
            self.part += 1; self._open()
        self.f.write(s); self.size += len(s); self.n += 1

    def close(self):
        self.f.close()


def osm():
    from shapely.geometry import shape, mapping
    os.makedirs(f"{OUT}/osm", exist_ok=True)
    meta = {"extracts": [], "fetched": time.strftime("%Y-%m-%d")}
    W, D, R = Chunked(f"{OUT}/osm/water"), Chunked(f"{OUT}/osm/dams"), Chunked(f"{OUT}/osm/rivers")
    seen = set()
    for i, urls in enumerate(PBF):
        src = download(urls, f"in{i}.osm.pbf")
        if not src: print("no extract for", urls); continue
        meta["extracts"].append(src)
        subprocess.run(["osmium", "tags-filter", "-O", "-o", f"w{i}.osm.pbf", f"in{i}.osm.pbf",
                        "nwr/natural=water", "nwr/landuse=reservoir,basin", "nwr/water", "nwr/waterway=dam,weir,riverbank",
                        "w/waterway=river,canal"], check=True)
        subprocess.run(["osmium", "export", "-O", "-f", "geojsonseq", "-a", "type,id", "-x", "print_record_separator=false",
                        "-o", f"w{i}.geojsonseq", f"w{i}.osm.pbf"], check=True)
        for line in open(f"w{i}.geojsonseq"):
            line = line.strip().lstrip("\x1e")
            if not line: continue
            f = json.loads(line)
            p = f["properties"]; gt = f["geometry"]["type"]
            key = (p.get("@type"), p.get("@id"), gt)
            if key in seen: continue
            seen.add(key)
            tags = {k: v for k, v in p.items() if k in KEEP_TAGS}
            tags["osm"] = f'{p.get("@type", "?")[0]}{p.get("@id")}'
            ww = p.get("waterway")
            try:
                g = shape(f["geometry"])
            except Exception:
                continue
            if ww in ("dam", "weir"):
                if not (p.get("name") or g.length * 100000 >= 120): continue
                D.write({"type": "Feature", "properties": tags, "geometry": {"type": gt, "coordinates": rnd(mapping(g)["coordinates"], 6)}})
            elif ww in ("river", "canal") and gt in ("LineString", "MultiLineString"):
                if ww == "canal" and not p.get("name"): continue
                g = g.simplify(0.00008, preserve_topology=False)
                if g.is_empty: continue
                R.write({"type": "Feature", "properties": tags, "geometry": {"type": g.geom_type, "coordinates": rnd(mapping(g)["coordinates"])}})
            elif gt in ("Polygon", "MultiPolygon") and (p.get("natural") == "water" or p.get("landuse") in ("reservoir", "basin") or p.get("water") or ww == "riverbank"):
                if p.get("water") in ("wastewater", "pond", "swimming_pool", "fishpond") and not p.get("name"): continue
                a = km2(g)
                tags["km2"] = round(a, 4)
                if a < 0.05 and not (p.get("name") and a >= 0.005): continue
                g = g.simplify(0.00003, preserve_topology=True)
                W.write({"type": "Feature", "properties": tags, "geometry": {"type": g.geom_type, "coordinates": rnd(mapping(g)["coordinates"])}})
        for fn in (f"in{i}.osm.pbf", f"w{i}.osm.pbf", f"w{i}.geojsonseq"):
            os.remove(fn)
    for c in (W, D, R): c.close()
    meta.update(water=W.n, dams=D.n, rivers=R.n)
    json.dump(meta, open(f"{OUT}/osm/meta.json", "w"), indent=1)
    print("osm", meta, flush=True)


def basins():
    import shapefile
    from shapely.geometry import shape, mapping, box
    os.makedirs(f"{OUT}/hydrobasins", exist_ok=True)
    clip = box(*BBOX)
    for zipnames, levels in ((["hybas_af_lev01-06_v1c.zip"], (4, 6)), (["hybas_af_lev08_v1c.zip", "hybas_af_lev07-12_v1c.zip"], (8,)),
                             (["hybas_af_lev10_v1c.zip", "hybas_af_lev07-12_v1c.zip"], (10,))):
        zipname = zipnames[0]
        if not download([f"https://data.hydrosheds.org/file/HydroBASINS/standard/{z}" for z in zipnames], "hb.zip"):
            print("HydroBASINS download failed", zipname); continue
        z = zipfile.ZipFile("hb.zip")
        for lev in levels:
            stem = f"hybas_af_lev{lev:02d}_v1c"
            names = {os.path.basename(n): n for n in z.namelist()}
            for ext in ("shp", "shx", "dbf"):
                open(f"{stem}.{ext}", "wb").write(z.read(names[f"{stem}.{ext}"]))
            r = shapefile.Reader(f"{stem}.shp")
            names = [fl[0] for fl in r.fields[1:]]
            out = Chunked(f"{OUT}/hydrobasins/lev{lev:02d}")
            tol = {4: 0.004, 6: 0.003, 8: 0.002, 10: 0.0015}[lev]
            for sr in r.iterShapeRecords():
                bb = sr.shape.bbox
                if bb[2] < BBOX[0] or bb[0] > BBOX[2] or bb[3] < BBOX[1] or bb[1] > BBOX[3]: continue
                g = shape(sr.shape.__geo_interface__).buffer(0).simplify(tol, preserve_topology=True)
                if g.is_empty: continue
                rec = dict(zip(names, list(sr.record)))
                props = {k: rec[k] for k in ("HYBAS_ID", "NEXT_DOWN", "NEXT_SINK", "MAIN_BAS", "SUB_AREA", "UP_AREA", "ENDO", "COAST", "ORDER") if k in rec}
                out.write({"type": "Feature", "properties": props, "geometry": {"type": g.geom_type, "coordinates": rnd(mapping(g)["coordinates"], 4)}})
            out.close()
            print("HydroBASINS level", lev, out.n, flush=True)
            for ext in ("shp", "shx", "dbf"): os.remove(f"{stem}.{ext}")
        os.remove("hb.zip")


SPARQL = """SELECT ?item ?itemLabel ?af ?cls ?coord ?inception ?service ?opening ?start ?end ?height ?volume ?area ?water ?waterLabel ?reservoir ?reservoirLabel ?enwiki ?afwiki ?osmrel ?osmway ?country WHERE {
  VALUES ?country { wd:Q258 wd:Q1013 wd:Q1050 }
  VALUES ?base { BASE }
  ?item wdt:P17 ?country ; wdt:P31 ?cls . ?cls wdt:P279* ?base .
  OPTIONAL { ?item wdt:P625 ?coord } OPTIONAL { ?item wdt:P571 ?inception } OPTIONAL { ?item wdt:P729 ?service }
  OPTIONAL { ?item wdt:P1619 ?opening } OPTIONAL { ?item wdt:P580 ?start } OPTIONAL { ?item wdt:P582 ?end }
  OPTIONAL { ?item wdt:P2048 ?height } OPTIONAL { ?item wdt:P2234 ?volume } OPTIONAL { ?item wdt:P2046 ?area }
  OPTIONAL { ?item wdt:P206 ?water } OPTIONAL { ?item wdt:P4661 ?reservoir }
  OPTIONAL { ?item rdfs:label ?af FILTER(LANG(?af) = "af") }
  OPTIONAL { ?enwiki schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> }
  OPTIONAL { ?afwiki schema:about ?item ; schema:isPartOf <https://af.wikipedia.org/> }
  OPTIONAL { ?item wdt:P402 ?osmrel } OPTIONAL { ?item wdt:P10689 ?osmway }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,af". }
}"""


def wikidata():
    os.makedirs(f"{OUT}/wikidata", exist_ok=True)
    # dam, reservoir, lake, pan/endorheic basin, lagoon, wetland
    for name, base in (("dams", "wd:Q12323"), ("reservoirs", "wd:Q131681"), ("lakes", "wd:Q23397"), ("lagoons", "wd:Q187223"), ("pans", "wd:Q1062657"), ("vleis", "wd:Q170321")):
        q = SPARQL.replace("BASE", base)
        body = get("https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"query": q, "format": "json"}), timeout=120,
                   headers={"Accept": "application/sparql-results+json"})
        if not body: print("wikidata failed", name); continue
        rows = json.loads(body)["results"]["bindings"]
        json.dump(rows, open(f"{OUT}/wikidata/{name}.json", "w"), ensure_ascii=False)
        print("wikidata", name, len(rows), flush=True)
        time.sleep(3)


def dws():
    """The Department of Water and Sanitation's List of Registered Dams (dam safety office), if it can be found."""
    os.makedirs(f"{OUT}/dws", exist_ok=True)
    found = []
    for page in ("https://www.dws.gov.za/DSO/Publications.aspx", "https://www.dws.gov.za/DSO/Default.aspx", "https://www.dws.gov.za/DSO/"):
        html = get(page, timeout=60, tries=2)
        if not html: continue
        html = html.decode("utf-8", "replace")
        for href in re.findall(r'href="([^"]+\.(?:xlsx?|csv|zip|pdf))"', html, re.I):
            if re.search(r"regist|dams", href, re.I): found.append(urllib.parse.urljoin(page, href.replace(" ", "%20")))
    found = list(dict.fromkeys(found))
    json.dump(found, open(f"{OUT}/dws/links.json", "w"), indent=1)
    for u in found[:6]:
        data = get(u, timeout=180, tries=2)
        if data:
            fn = re.sub(r"[^A-Za-z0-9._-]", "_", urllib.parse.unquote(u.rsplit("/", 1)[-1]))
            open(f"{OUT}/dws/{fn}", "wb").write(data)
            print("dws", fn, len(data), flush=True)


if __name__ == "__main__":
    steps = sys.argv[1:] or ["osm", "basins", "wikidata", "dws"]
    for s in steps:
        try:
            globals()[s]()
        except Exception as e:
            print("step failed:", s, repr(e), flush=True)
