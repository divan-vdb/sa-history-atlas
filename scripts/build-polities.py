#!/usr/bin/env python3
"""geo/polities.geojson: the historical regions of southern Africa, one outline per polity per period
(owner, 8 Dec 2026: "the map must be consistent in terms of the regions and the dates").

Outlines are built from real geography wherever a historical border followed it: the coast and today's
international borders and provinces (geo/base.topo.json, Natural Earth) and the Orange, Vaal, Tugela, Kei and
Pongola rivers. Frontiers that ran across country (the VOC's expanding eastern and northern limits, the
Fish and Keiskamma rivers, the Buffalo, the Transvaal's western border, Griqualand East and West, Tongaland,
Stellaland, Goshen, the Nieuwe Republiek) are drawn by hand from town positions and river courses, and every
feature says so: these are approximate outlines of claimed or ruled territory, not surveyed borders.
Inside lands claimed by the Boer republics, African kingdoms such as the Pedi and Venda kept their
independence for decades; they are drawn on top.

  python3 scripts/build-polities.py      → geo/polities.geojson
"""
import json
from pathlib import Path
from shapely.geometry import shape, mapping, Polygon, MultiPolygon, LineString, Point
from shapely.ops import unary_union, linemerge
from shapely.ops import polylabel

ROOT = Path(__file__).resolve().parent.parent
topo = json.load(open(ROOT / "geo/base.topo.json"))
TR = topo.get("transform")
ARCS = []
for a in topo["arcs"]:
    x = y = 0; pts = []
    for p in a:
        if TR: x += p[0]; y += p[1]; pts.append((x * TR["scale"][0] + TR["translate"][0], y * TR["scale"][1] + TR["translate"][1]))
        else: pts.append(tuple(p))
    ARCS.append(pts)


def _line(ids):
    out = []
    for i in ids:
        pts = ARCS[i] if i >= 0 else ARCS[~i][::-1]
        out.extend(pts if not out else pts[1:])
    return out


def topo_geoms(name):
    out = []
    for g in topo["objects"][name]["geometries"]:
        t = g["type"]; props = g.get("properties") or {}
        if t == "Polygon": geom = Polygon(_line(g["arcs"][0]), [_line(r) for r in g["arcs"][1:]])
        elif t == "MultiPolygon": geom = MultiPolygon([Polygon(_line(p[0]), [_line(r) for r in p[1:]]) for p in g["arcs"]])
        elif t == "LineString": geom = LineString(_line(g["arcs"]))
        elif t == "MultiLineString": geom = unary_union([LineString(_line(a)) for a in g["arcs"]])
        else: continue
        out.append((props, geom.buffer(0) if geom.geom_type.endswith("Polygon") else geom))
    return out


PROV = {p.get("name") or p.get("name_en"): g for p, g in topo_geoms("provinces")}
CTRY = {p.get("name") or p.get("name_en"): g for p, g in topo_geoms("countries")}
NEIGH = {p.get("name") or p.get("name_en"): g for p, g in topo_geoms("neighbours")}
RIV = {}
for p, g in topo_geoms("rivers"):
    RIV.setdefault(p["name_en"], []).append(g)
def _merge(v):
    u = unary_union(v)
    return linemerge(u) if u.geom_type == "MultiLineString" else u
RIV = {k: _merge(v) for k, v in RIV.items()}

U = lambda *gs: unary_union([g for g in gs if g is not None and not g.is_empty])
P = lambda pts: Polygon(pts).buffer(0)

SA = CTRY["South Africa"]; LS = CTRY["Lesotho"]; SZ = CTRY["Eswatini"]
MZ, BW, NA, ZW = NEIGH["Mozambique"], NEIGH["Botswana"], NEIGH["Namibia"], NEIGH["Zimbabwe"]
WC, EC, NC, FS = PROV["Western Cape"], PROV["Eastern Cape"], PROV["Northern Cape"], PROV["Free State"]
KZN, GP, LP, MP, NW = PROV["KwaZulu-Natal"], PROV["Gauteng"], PROV["Limpopo"], PROV["Mpumalanga"], PROV["North West"]


def longest(g):
    return max(g.geoms, key=lambda x: x.length) if g.geom_type == "MultiLineString" else g


def side_of(line_pts, far_pts):
    """Polygon made of a boundary line and points beyond it (the side to cut away or keep)."""
    return P(list(line_pts) + list(far_pts))


# ---- the Orange: everything north of it (from the mouth to the Lesotho border)
orange = longest(RIV["Orange River"])
o = list(orange.coords)
if o[0][0] > o[-1][0]: o = o[::-1]            # west (mouth) → east
NORTH_OF_ORANGE = side_of(o, [(o[-1][0], -20.0), (10.0, -20.0), (10.0, o[0][1])])

# ---- the Tugela, mouth → its confluence with the Buffalo (about 30.84 E, 28.73 S)
tug = longest(RIV["Tugela River"])
t = list(tug.coords)
if t[0][0] < t[-1][0]: t = t[::-1]            # east (mouth) → west
ci = min(range(len(t)), key=lambda i: (t[i][0] - 30.84) ** 2 + (t[i][1] + 28.73) ** 2)
TUGELA_LOWER = t[:ci + 1]
BUFFALO = [(30.84, -28.73), (30.53, -28.35), (30.42, -28.10), (30.25, -27.85), (30.05, -27.60), (29.95, -27.40)]
ZULU_SIDE = side_of(TUGELA_LOWER + BUFFALO[1:], [(29.95, -26.6), (33.5, -26.6), (33.5, t[0][1] - 0.4), (t[0][0] + 0.4, t[0][1] - 0.4)])

# ---- the Great Kei, mouth → upper course, then on to the Lesotho border near the Orange
kei = longest(RIV["Great Kei River"])
k = list(kei.coords)
if k[0][0] < k[-1][0]: k = k[::-1]            # east (mouth) → west (upper course)
KEI_LINE = k + [(27.05, -31.40), (27.00, -30.65)]
EAST_OF_KEI = side_of(KEI_LINE, [(27.00, -29.0), (33.0, -29.0), (33.0, k[0][1] - 1.0), (k[0][0] + 0.5, k[0][1] - 1.0)])

# hand-drawn frontier lines (lon, lat), from town positions and river courses
FISH = [(27.13, -33.49), (26.75, -33.25), (26.35, -33.00), (26.00, -32.85), (25.81, -32.74), (25.70, -32.40), (25.62, -32.17), (25.55, -31.75), (25.50, -31.50)]
KEISKAMMA_1847 = [(27.49, -33.28), (27.30, -32.95), (27.15, -32.68), (27.00, -32.40), (26.95, -31.90), (26.80, -31.20), (26.71, -30.69)]
EAST_OF_FISH = side_of(FISH, [(25.50, -29.5), (33.0, -29.5), (33.0, -34.5), (27.13, -34.5)])
EAST_OF_KEISKAMMA = side_of(KEISKAMMA_1847, [(26.71, -29.5), (33.0, -29.5), (33.0, -34.5), (27.49, -34.5)])
MBASHE = [(28.90, -32.25), (28.60, -31.85), (28.30, -31.40), (28.10, -31.00), (27.85, -30.55)]
EAST_OF_MBASHE = side_of(MBASHE, [(27.85, -29.0), (33.0, -29.0), (33.0, -33.5), (28.90, -33.5)])
# the Transvaal's western border with Stellaland, Goshen, British Bechuanaland and Griqualand West
ZAR_WEST = [(25.00, -27.95), (25.15, -27.20), (25.35, -26.70), (25.55, -26.30), (25.75, -25.85), (25.80, -25.40), (25.85, -24.60)]
WEST_OF_ZAR = side_of(ZAR_WEST, [(25.85, -20.0), (15.0, -20.0), (15.0, -27.95)])

CAPE_ALL = U(WC, EC, NC)
CAPE_S_ORANGE = CAPE_ALL.difference(NORTH_OF_ORANGE)

# VOC and early British stages, clipped to the land
V1 = P([(18.30, -33.80), (18.62, -33.76), (18.74, -33.95), (18.66, -34.45), (18.20, -34.45), (18.20, -33.80)])
V2 = P([(17.80, -32.70), (18.35, -32.75), (18.90, -32.85), (19.20, -33.15), (19.35, -33.45), (19.25, -33.75), (19.45, -34.10), (19.40, -34.70), (17.80, -34.70)])
V3 = P([(17.60, -31.20), (18.30, -31.40), (19.30, -31.30), (19.90, -31.90), (20.80, -32.60), (22.20, -33.10), (23.50, -33.20), (24.30, -33.50), (24.60, -33.70), (25.00, -33.90), (25.10, -34.80), (17.60, -34.80)])
V4 = P([(15.0, -29.68), (17.05, -29.68), (18.00, -29.80), (19.50, -30.80), (21.00, -31.40), (22.50, -31.60), (24.00, -31.40), (24.90, -30.80), (25.50, -31.50)] + FISH[::-1] + [(27.13, -35.0), (15.0, -35.0)])
V5 = P([(15.0, -29.68), (17.05, -29.68), (18.50, -29.90), (20.00, -30.60), (21.50, -30.60), (23.00, -30.30), (24.20, -30.00), (25.20, -30.55), (26.00, -30.60), (26.50, -31.50), (26.30, -32.30), (26.60, -32.90), (27.13, -33.49), (27.13, -35.0), (15.0, -35.0)])
GE = SA.intersection(P([(28.30, -30.20), (29.20, -29.85), (29.95, -30.00), (30.05, -30.50), (29.50, -30.95), (28.90, -31.10), (28.30, -30.80)]))
PONDO = SA.intersection(P([(29.00, -31.75), (29.30, -31.20), (29.60, -30.95), (30.00, -30.95), (30.25, -31.10), (30.60, -31.20), (29.60, -32.40), (29.00, -32.10)])).difference(GE)
GW = SA.intersection(NORTH_OF_ORANGE).intersection(P([(22.40, -27.95), (23.50, -27.85), (24.60, -27.80), (24.98, -27.95), (25.40, -28.40), (25.60, -29.70), (22.40, -29.90)])).difference(FS)
BB = SA.intersection(P([(20.00, -24.60), (25.90, -24.60), (25.90, -28.00), (24.98, -27.95), (24.60, -27.80), (23.50, -27.85), (22.00, -27.95), (22.00, -26.50), (20.00, -26.50)])).intersection(WEST_OF_ZAR).difference(GW)
GORDONIA = SA.intersection(NORTH_OF_ORANGE).difference(GW).difference(BB).difference(FS).intersection(WEST_OF_ZAR).intersection(P([(15, -20), (23.0, -20), (23.0, -30.5), (15, -30.5)]))
TRANSKEI_ALL = EC.intersection(EAST_OF_KEI)
KAFFRARIA = EC.intersection(EAST_OF_KEISKAMMA).difference(EAST_OF_KEI)
XHOSA_PRE1847 = EC.intersection(EAST_OF_FISH).difference(EAST_OF_MBASHE).difference(P([(26.4, -29.0), (33.0, -29.0), (33.0, -31.3), (26.4, -31.3)]))
TRANSKEI_W = TRANSKEI_ALL.difference(GE).difference(PONDO)

UTRECHT = KZN.intersection(P([(29.90, -27.45), (30.60, -27.40), (30.75, -27.90), (30.50, -28.10), (30.10, -28.00), (29.95, -27.75)]))
VRYHEID = KZN.intersection(P([(30.55, -27.30), (31.30, -27.20), (31.50, -27.70), (31.25, -28.40), (30.75, -28.45), (30.50, -28.05)])).difference(UTRECHT)
TONGALAND = KZN.intersection(P([(31.95, -26.80), (33.20, -26.80), (33.20, -27.90), (32.40, -28.05), (32.00, -27.55), (31.95, -27.10)]))
ZULU_ALL = KZN.intersection(ZULU_SIDE)
ZULU_KINGDOM = ZULU_ALL.difference(UTRECHT).difference(TONGALAND)
NATAL_1843 = KZN.difference(ZULU_SIDE).difference(GE)
ZAR_CORE = U(GP, LP, MP, NW).difference(WEST_OF_ZAR)
STELLALAND = SA.intersection(P([(24.20, -26.45), (25.20, -26.45), (25.25, -27.30), (24.60, -27.65), (24.10, -27.20)])).intersection(WEST_OF_ZAR)
GOSHEN = SA.intersection(P([(25.35, -25.65), (25.85, -25.65), (25.85, -26.15), (25.30, -26.10)]))
PEDI = SA.intersection(P([(29.60, -24.40), (30.30, -24.30), (30.40, -24.90), (29.90, -25.20), (29.50, -24.90)]))
VENDA = SA.intersection(P([(29.80, -22.50), (31.00, -22.40), (31.20, -23.00), (30.50, -23.40), (29.80, -23.20)]))

PHILIPPOLIS = FS.intersection(P([(24.75, -29.85), (25.75, -29.75), (26.05, -30.10), (25.70, -30.55), (24.85, -30.45)])).union(NC.intersection(P([(24.75, -29.85), (25.30, -29.85), (25.30, -30.45), (24.85, -30.45)])))
THABANCHU = FS.intersection(P([(26.55, -29.05), (27.05, -29.00), (27.15, -29.35), (26.75, -29.45), (26.50, -29.30)]))
NDEBELE = SA.intersection(P([(25.30, -24.90), (26.80, -24.90), (27.40, -25.60), (27.00, -26.40), (25.70, -26.40), (25.20, -25.80)]))
LAND = U(SA, BW, ZW, MZ, LS, SZ, NA)
MAPUNGUBWE = LAND.intersection(P([(28.55, -21.55), (30.25, -21.55), (30.45, -22.45), (29.65, -23.05), (28.6, -22.85), (28.25, -22.2)]))
MUTAPA = U(ZW, MZ).intersection(P([(28.5, -15.4), (34.6, -15.4), (35.1, -19.4), (32.6, -20.6), (29.0, -19.6)]))
MTHETHWA = KZN.intersection(P([(31.55, -28.25), (32.45, -28.15), (32.1, -28.95), (31.7, -29.05), (31.4, -28.65)]))
NDWANDWE = KZN.intersection(P([(31.25, -27.3), (32.3, -27.3), (32.4, -28.1), (31.55, -28.25), (31.15, -27.9)])).difference(MTHETHWA)
SWELLENDAM = CAPE_ALL.intersection(P([(19.6, -33.5), (20.6, -33.25), (22.5, -33.3), (23.5, -33.4), (24.0, -33.75), (23.8, -34.3), (20.0, -34.95), (19.35, -34.4)]))
GRAAFFREINET = CAPE_ALL.intersection(P([(23.4, -31.35), (25.5, -31.35), (26.05, -32.3), (25.85, -33.0), (24.3, -33.3), (23.25, -32.6)]))
WINBURG = FS.intersection(P([(26.3, -28.1), (27.6, -28.0), (27.8, -28.9), (26.8, -29.1), (26.2, -28.7)]))
POTCHEF = SA.intersection(P([(26.4, -26.2), (27.9, -26.0), (28.1, -26.9), (27.0, -27.1), (26.3, -26.8)]))
LYDENBURG = SA.intersection(P([(29.95, -24.45), (31.0, -24.4), (31.1, -25.6), (30.0, -25.8), (29.75, -25.0)]))
DIGGERS = SA.intersection(Point(24.52, -28.54).buffer(0.16))
KLEINVRY = SA.intersection(P([(30.85, -26.95), (31.15, -26.85), (31.22, -27.05), (30.95, -27.13)]))
_kok = P([(29.25, -30.4), (29.6, -30.4), (29.6, -30.7), (29.25, -30.7)])
_white_ne = P([(27.0, -30.6), (28.4, -30.6), (28.5, -31.0), (28.0, -31.35), (27.3, -31.4), (27.0, -31.2)])
TRANSKEI_HL = U(TRANSKEI_ALL, GE.intersection(EC)).difference(_kok).difference(_white_ne)
CISKEI = EC.intersection(P([(26.95, -33.5), (27.55, -33.25), (27.55, -32.95), (27.3, -32.7), (27.1, -32.1), (26.85, -31.85), (26.6, -32.2), (26.75, -32.9), (26.75, -33.3)]))
BOPHUTHA = SA.intersection(U(P([(25.0, -25.4), (26.0, -25.3), (26.3, -25.8), (25.8, -26.3), (25.1, -26.1)]), P([(27.6, -25.2), (28.4, -25.1), (28.5, -25.5), (27.8, -25.6)]),
                             P([(27.0, -25.4), (27.5, -25.4), (27.5, -25.75), (27.0, -25.7)]), P([(24.6, -27.4), (24.95, -27.4), (24.95, -27.75), (24.6, -27.75)]),
                             P([(26.7, -29.1), (27.0, -29.1), (27.0, -29.35), (26.7, -29.35)])))
VENDA_HL = SA.intersection(P([(30.0, -22.45), (31.05, -22.4), (31.2, -22.95), (30.55, -23.3), (30.0, -23.15)]))
C = {  # palette: British (rose), Boer republics (ochre), Griqua (mauve), African kingdoms (green), Portuguese (violet), German (grey)
    "british": "#b5524a", "dutch": "#b0703c", "boer": "#c9922e", "griqua": "#9a5b86", "african": "#4f8a5b",
    "portuguese": "#7c5fa8", "german": "#7a7a72", "union": "#8a6d4a", "modern": "#6b7f8c", "homeland": "#8a5a3c",
}
WP = "https://en.wikipedia.org/wiki/"
F = []


def D(y, m=1, d=1):   # a calendar date as a decimal year, the timeline's own unit (month resolution: (m-1)/12)
    return round(y + (m - 1) / 12 + (d - 1) / 372, 4)


# Exact dates where a change of rule has one (Wikipedia articles listed in each feature's src).
START = {"cape-1795": D(1795, 9, 16), "cape-1803": D(1803, 2, 21), "cape-1806": D(1806, 1, 18), "cape-1910": D(1910, 5, 31),
         "natal-1839": D(1839, 10, 12), "natal-1843": D(1843, 5, 12), "natal-1897": D(1897, 12, 30), "natal-1910": D(1910, 5, 31),
         "ofs-1854": D(1854, 2, 23), "ofs-1902": D(1902, 5, 31), "ofs-1910": D(1910, 5, 31),
         "zar-1877": D(1877, 4, 12), "zar-1881": D(1881, 8, 3), "zar-1888": D(1888, 7, 20), "zar-1902": D(1902, 5, 31), "zar-1910": D(1910, 5, 31),
         "griquawest-1871": D(1871, 10, 27), "cape-1880": D(1880, 10, 15),
         "basotho-1868": D(1868, 3, 12), "basotho-1871": D(1871, 11, 3), "basotho-1884": D(1884, 3, 18), "basotho-1966": D(1966, 10, 4),
         "britbechuana-1885": D(1885, 9, 30), "bechuanaprot-1885": D(1885, 3, 31), "botswana-1966": D(1966, 9, 30), "cape-1895": D(1895, 11, 16),
         "nieuwe-1884": D(1884, 8, 16), "zulu-1879": D(1879, 9, 1), "zulu-1884": D(1884, 8, 16), "zulu-1887": D(1887, 5, 19),
         "swazi-1968": D(1968, 9, 6), "swazi-2018": D(2018, 4, 19), "moz-1975": D(1975, 6, 25), "swa-1990": D(1990, 3, 21),
         "zim-1965": D(1965, 11, 11), "zim-1980": D(1980, 4, 18),
         "swellendam-1795": D(1795, 6, 17), "graaffreinet-1795": D(1795, 2, 6), "transkei-1976": D(1976, 10, 26), "bophutha-1977": D(1977, 12, 6),
         "venda-1979": D(1979, 9, 13), "ciskei-1981": D(1981, 12, 4), "sa-1910": D(1910, 5, 31), "sa-1961": D(1961, 5, 31)}
END = {"griquawest-1871": D(1880, 10, 15), "britbechuana-1885": D(1895, 11, 16), "stellaland-1882": D(1885, 9, 30), "goshen-1882": D(1885, 9, 30),
       "bechuana-1882": D(1885, 3, 31), "nieuwe-1884": D(1888, 7, 20), "tonga-1895": D(1897, 12, 30), "zulu-1887": D(1897, 12, 30),
       "pedi-1820": D(1879, 12, 2), "goshen-1882": D(1883, 10, 1),
       "swellendam-1795": D(1795, 11, 4), "graaffreinet-1795": D(1796, 8, 1), "kleinvry-1886": D(1891, 8, 2),
       "transkei-1976": D(1994, 4, 27), "bophutha-1977": D(1994, 4, 27), "venda-1979": D(1994, 4, 27), "ciskei-1981": D(1994, 4, 27)}
for _pr in ("western-cape", "eastern-cape", "northern-cape", "free-state", "kwazulu-natal", "north-west", "gauteng", "mpumalanga", "limpopo"):
    START["prov-" + _pr] = D(1994, 4, 27)


def add(pid, name, name_af, start, end, geom, kind, sub, sub_af, src, note="", note_af="", group=None, z=0, label=None):
    if geom is None or geom.is_empty: return
    start, end = START.get(pid, start), END.get(pid, end)
    geom = geom.buffer(0).simplify(0.01, preserve_topology=True)
    if geom.geom_type == "Polygon": parts = [geom]
    else: parts = [g for g in geom.geoms if g.geom_type == "Polygon"]
    main = max(parts, key=lambda g: g.area)
    lp = Point(label) if label else polylabel(main, tolerance=0.01)
    rnd = lambda c: [rnd(x) for x in c] if isinstance(c[0], (list, tuple)) else [round(c[0], 4), round(c[1], 4)]
    gj = mapping(geom)
    F.append({"type": "Feature", "properties": {
        "id": pid, "group": group or pid.split("-")[0], "name": name, "name_af": name_af, "start": start, "end": end,
        "kind": kind, "color": C[kind], "ink": "#%02x%02x%02x" % tuple(int(int(C[kind][i:i + 2], 16) * 0.62) for i in (1, 3, 5)), "sub": sub, "sub_af": sub_af, "note": note, "note_af": note_af, "src": src, "z": z,
        "lx": round(lp.x, 4), "ly": round(lp.y, 4), "area": round(geom.area, 3), "approx": True},
        "geometry": {"type": gj["type"], "coordinates": rnd(gj["coordinates"])}})


SRC_CAPE = [WP + "Dutch_Cape_Colony", WP + "Cape_Colony"]
add("cape-1652", "Dutch Cape Colony", "Nederlandse Kaapkolonie", 1652, 1679, CAPE_ALL.intersection(V1), "dutch", "Dutch (VOC) refreshment station from 1652", "Nederlandse (VOC-) verversingspos vanaf 1652", SRC_CAPE, "The fort, gardens and first free-burgher farms on the Cape Peninsula.", "Die fort, tuine en eerste vryburgerplase op die Kaapse Skiereiland.", "cape")
add("cape-1679", "Dutch Cape Colony", "Nederlandse Kaapkolonie", 1679, 1745, CAPE_ALL.intersection(U(V1, V2)), "dutch", "Dutch (VOC) colony 1652–1795", "Nederlandse (VOC-) kolonie 1652–1795", SRC_CAPE, "Settlement spreads to Stellenbosch (1679), Drakenstein and the Land of Waveren (Tulbagh).", "Vestiging versprei na Stellenbosch (1679), Drakenstein en die Land van Waveren (Tulbagh).", "cape")
add("cape-1745", "Dutch Cape Colony", "Nederlandse Kaapkolonie", 1745, 1778, CAPE_ALL.intersection(V3), "dutch", "Dutch (VOC) colony 1652–1795", "Nederlandse (VOC-) kolonie 1652–1795", SRC_CAPE, "Swellendam becomes the third district (1745); trekboers move beyond the Company's limits.", "Swellendam word die derde distrik (1745); trekboere trek verby die Kompanjie se grense.", "cape")
add("cape-1778", "Dutch Cape Colony", "Nederlandse Kaapkolonie", 1778, 1795, CAPE_ALL.intersection(V4), "dutch", "Dutch (VOC) colony 1652–1795 · eastern border at the Fish River", "Nederlandse (VOC-) kolonie 1652–1795 · oosgrens by die Visrivier", SRC_CAPE, "Governor van Plettenberg fixes the frontier at the Great Fish River (1778–1780); Graaff-Reinet is founded in 1786.", "Goewerneur Van Plettenberg stel die grens by die Groot-Visrivier vas (1778–1780); Graaff-Reinet word in 1786 gestig.", "cape")
add("cape-1795", "Cape Colony", "Kaapkolonie", 1795, 1803, CAPE_ALL.intersection(V4), "british", "First British occupation · Treaty of Amiens 1802, handed back February 1803", "Eerste Britse besetting · Vrede van Amiens 1802, in Februarie 1803 teruggegee", SRC_CAPE, "", "", "cape")
add("cape-1803", "Dutch Cape Colony (Batavian)", "Nederlandse Kaapkolonie (Bataafs)", 1803, 1806, CAPE_ALL.intersection(V4), "dutch", "Batavian Republic 1803–1806", "Bataafse Republiek 1803–1806", SRC_CAPE, "Returned to the Dutch under the Treaty of Amiens.", "Ingevolge die Vrede van Amiens aan die Nederlanders teruggegee.", "cape")
add("cape-1806", "Cape Colony", "Kaapkolonie", 1806, 1824, CAPE_ALL.intersection(V4), "british", "British rule from 1806 · Dutch (VOC) 1652–1795", "Britse bewind vanaf 1806 · Nederlands (VOC) 1652–1795", SRC_CAPE, "Taken again by Britain after Blaauwberg (1806); ceded by the Netherlands in 1814.", "Ná Blaauwberg (1806) weer deur Brittanje ingeneem; in 1814 deur Nederland afgestaan.", "cape")
add("cape-1824", "Cape Colony", "Kaapkolonie", 1824, 1847, CAPE_ALL.intersection(V5), "british", "British rule from 1806 · Dutch (VOC) 1652–1795", "Britse bewind vanaf 1806 · Nederlands (VOC) 1652–1795", SRC_CAPE, "The northern frontier is pushed towards the Orange River.", "Die noordgrens word na die Oranjerivier toe geskuif.", "cape")
add("cape-1847", "Cape Colony", "Kaapkolonie", 1847, 1866, CAPE_S_ORANGE.difference(EAST_OF_KEISKAMMA), "british", "British colony · northern border at the Orange (1847)", "Britse kolonie · noordgrens by die Oranje (1847)", SRC_CAPE, "", "", "cape")
add("cape-1866", "Cape Colony", "Kaapkolonie", 1866, 1879, CAPE_S_ORANGE.difference(EAST_OF_KEI), "british", "British colony · British Kaffraria joined 1866", "Britse kolonie · Brits-Kaffrarië in 1866 ingelyf", SRC_CAPE, "", "", "cape")
add("cape-1879", "Cape Colony", "Kaapkolonie", 1879, 1880, U(CAPE_S_ORANGE.difference(EAST_OF_KEI), GE), "british", "British colony · Griqualand East joined 1879", "Britse kolonie · Griekwaland-Oos in 1879 ingelyf", SRC_CAPE, "", "", "cape")
add("cape-1880", "Cape Colony", "Kaapkolonie", 1880, 1885, U(CAPE_S_ORANGE.difference(EAST_OF_KEI), GE, GW), "british", "British colony · Griqualand West joined 1880", "Britse kolonie · Griekwaland-Wes in 1880 ingelyf", SRC_CAPE, "", "", "cape")
add("cape-1885", "Cape Colony", "Kaapkolonie", 1885, 1890, U(CAPE_S_ORANGE.difference(EAST_OF_KEI), GE, GW, TRANSKEI_W), "british", "British colony · Transkei territories joined 1879–1885", "Britse kolonie · Transkei-gebiede 1879–1885 ingelyf", SRC_CAPE, "", "", "cape")
add("cape-1890", "Cape Colony", "Kaapkolonie", 1890, 1894, U(CAPE_S_ORANGE.difference(EAST_OF_KEI), GE, GW, TRANSKEI_W, GORDONIA), "british", "British colony · Gordonia joined 1889–1891", "Britse kolonie · Gordonia 1889–1891 ingelyf", SRC_CAPE, "", "", "cape")
add("cape-1894", "Cape Colony", "Kaapkolonie", 1894, 1895, U(CAPE_S_ORANGE, GE, GW, GORDONIA, PONDO), "british", "British colony · Pondoland annexed 1894", "Britse kolonie · Pondoland in 1894 geannekseer", SRC_CAPE, "", "", "cape")
add("cape-1895", "Cape Colony", "Kaapkolonie", 1895, 1910, U(CAPE_ALL, BB, GW, GE), "british", "British colony 1806–1910 · British Bechuanaland joined 1895", "Britse kolonie 1806–1910 · Brits-Betsjoeanaland in 1895 ingelyf", SRC_CAPE, "", "", "cape")
add("cape-1910", "Cape Province", "Kaapprovinsie", 1910, 1994, U(CAPE_ALL, BB, GW, GE), "union", "Province of the Union, then the Republic, 1910–1994", "Provinsie van die Unie, daarna die Republiek, 1910–1994", [WP + "Cape_Province"], "", "", "cape")

add("xhosa-1700", "Xhosa kingdoms", "Xhosa-koninkryke", 1700, 1847, XHOSA_PRE1847, "african", "Rharhabe and Gcaleka chiefdoms · frontier wars 1779–1879", "Rharhabe- en Gcaleka-hoofskappe · grensoorloë 1779–1879", [WP + "Xhosa_Wars"], "The Zuurveld west of the Fish was contested until 1812; Queen Adelaide Province was annexed and given up in 1835–1836.", "Die Zuurveld wes van die Vis was tot 1812 betwis; Queen Adelaide-provinsie is in 1835–1836 geannekseer en prysgegee.", "xhosa")
add("kaffraria-1847", "British Kaffraria", "Brits-Kaffrarië", 1847, 1866, KAFFRARIA, "british", "British crown colony 1847–1866 · joined the Cape 1866", "Britse kroonkolonie 1847–1866 · in 1866 by die Kaap ingelyf", [WP + "British_Kaffraria"], "Between the Keiskamma and the Great Kei rivers.", "Tussen die Keiskamma- en die Groot-Keirivier.", "kaffraria")
add("transkei-1847", "Transkei chiefdoms", "Transkei-hoofskappe", 1847, 1885, TRANSKEI_W.difference(GE), "african", "Gcaleka, Thembu, Mfengu, Bomvana and Mpondomise · annexed to the Cape 1879–1885", "Gcaleka, Thembu, Mfengu, Bomvana en Mpondomise · 1879–1885 by die Kaap ingelyf", [WP + "Transkei"], "", "", "transkei")
add("pondo-1800", "Mpondo kingdom", "Mpondo-koninkryk", 1800, 1894, PONDO, "african", "Independent until annexed to the Cape in 1894", "Onafhanklik tot 1894 by die Kaap geannekseer", [WP + "Pondoland"], "", "", "pondo")

add("griquawest-1800", "Waterboer's Land", "Waterboer se Land", 1813, 1871, GW, "griqua", "Griqua captaincy at Griquatown · later Griqualand West · British from 1871", "Griekwa-kapteinskap by Griekwastad · later Griekwaland-Wes · Brits vanaf 1871", [WP + "Griqualand_West", WP + "Griquatown"], "The Griqua centred on Klaarwater (Griquatown), renamed in 1813.", "Die Griekwas het om Klaarwater (Griekwastad), in 1813 herdoop, gesentreer.", "griquawest")
add("griquawest-1871", "Griqualand West", "Griekwaland-Wes", 1871, 1880, GW, "british", "British territory from 27 Oct 1871 (diamond fields from 1870) · crown colony 1873 · Cape 1880", "Brits gebied vanaf 27 Okt 1871 · kroonkolonie 1873 · Kaap 1880", [WP + "Griqualand_West"], "Proclaimed British after the diamond discoveries; capital Kimberley.", "Ná die diamantvondse tot Brits gebied verklaar; hoofstad Kimberley.", "griquawest")
add("griquaeast-1862", "Griqualand East", "Griekwaland-Oos", 1861, 1874, GE, "griqua", "Griqua polity (Adam Kok III) 1860s–1874 · annexed 1874–1879", "Griekwastaat (Adam Kok III) 1860's–1874 · 1874–1879 geannekseer", [WP + "Griqualand_East"], "Settled by Adam Kok III's people after their trek over the Drakensberg; capital Kokstad.", "Deur Adam Kok III se mense gevestig ná hul trek oor die Drakensberg; hoofstad Kokstad.", "griquaeast")
add("griquaeast-1874", "Griqualand East", "Griekwaland-Oos", 1874, 1879, GE, "british", "British-ruled from 1874 · joined the Cape 1879", "Brits-beheer vanaf 1874 · in 1879 by die Kaap ingelyf", [WP + "Griqualand_East"], "", "", "griquaeast")

add("bechuana-1800", "Tswana territories", "Tswana-gebiede", 1800, 1882, U(BB, BW), "african", "Rolong, Tlhaping, Ngwaketse, Kwena, Ngwato and other chiefdoms", "Rolong-, Tlhaping-, Ngwaketse-, Kwena-, Ngwato- en ander hoofskappe", [WP + "Bechuanaland_Protectorate", WP + "British_Bechuanaland"], "", "", "bechuana")
add("bechuana-1882", "Tswana territories", "Tswana-gebiede", 1882, 1885, U(BB, BW).difference(STELLALAND).difference(GOSHEN), "african", "Tswana chiefdoms · Boer republics of Stellaland and Goshen 1882–1885", "Tswana-hoofskappe · Boererepublieke Stellaland en Goosen 1882–1885", [WP + "British_Bechuanaland"], "", "", "bechuana")
add("stellaland-1882", "Stellaland", "Stellaland", 1882, 1885, STELLALAND, "boer", "Boer republic 1882–1885 · capital Vryburg", "Boererepubliek 1882–1885 · hoofstad Vryburg", [WP + "Stellaland"], "", "", "stellaland", z=2)
add("goshen-1882", "Goshen", "Goosen", 1882, 1883, GOSHEN, "boer", "Boer republic at Rooigrond · joined Stellaland 1883", "Boererepubliek 1882–1885 · Rooigrond", [WP + "Land_Goshen"], "", "", "goshen", z=2)
add("britbechuana-1885", "British Bechuanaland", "Brits-Betsjoeanaland", 1885, 1895, BB, "british", "British crown colony 30 Sep 1885 – 16 Nov 1895 · then Cape", "Britse kroonkolonie 30 Sep 1885 – 16 Nov 1895 · daarna Kaap", [WP + "British_Bechuanaland"], "South of the Molopo; Vryburg and Mafeking.", "Suid van die Molopo; Vryburg en Mafeking.", "britbechuana")
add("bechuanaprot-1885", "Bechuanaland Protectorate", "Betsjoeanaland-protektoraat", 1885, 1966, BW, "british", "British protectorate 31 Mar 1885 – 1966", "Britse protektoraat 31 Mrt 1885 – 1966", [WP + "Bechuanaland_Protectorate"], "", "", "bechuanaprot")
add("botswana-1966", "Botswana", "Botswana", 1966, 2100, BW, "modern", "Independent from 30 September 1966", "Onafhanklik vanaf 30 September 1966", [WP + "Botswana"], "", "", "botswana")

add("transorangia-1836", "Transorangia", "Transoranje", 1836, 1848, FS.difference(PHILIPPOLIS).difference(THABANCHU), "boer", "Trekboer, Voortrekker, Griqua, Basotho and Rolong lands · Sovereignty 1848", "Trekboer-, Voortrekker-, Griekwa-, Basotho- en Rolong-gebiede · Soewereiniteit 1848", [WP + "Orange_River_Sovereignty"], "No single government: Winburg (1837) and other Voortrekker communities beside African and Griqua polities.", "Geen enkele regering nie: Winburg (1837) en ander Voortrekker-gemeenskappe langs Afrika- en Griekwastate.", "ofs")
add("philippolis-1826", "Adam Kok's Land", "Adam Kok se Land", 1825, 1861, PHILIPPOLIS, "griqua", "Griqua captaincy of Adam Kok II and III 1826–1861 · trek to Griqualand East", "Griekwa-kapteinskap van Adam Kok II en III 1826–1861 · trek na Griekwaland-Oos", [WP + "Philippolis", WP + "Adam_Kok_III"], "", "", "philippolis", z=2)
add("thabanchu-1833", "Barolong of Thaba Nchu", "Barolong van Thaba Nchu", 1833, 1884, THABANCHU, "african", "Seleka-Rolong under Moroka from 1833 · annexed by the Free State 1884", "Seleka-Rolong onder Moroka vanaf 1833 · 1884 deur die Vrystaat geannekseer", [WP + "Thaba_Nchu"], "", "", "thabanchu", z=2)
add("ofs-1848", "Orange River Sovereignty", "Oranjeriviersoewereiniteit", 1848, 1854, FS, "british", "British 1848–1854 · Bloemfontein Convention 1854", "Brits 1848–1854 · Bloemfontein-konvensie 1854", [WP + "Orange_River_Sovereignty"], "Boundaries with the Basotho were disputed; the outline is today's Free State.", "Grense met die Basotho was betwis; die buitelyn is die huidige Vrystaat.", "ofs")
add("ofs-1854", "Orange Free State", "Oranje-Vrystaat", 1854, 1902, FS, "boer", "Boer republic 1854–1902 · annexed by Britain (1900, confirmed 1902)", "Boererepubliek 1854–1902 · deur Brittanje geannekseer (1900, bevestig 1902)", [WP + "Orange_Free_State"], "The eastern border moved west of the Caledon after the Basotho wars (1858–1868); the outline is today's Free State.", "Die oosgrens het ná die Basotho-oorloë (1858–1868) wes van die Caledon geskuif; die buitelyn is die huidige Vrystaat.", "ofs")
add("ofs-1902", "Orange River Colony", "Oranjerivierkolonie", 1902, 1910, FS, "british", "British colony 1902–1910", "Britse kolonie 1902–1910", [WP + "Orange_River_Colony"], "", "", "ofs")
add("ofs-1910", "Orange Free State", "Oranje-Vrystaat", 1910, 1994, FS, "union", "Province 1910–1994", "Provinsie 1910–1994", [WP + "Orange_Free_State_Province"], "", "", "ofs")

SRC_ZAR = [WP + "South_African_Republic"]
add("transvaal-1838", "Transvaal Boer settlements", "Transvaalse Boere-nedersettings", 1838, 1852, ZAR_CORE, "boer", "Potchefstroom 1838 · Ohrigstad 1845 · Lydenburg, Zoutpansberg · recognised 1852", "Potchefstroom 1838 · Ohrigstad 1845 · Lydenburg, Zoutpansberg · erken 1852", SRC_ZAR + [WP + "Potchefstroom"], "Separate Voortrekker communities north of the Vaal; their claims overlapped African kingdoms.", "Afsonderlike Voortrekker-gemeenskappe noord van die Vaal; hul aansprake het met Afrika-koninkryke oorvleuel.", "zar")
add("ndebele-1832", "Ndebele kingdom (Mzilikazi)", "Ndebele-koninkryk (Mzilikazi)", 1832, 1838, NDEBELE, "african", "Mzilikazi's kingdom on the Marico c. 1832–1837 · moved north 1838", "Mzilikazi se koninkryk aan die Marico c. 1832–1837 · 1838 noordwaarts", [WP + "Mzilikazi", WP + "Northern_Ndebele_people"], "Centred on Mosega and eGabeni until defeated by Voortrekkers and Griqua in 1837.", "Gesentreer op Mosega en eGabeni tot die nederlaag teen Voortrekkers en Griekwas in 1837.", "ndebele", z=3)
add("zar-1852", "South African Republic", "Zuid-Afrikaansche Republiek", 1852, 1860, ZAR_CORE, "boer", "Transvaal Boer republic · Sand River Convention 1852 · capital Potchefstroom until 1860", "Transvaalse Boererepubliek · Sandrivier-konvensie 1852 · hoofstad Potchefstroom tot 1860", SRC_ZAR, "Claimed territory; Pedi, Venda and other kingdoms inside it stayed independent for decades.", "Opgeëiste gebied; Pedi-, Venda- en ander koninkryke daarbinne het dekades lank onafhanklik gebly.", "zar")
add("zar-1860", "South African Republic", "Zuid-Afrikaansche Republiek", 1860, 1877, U(ZAR_CORE, UTRECHT), "boer", "Boer republic 1852–1902 · Utrecht joined 1860", "Boererepubliek 1852–1902 · Utrecht in 1860 ingelyf", SRC_ZAR, "", "", "zar")
add("zar-1877", "Transvaal (British)", "Transvaal (Brits)", 1877, 1881, U(ZAR_CORE, UTRECHT), "british", "British annexation 1877–1881 · First Boer War 1880–1881", "Britse annexasie 1877–1881 · Eerste Vryheidsoorlog 1880–1881", SRC_ZAR + [WP + "First_Boer_War"], "", "", "zar")
add("zar-1881", "South African Republic", "Zuid-Afrikaansche Republiek", 1881, 1888, U(ZAR_CORE, UTRECHT), "boer", "Boer republic restored 1881 · Pretoria Convention", "Boererepubliek herstel 1881 · Pretoria-konvensie", SRC_ZAR + [WP + "Pretoria_Convention"], "", "", "zar")
add("zar-1888", "South African Republic", "Zuid-Afrikaansche Republiek", 1888, 1902, U(ZAR_CORE, UTRECHT, VRYHEID), "boer", "Boer republic 1852–1902 · Nieuwe Republiek joined 1888 · annexed 1900/1902", "Boererepubliek 1852–1902 · Nieuwe Republiek in 1888 ingelyf · geannekseer 1900/1902", SRC_ZAR, "", "", "zar")
add("zar-1902", "Transvaal Colony", "Transvaalkolonie", 1902, 1910, ZAR_CORE, "british", "British colony 1902–1910 · Utrecht and Vryheid to Natal 1903", "Britse kolonie 1902–1910 · Utrecht en Vryheid in 1903 na Natal", [WP + "Transvaal_Colony"], "", "", "zar")
add("zar-1910", "Transvaal", "Transvaal", 1910, 1994, ZAR_CORE, "union", "Province 1910–1994", "Provinsie 1910–1994", [WP + "Transvaal_Province"], "", "", "zar")
add("pedi-1820", "Pedi kingdom", "Pedi-koninkryk", 1820, 1879, PEDI, "african", "Maroteng Pedi under Sekwati and Sekhukhune · conquered 1879", "Maroteng-Pedi onder Sekwati en Sekhukhune · 1879 verower", [WP + "Sekhukhune_I", WP + "Pedi_people"], "", "", "pedi", z=3)
add("venda-1800", "Venda", "Venda", 1800, 1898, VENDA, "african", "Venda chiefdoms of the Soutpansberg · conquered by the ZAR 1898", "Venda-hoofskappe van die Soutpansberg · 1898 deur die ZAR verower", [WP + "Venda"], "", "", "venda", z=3)

SRC_NATAL = [WP + "Colony_of_Natal", WP + "Natalia_Republic"]
add("natal-1839", "Natalia", "Natalia", 1839, D(1843, 5, 12), NATAL_1843, "boer", "Boer republic, 12 October 1839 – 12 May 1843 · capital Pietermaritzburg", "Boererepubliek, 12 Oktober 1839 – 12 Mei 1843 · hoofstad Pietermaritzburg", SRC_NATAL, "Between the Tugela and Mzimkhulu rivers.", "Tussen die Tugela- en Mzimkhulurivier.", "natal")
add("natal-1843", "Natal", "Natal", 1843, 1897, NATAL_1843, "british", "British colony from 12 May 1843 (some sources: 4 May) · Boer republic 1839–1843", "Britse kolonie vanaf 12 Mei 1843 (sommige bronne: 4 Mei) · Boererepubliek 1839–1843", SRC_NATAL, "Its border with the Zulu kingdom ran along the Tugela and Buffalo rivers.", "Sy grens met die Zoeloekoninkryk het langs die Tugela- en Buffelsrivier geloop.", "natal")
add("natal-1897", "Natal", "Natal", 1897, 1903, U(NATAL_1843, ZULU_KINGDOM.difference(VRYHEID), TONGALAND), "british", "British colony 1843–1910 · Zululand joined 1897", "Britse kolonie 1843–1910 · Zoeloeland in 1897 ingelyf", SRC_NATAL, "", "", "natal")
add("natal-1903", "Natal", "Natal", 1903, 1910, KZN.difference(GE), "british", "British colony 1843–1910 · Vryheid and Utrecht joined 1903", "Britse kolonie 1843–1910 · Vryheid en Utrecht in 1903 ingelyf", SRC_NATAL, "", "", "natal")
add("natal-1910", "Natal", "Natal", 1910, 1994, KZN.difference(GE), "union", "Province 1910–1994", "Provinsie 1910–1994", [WP + "Natal_Province"], "", "", "natal")

add("zulu-1816", "Zulu Kingdom", "Zoeloekoninkryk", 1818, 1854, ZULU_ALL.difference(TONGALAND), "african", "Kingdom c. 1816–1879 · divided 1879 · annexed by Britain 1887", "Koninkryk c. 1816–1879 · 1879 verdeel · 1887 deur Brittanje geannekseer", [WP + "Zulu_Kingdom"], "Under Shaka, Dingane and Mpande; the land south of the Tugela was claimed by the Voortrekkers from 1838 and became Natal.", "Onder Shaka, Dingane en Mpande; die land suid van die Tugela is vanaf 1838 deur die Voortrekkers opgeëis en het Natal geword.", "zulu")
add("utrecht-1854", "Republic of Utrecht", "Republiek Utrecht", 1854, 1858, UTRECHT, "boer", "Boer republic · joined the Lydenburg Republic 1858 · ZAR 1860", "Boererepubliek 1854–1858 · by Lydenburg 1858 · ZAR 1860", [WP + "Utrecht,_KwaZulu-Natal"], "Land between the Buffalo and Blood rivers ceded by King Mpande.", "Grond tussen die Buffels- en Bloedrivier deur koning Mpande afgestaan.", "utrecht", z=2)
add("zulu-1854", "Zulu Kingdom", "Zoeloekoninkryk", 1854, 1879, ZULU_KINGDOM, "african", "Kingdom c. 1816–1879 · divided 1879 · annexed by Britain 1887", "Koninkryk c. 1816–1879 · 1879 verdeel · 1887 deur Brittanje geannekseer", [WP + "Zulu_Kingdom"], "Under Shaka, Dingane, Mpande and Cetshwayo; west of the Buffalo lay Natal and the disputed Utrecht district.", "Onder Shaka, Dingane, Mpande en Cetshwayo; wes van die Buffels het Natal en die betwiste Utrecht-distrik gelê.", "zulu")
add("zulu-1879", "Zululand", "Zoeloeland", 1879, 1884, ZULU_KINGDOM, "african", "Divided into 13 chiefdoms after the Anglo-Zulu War · civil war", "Ná die Anglo-Zoeloe-oorlog in 13 hoofskappe verdeel · burgeroorlog", [WP + "Zulu_Kingdom"], "", "", "zulu")
add("zulu-1884", "Zululand", "Zoeloeland", 1884, 1887, ZULU_KINGDOM.difference(VRYHEID), "african", "Divided and contested · Nieuwe Republiek carved out 1884", "Verdeel en betwis · Nieuwe Republiek in 1884 uitgekerf", [WP + "Zulu_Kingdom"], "", "", "zulu")
add("zulu-1887", "Zululand", "Zoeloeland", 1887, 1897, ZULU_KINGDOM.difference(VRYHEID), "british", "British colony 1887–1897 · joined Natal 1897", "Britse kolonie 1887–1897 · in 1897 by Natal ingelyf", [WP + "Colony_of_Zululand"], "", "", "zulu")
add("nieuwe-1884", "Nieuwe Republiek", "Nieuwe Republiek", 1884, 1888, VRYHEID, "boer", "Boer republic 1884–1888 · capital Vryheid · joined the Transvaal 1888", "Boererepubliek 1884–1888 · hoofstad Vryheid · in 1888 by die Transvaal ingelyf", [WP + "Nieuwe_Republiek"], "", "", "nieuwe", z=2)
add("tonga-1800", "Tongaland", "Tongaland", 1800, 1895, TONGALAND, "african", "Thonga kingdom (Maputaland) · British 1895 · joined Zululand 1897", "Thonga-koninkryk (Maputaland) · Brits 1895 · in 1897 by Zoeloeland ingelyf", [WP + "Maputaland"], "", "", "tonga")
add("tonga-1895", "Tongaland", "Tongaland", 1895, 1897, TONGALAND, "british", "British 1895–1897 · joined Zululand 1897", "Brits 1895–1897 · in 1897 by Zoeloeland ingelyf", [WP + "Maputaland"], "", "", "tonga")

add("basotho-1824", "Basotho Kingdom", "Basotho-koninkryk", 1824, 1868, LS, "african", "Kingdom of Moshoeshoe from 1824 · British protectorate 1868", "Koninkryk van Moshoeshoe vanaf 1824 · Britse protektoraat 1868", [WP + "Basutoland"], "Before the Basotho wars the kingdom reached west of the Caledon; the outline is today's Lesotho.", "Voor die Basotho-oorloë het die koninkryk wes van die Caledon gestrek; die buitelyn is die huidige Lesotho.", "basotho")
add("basotho-1868", "Basutoland", "Basoetoland", 1868, 1871, LS, "british", "British protectorate 12 Mar 1868 · Cape 1871", "Britse protektoraat 12 Mrt 1868 · Kaap 1871", [WP + "Basutoland"], "", "", "basotho")
add("basotho-1871", "Basutoland", "Basoetoland", 1871, 1884, LS, "british", "Ruled by the Cape Colony 1871–1884", "Deur die Kaapkolonie bestuur 1871–1884", [WP + "Basutoland"], "", "", "basotho")
add("basotho-1884", "Basutoland", "Basoetoland", 1884, 1966, LS, "british", "British crown colony 1884–1966", "Britse kroonkolonie 1884–1966", [WP + "Basutoland"], "", "", "basotho")
add("basotho-1966", "Lesotho", "Lesotho", 1966, 2100, LS, "modern", "Independent kingdom from 4 October 1966", "Onafhanklike koninkryk vanaf 4 Oktober 1966", [WP + "Lesotho"], "", "", "basotho")

add("swazi-1745", "Swazi Kingdom", "Swazi-koninkryk", 1745, 1894, SZ, "african", "Kingdom c. 1745–1894 · ZAR protectorate 1894 · British 1903", "Koninkryk c. 1745–1894 · ZAR-protektoraat 1894 · Brits 1903", [WP + "History_of_Eswatini"], "", "", "swazi")
add("swazi-1894", "Swaziland", "Swaziland", 1894, 1903, SZ, "boer", "Protectorate of the South African Republic 1894–1902", "Protektoraat van die Zuid-Afrikaansche Republiek 1894–1902", [WP + "History_of_Eswatini"], "", "", "swazi")
add("swazi-1903", "Swaziland", "Swaziland", 1903, 1968, SZ, "british", "British administration 1903–1968", "Britse administrasie 1903–1968", [WP + "History_of_Eswatini"], "", "", "swazi")
add("swazi-1968", "Swaziland", "Swaziland", 1968, 2018, SZ, "modern", "Independent kingdom from 6 September 1968", "Onafhanklike koninkryk vanaf 6 September 1968", [WP + "Eswatini"], "", "", "swazi")
add("swazi-2018", "Eswatini", "Eswatini", 2018, 2100, SZ, "modern", "Renamed Eswatini in 2018", "In 2018 tot Eswatini herdoop", [WP + "Eswatini"], "", "", "swazi")

add("zim-1838", "Ndebele kingdom (Mthwakazi)", "Ndebele-koninkryk (Mthwakazi)", 1838, 1890, ZW, "african", "Kingdom of Mzilikazi and Lobengula 1838–1893", "Koninkryk van Mzilikazi en Lobengula 1838–1893", [WP + "Northern_Ndebele_people"], "Mashonaland in the north and east lay outside direct Ndebele rule.", "Mashonaland in die noorde en ooste het buite direkte Ndebele-bewind gelê.", "zim")
add("zim-1890", "Rhodesia (Company rule)", "Rhodesië (Maatskappybewind)", 1890, 1923, ZW, "british", "British South Africa Company 1890–1923", "Britse Suid-Afrika-maatskappy 1890–1923", [WP + "Company_rule_in_Rhodesia"], "", "", "zim")
add("zim-1923", "Southern Rhodesia", "Suid-Rhodesië", 1923, 1965, ZW, "british", "British self-governing colony 1923–1965", "Britse selfregerende kolonie 1923–1965", [WP + "Southern_Rhodesia"], "", "", "zim")
add("zim-1965", "Rhodesia", "Rhodesië", 1965, 1979, ZW, "union", "Unilateral independence 11 Nov 1965 (unrecognised)", "Eensydige onafhanklikheid 11 Nov 1965 (nie erken nie)", [WP + "Rhodesia"], "", "", "zim")
add("zim-1979", "Zimbabwe Rhodesia", "Zimbabwe-Rhodesië", 1979, 1980, ZW, "union", "June 1979 – 1980", "Junie 1979 – 1980", [WP + "Zimbabwe_Rhodesia"], "", "", "zim")
add("zim-1980", "Zimbabwe", "Zimbabwe", 1980, 2100, ZW, "modern", "Independent from 18 April 1980", "Onafhanklik vanaf 18 April 1980", [WP + "Zimbabwe"], "", "", "zim")
WPS = WP
add("mapungubwe-1050", "Kingdom of Mapungubwe", "Koninkryk van Mapungubwe", 1050, 1270, MAPUNGUBWE, "african", "First kingdom in southern Africa · K2, then Mapungubwe Hill · gold and Indian Ocean trade", "Eerste koninkryk in suidelike Afrika · K2, daarna Mapungubwe-heuwel · goud en handel met die Indiese Oseaan", [WP + "Kingdom_of_Mapungubwe"], "Dates follow the list of historical states; the hilltop capital flourished c. 1220–1290.", "Datums volgens die lys van historiese state; die hoofstad op die heuwel het c. 1220–1290 gefloreer.", "mapungubwe", z=1, label=(29.35, -22.25))
add("mutapa-1430", "Kingdom of Mutapa", "Koninkryk van Mutapa", 1430, 1760, MUTAPA, "african", "Shona kingdom of the Zambezi plateau · trade with the Portuguese", "Shona-koninkryk van die Zambezi-plato · handel met die Portugese", [WP + "Kingdom_of_Mutapa"], "", "", "mutapa", z=1, label=(31.3, -18.4))
add("mthethwa-1780", "Mthethwa Paramountcy", "Mthethwa-oppergesag", 1780, 1818, MTHETHWA, "african", "Under Dingiswayo · Shaka rose in its army", "Onder Dingiswayo · Shaka het in sy leër opgang gemaak", [WP + "Mthethwa_Paramountcy"], "Dingiswayo was killed in 1817 or 1818.", "Dingiswayo is in 1817 of 1818 dood.", "mthethwa", z=1)
add("ndwandwe-1780", "Ndwandwe", "Ndwandwe", 1780, 1819, NDWANDWE, "african", "Under Zwide · defeated by the Zulu at the Mhlathuze c. 1819", "Onder Zwide · c. 1819 by die Mhlathuze deur die Zoeloes verslaan", [WP + "Ndwandwe"], "The list of historical states ends it in 1817; the decisive defeat came at the Mhlathuze in 1819 or 1820.", "Die lys van historiese state laat dit in 1817 eindig; die beslissende nederlaag was by die Mhlathuze in 1819 of 1820.", "ndwandwe", z=1)
add("swellendam-1795", "Republic of Swellendam", "Republiek Swellendam", 1795, 1795.9, SWELLENDAM, "boer", "Burgher republic, June–November 1795, during the British occupation", "Burgerrepubliek, Junie–November 1795, tydens die Britse besetting", [WP + "Republic_of_Swellendam"], "", "", "swellendam", z=2)
add("graaffreinet-1795", "Republic of Graaff-Reinet", "Republiek Graaff-Reinet", 1795, 1796.6, GRAAFFREINET, "boer", "Burgher republic, February 1795 – 1796", "Burgerrepubliek, Februarie 1795 – 1796", [WP + "Republic_of_Graaff-Reinet"], "", "", "graaffreinet", z=2)
add("winburg-1836", "Winburg", "Winburg", 1836, 1844, WINBURG, "boer", "Voortrekker republic · Volksraad 1837 · united with Potchefstroom", "Voortrekker-republiek · Volksraad 1837 · met Potchefstroom verenig", [WP + "Winburg"], "", "", "winburg", z=2)
add("potchefstroom-1837", "Republic of Potchefstroom", "Republiek Potchefstroom", 1837, 1848, POTCHEF, "boer", "Voortrekker republic on the Mooi River · later part of the ZAR", "Voortrekker-republiek aan die Mooirivier · later deel van die ZAR", [WP + "Republic_of_Potchefstroom"], "", "", "potchefstroom", z=2)
add("lydenburg-1856", "Lydenburg Republic", "Republiek Lydenburg", 1856, 1860, LYDENBURG, "boer", "Boer republic · Utrecht joined 1858 · united with the ZAR 1860", "Boererepubliek · Utrecht 1858 ingelyf · 1860 met die ZAR verenig", [WP + "Lydenburg_Republic"], "", "", "lydenburg", z=2)
add("utrecht-1858", "Utrecht (Lydenburg Republic)", "Utrecht (Republiek Lydenburg)", 1858, 1860, UTRECHT, "boer", "Part of the Lydenburg Republic 1858–1860", "Deel van die Republiek Lydenburg 1858–1860", [WP + "Republic_of_Utrecht"], "", "", "utrecht", z=2)
add("diggers-1870", "Diggers' Republic", "Delwersrepubliek", 1870, 1871, DIGGERS, "boer", "Klipdrift diamond diggers under Stafford Parker", "Klipdrif-diamantdelwers onder Stafford Parker", [WP + "Stafford_Parker"], "", "", "diggers", z=3)
add("kleinvry-1886", "Klein Vrystaat", "Klein Vrystaat", 1886, 1891, KLEINVRY, "boer", "Miniature Boer republic north-east of Piet Retief · annexed by the ZAR 1891", "Klein Boererepubliek noordoos van Piet Retief · in 1891 deur die ZAR geannekseer", [WP + "Klein_Vrystaat"], "Position approximate; on land bought from the Swazi king Mbandzeni.", "Ligging by benadering; op grond wat van die Swazi-koning Mbandzeni gekoop is.", "kleinvry", z=3)
add("transkei-1976", "Transkei", "Transkei", 1976, 1994, TRANSKEI_HL, "homeland", "Apartheid 'independent' homeland, recognised only by South Africa", "Apartheid se 'onafhanklike' tuisland, slegs deur Suid-Afrika erken", [WP + "Transkei"], "Outline approximate.", "Buitelyn by benadering.", "transkei-hl", z=2)
add("bophutha-1977", "Bophuthatswana", "Bophuthatswana", 1977, 1994, BOPHUTHA, "homeland", "Apartheid 'independent' homeland in seven separate pieces", "Apartheid se 'onafhanklike' tuisland in sewe afsonderlike stukke", [WP + "Bophuthatswana"], "Outline approximate; the main pieces only.", "Buitelyn by benadering; slegs die vernaamste stukke.", "bophutha", z=2, label=(25.6, -25.7))
add("venda-1979", "Venda", "Venda", 1979, 1994, VENDA_HL, "homeland", "Apartheid 'independent' homeland", "Apartheid se 'onafhanklike' tuisland", [WP + "Venda_(Bantustan)"], "Outline approximate.", "Buitelyn by benadering.", "venda-hl", z=2)
add("ciskei-1981", "Ciskei", "Ciskei", 1981, 1994, CISKEI, "homeland", "Apartheid 'independent' homeland", "Apartheid se 'onafhanklike' tuisland", [WP + "Ciskei"], "Outline approximate.", "Buitelyn by benadering.", "ciskei", z=2)
add("moz-1505", "Portuguese South East Africa", "Portugees-Suidoos-Afrika", 1505, 1975, MZ, "portuguese", "Portuguese forts and trading posts from c. 1505 · colony until 1975", "Portugese forte en handelsposte vanaf c. 1505 · kolonie tot 1975", [WP + "Portuguese_Mozambique"], "Portuguese control inland was limited until the 1890s.", "Portugese beheer in die binneland was tot die 1890's beperk.", "moz")
add("moz-1975", "Mozambique", "Mosambiek", 1975, 2100, MZ, "modern", "Independent from 25 June 1975", "Onafhanklik vanaf 25 Junie 1975", [WP + "Mozambique"], "", "", "moz")
add("swa-1884", "German South West Africa", "Duits-Suidwes-Afrika", 1884, 1915, NA, "german", "German protectorate 1884–1915", "Duitse protektoraat 1884–1915", [WP + "German_South_West_Africa"], "", "", "swa")
add("swa-1915", "South West Africa", "Suidwes-Afrika", 1915, 1990, NA, "union", "Under South African rule 1915–1990", "Onder Suid-Afrikaanse bewind 1915–1990", [WP + "South_West_Africa"], "", "", "swa")
add("swa-1990", "Namibia", "Namibië", 1990, 2100, NA, "modern", "Independent from 21 March 1990", "Onafhanklik vanaf 21 Maart 1990", [WP + "Namibia"], "", "", "swa")

add("sa-1910", "Union of South Africa", "Unie van Suid-Afrika", 1910, 1961, SA, "union", "Union from 31 May 1910 · Cape, Natal, Transvaal and Orange Free State", "Unie vanaf 31 Mei 1910 · Kaap, Natal, Transvaal en Oranje-Vrystaat", [WP + "Union_of_South_Africa"], "", "", "sa", z=-1)
add("sa-1961", "Republic of South Africa", "Republiek van Suid-Afrika", 1961, 2100, SA, "union", "Republic from 31 May 1961 · democracy from 27 April 1994", "Republiek vanaf 31 Mei 1961 · demokrasie vanaf 27 April 1994", [WP + "South_Africa"], "", "", "sa", z=-1)
for name, af in [("Western Cape", "Wes-Kaap"), ("Eastern Cape", "Oos-Kaap"), ("Northern Cape", "Noord-Kaap"), ("Free State", "Vrystaat"), ("KwaZulu-Natal", "KwaZulu-Natal"),
                 ("North West", "Noordwes"), ("Gauteng", "Gauteng"), ("Mpumalanga", "Mpumalanga"), ("Limpopo", "Limpopo")]:
    add("prov-" + name.lower().replace(" ", "-"), name, af, 1994, 2100, PROV[name], "modern", "Province of South Africa from 1994", "Provinsie van Suid-Afrika vanaf 1994", [WP + "Provinces_of_South_Africa"], "", "", "prov-" + name.lower().replace(" ", "-"))

LABEL_AT = {"zim": (29.6, -20.7), "moz": (33.25, -23.7), "swa": (17.7, -24.2), "sa": (24.3, -30.25)}
LABEL_AT_ID = {"cape-1895": (20.6, -31.9), "cape-1910": (20.6, -31.9), "cape-1824": (21.6, -32.3)}
for f in F:
    g = f["properties"]["group"]
    if g in LABEL_AT: f["properties"]["lx"], f["properties"]["ly"] = LABEL_AT[g]
    if f["properties"]["id"] in LABEL_AT_ID: f["properties"]["lx"], f["properties"]["ly"] = LABEL_AT_ID[f["properties"]["id"]]
# consecutive stages of one region meet exactly: each ends when the next begins
from collections import defaultdict
_by = defaultdict(list)
for f in F: _by[f["properties"]["group"]].append(f["properties"])
for stages in _by.values():
    stages.sort(key=lambda p: p["start"])
    for a, b in zip(stages, stages[1:]):
        if abs(a["end"] - b["start"]) < 1.01 and a["id"] not in END: a["end"] = b["start"]
for f in F:   # the old Cape, Natal, Free State and Transvaal end when the Union begins, the Union's provinces when the nine provinces begin
    p = f["properties"]
    if p["end"] == 1910: p["end"] = D(1910, 5, 31)
    if p["end"] == 1994: p["end"] = D(1994, 4, 27)
# the dates line under each heading: the life of the state, counted over its consecutive stages of the same name and kind
APPROX = {"mapungubwe-1050", "mthethwa-1780", "ndwandwe-1780", "xhosa-1700", "pondo-1800", "tonga-1800", "venda-1800", "bechuana-1800",
          "swazi-1745", "pedi-1820", "zim-1838", "moz-1505", "basotho-1824", "zulu-1816"}
DATES_OVERRIDE = {**{i: "1852–1902" for i in ("zar-1852", "zar-1860", "zar-1881", "zar-1888")},
                  **{i: "1818–1897" for i in ("zulu-1816", "zulu-1854", "zulu-1879", "zulu-1884", "zulu-1887")}}
_groups = defaultdict(list)
for f in F: _groups[f["properties"]["group"]].append(f["properties"])
for stages in _groups.values():
    stages.sort(key=lambda p: p["start"])
    runs, cur = [], []
    for p in stages:
        if cur and (p["name"], p["kind"]) == (cur[-1]["name"], cur[-1]["kind"]) and abs(p["start"] - cur[-1]["end"]) < 0.02: cur.append(p)
        else:
            if cur: runs.append(cur)
            cur = [p]
    if cur: runs.append(cur)
    for run in runs:
        a, b = run[0]["start"], max(p["end"] for p in run)
        c = "c. " if run[0]["id"] in APPROX else ""
        txt = f"{c}{int(a)}–{'present' if b >= 2100 else int(b)}" if int(a) != int(b) or b >= 2100 else f"{c}{int(a)}"
        for p in run:
            p["dates"] = DATES_OVERRIDE.get(p["id"], txt)
            p["dates_af"] = p["dates"].replace("present", "hede")

# capitals (the marker for each state), by feature id or by group; approximate for the African kingdoms
CAP = {"mapungubwe": (29.2389, -22.1925, "Mapungubwe Hill", "Mapungubwe-heuwel"), "mutapa": (31.65, -16.85, "Near Mount Fura", "Naby Fura-berg"),
       "cape": (18.4278, -33.9258, "Cape Town (the Castle)", "Kaapstad (die Kasteel)"), "mthethwa": (32.05, -28.45, "oYengweni (Dingiswayo)", "oYengweni (Dingiswayo)"),
       "ndwandwe": (31.65, -27.85, "Zwide's capital, near today's Nongoma", "Zwide se hoofstad, naby die huidige Nongoma"),
       "swellendam": (20.44, -34.02, "Swellendam", "Swellendam"), "graaffreinet": (24.53, -32.25, "Graaff-Reinet", "Graaff-Reinet"),
       "griquawest": (23.25, -28.85, "Griquatown (Klaarwater)", "Griekwastad (Klaarwater)"), "griquawest-1871": (24.77, -28.74, "Kimberley", "Kimberley"),
       "zulu": (31.43, -28.31, "Royal homesteads: kwaBulawayo, uMgungundlovu, oNdini", "Koningskrale: kwaBulawayo, uMgungundlovu, oNdini"),
       "philippolis": (25.27, -30.27, "Philippolis", "Philippolis"), "winburg": (27.01, -28.52, "Winburg", "Winburg"),
       "potchefstroom": (27.10, -26.71, "Potchefstroom", "Potchefstroom"), "natal": (30.38, -29.60, "Pietermaritzburg", "Pietermaritzburg"),
       "zar": (28.188, -25.746, "Pretoria", "Pretoria"), "zar-1852": (27.10, -26.71, "Potchefstroom", "Potchefstroom"), "transvaal-1838": None,
       "ofs": (26.21, -29.12, "Bloemfontein", "Bloemfontein"), "transorangia-1836": None, "utrecht": (30.32, -27.66, "Utrecht", "Utrecht"),
       "lydenburg": (30.456, -25.096, "Lydenburg", "Lydenburg"), "griquaeast": (29.42, -30.55, "Kokstad", "Kokstad"),
       "diggers": (24.52, -28.54, "Klipdrift (Barkly West)", "Klipdrif (Barkly-Wes)"), "stellaland": (24.73, -26.96, "Vryburg", "Vryburg"),
       "goshen": (25.75, -25.85, "Rooigrond", "Rooigrond"), "nieuwe": (30.79, -27.77, "Vryheid", "Vryheid"), "kleinvry": (31.0, -26.97, "Vaalkop farm", "Plaas Vaalkop"),
       "sa": (28.2122, -25.7404, "Pretoria (Union Buildings)", "Pretoria (Uniegebou)"), "transkei-hl": (28.78, -31.59, "Umtata", "Umtata"),
       "bophutha": (25.64, -25.85, "Mmabatho", "Mmabatho"), "venda-hl": (30.48, -22.95, "Thohoyandou", "Thohoyandou"), "ciskei": (27.44, -32.85, "Bisho", "Bisho"),
       "basotho": (27.48, -29.31, "Maseru", "Maseru"), "basotho-1824": (27.68, -29.35, "Thaba Bosiu", "Thaba Bosiu"),
       "swazi": (31.2, -26.45, "Lobamba", "Lobamba"), "pedi": (29.95, -24.7, "Tsate", "Tsate"), "venda": (30.40, -22.90, "Dzata", "Dzata"),
       "ndebele": (25.95, -25.55, "Mosega", "Mosega"), "zim-1838": (28.58, -20.15, "Bulawayo", "Bulawayo"), "thabanchu": (26.82, -29.21, "Thaba Nchu", "Thaba Nchu"),
       "kaffraria": (27.40, -32.88, "King William's Town", "King William's Town"), "britbechuana": (24.73, -26.96, "Vryburg", "Vryburg"),
       "moz": (32.57, -25.97, "Lourenço Marques", "Lourenço Marques"), "moz-1975": (32.57, -25.97, "Maputo", "Maputo"),
       "swa": (17.08, -22.57, "Windhoek", "Windhoek"), "zim": (31.05, -17.83, "Salisbury", "Salisbury"), "zim-1980": (31.05, -17.83, "Harare", "Harare"),
       "botswana": (25.91, -24.65, "Gaborone", "Gaborone"),
       # the nine provinces from 1994 (seats of the provincial governments)
       "prov-western-cape": (18.4241, -33.9249, "Cape Town", "Kaapstad"), "prov-eastern-cape": (27.44, -32.8472, "Bhisho", "Bhisho"),
       "prov-northern-cape": (24.7631, -28.7282, "Kimberley", "Kimberley"), "prov-free-state": (26.2041, -29.0852, "Bloemfontein", "Bloemfontein"),
       "prov-kwazulu-natal": (30.3794, -29.6006, "Pietermaritzburg", "Pietermaritzburg"), "prov-north-west": (25.6441, -25.8652, "Mahikeng (Mmabatho)", "Mahikeng (Mmabatho)"),
       "prov-gauteng": (28.0473, -26.2041, "Johannesburg", "Johannesburg"), "prov-mpumalanga": (30.9694, -25.4753, "Mbombela (Nelspruit)", "Mbombela (Nelspruit)"),
       "prov-limpopo": (29.4486, -23.9045, "Polokwane (Pietersburg)", "Polokwane (Pietersburg)")}
for f in F:
    p = f["properties"]
    c = CAP.get(p["id"], CAP.get(p["group"])) if p["id"] in CAP or p["group"] in CAP else None
    if c:
        p["cx"], p["cy"], p["cap"], p["cap_af"] = c
# a region with no capital still gets its own marker (owner, 15 Dec 2026: "a dedicated map marker"), inside the
# region but clear of its heading
for f in F:
    p = f["properties"]
    if p.get("cx") is not None: continue
    g = shape(f["geometry"]).buffer(0)
    main = max(g.geoms, key=lambda x: x.area) if g.geom_type == "MultiPolygon" else g
    away = main.difference(Point(p["lx"], p["ly"]).buffer(0.32 * main.area ** 0.5))
    if away.is_empty: away = main
    part = max(away.geoms, key=lambda x: x.area) if away.geom_type == "MultiPolygon" else away
    pt = polylabel(part, tolerance=0.01) if part.geom_type == "Polygon" else part.representative_point()
    p["mx"], p["my"] = round(pt.x, 4), round(pt.y, 4)
F.sort(key=lambda f: (f["properties"]["z"], -f["properties"]["area"]))
(ROOT / "geo/polities.geojson").write_text(json.dumps({"type": "FeatureCollection", "features": F}, ensure_ascii=False, separators=(",", ":")))
print(len(F), "polity outlines;", (ROOT / "geo/polities.geojson").stat().st_size // 1024, "KB")
