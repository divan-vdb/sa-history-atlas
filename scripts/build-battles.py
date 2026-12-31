#!/usr/bin/env python3
"""Build the tactical overlays for battle records: geo/battles/<record-id>.geojson.

Each battle is drawn in local metres around the record's pin (x east, y north) and converted to
longitude/latitude here. The drawings are schematic: they follow the written accounts cited in the
record (distances and directions from those accounts), not a survey. Every feature carries:
  role   terrain | water | marsh | donga | hill | laager | gun | force | move | fire | label | canvas
  side   a (first side in the record's battle.sides) | b | none
  phase  the phase number from which it is shown (0 = always)
  name / name_af  label text

Usage: python3 scripts/build-battles.py
"""
import json, math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "geo/battles"


def lnglat(origin, x, y):
    lng0, lat0 = origin
    return [round(lng0 + x / (111320 * math.cos(math.radians(lat0))), 6), round(lat0 + y / 110540, 6)]


def arc(cx, cy, r, a0, a1, n=24):
    """Points on a circle (degrees: 0 = east, 90 = north)."""
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def crescent(cx, cy, r_in, r_out, a0, a1):
    return arc(cx, cy, r_out, a0, a1) + arc(cx, cy, r_in, a1, a0)


def smooth(pts, iters=3):
    """Chaikin smoothing for hand-drawn looking lines."""
    for _ in range(iters):
        out = [pts[0]]
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            out += [(0.75 * x0 + 0.25 * x1, 0.75 * y0 + 0.25 * y1), (0.25 * x0 + 0.75 * x1, 0.25 * y0 + 0.75 * y1)]
        out.append(pts[-1]); pts = out
    return pts


def feat(origin, kind, pts, **props):
    if kind == "Point": geom = {"type": "Point", "coordinates": lnglat(origin, *pts)}
    elif kind == "LineString": geom = {"type": "LineString", "coordinates": [lnglat(origin, x, y) for x, y in pts]}
    else:
        ring = [lnglat(origin, x, y) for x, y in pts]
        if ring[0] != ring[-1]: ring.append(ring[0])
        geom = {"type": "Polygon", "coordinates": [ring]}
    props.setdefault("phase", 0); props.setdefault("side", "none")
    return {"type": "Feature", "geometry": geom, "properties": props}


def laager(add, rfun, n, gate=None, side="a", cattle=0, gate_w=1.0, phase=0):
    """An ox-wagon laager drawn wagon by wagon. rfun(angle in degrees) gives the ring's radius; n wagons stand
    end to end round it, each turned along the ring with its draught pole (disselboom) run under the wagon ahead,
    as the Voortrekkers chained them. Each wagon is a bed (brown, about 1.3 m high) and a canvas tent on top
    (to about 2.8 m), drawn in 3D close up; thorn branches and hurdles (veghekke) close the gaps; a gate is left
    at angle `gate` (degrees, 90 = north) gate_w wagons wide; cattle and horses stand inside. Wagon length and
    width follow typical Voortrekker wagons (about 4.5 m by 1.4 m), shortened where the ring is too small for
    them to stand end to end. Schematic: the number of wagons and the ring come from the sources, the rest not."""
    def pt(a): r = rfun(a); return (r * math.cos(math.radians(a)), r * math.sin(math.radians(a)))
    # the ring's length, to space the wagons evenly
    steps = 720; ring = [pt(i * 360 / steps) for i in range(steps + 1)]
    seg = [math.dist(ring[i], ring[i + 1]) for i in range(steps)]; per = sum(seg)
    slots = n + (gate_w if gate is not None else 0)
    L = min(4.6, per / slots * 1.06); Wd = 1.45
    # angle where each wagon's centre falls (skipping the gate)
    def angle_at(dist):
        acc = 0
        for i, d in enumerate(seg):
            if acc + d >= dist: return (i + (dist - acc) / d) * 360 / steps
            acc += d
        return 360.0
    # distance along the ring from angle 0 to the gate
    gd = 0
    if gate is not None:
        gi = int(gate / 360 * steps); gd = sum(seg[:gi])
    ends = []
    for k in range(n):
        d = (gd + (gate_w / 2 + 0.5 + k) * per / slots) % per if gate is not None else (k + 0.5) * per / n
        a = angle_at(d); cx, cy = pt(a)
        ax, ay = pt(a - 0.5); bx, by = pt(a + 0.5); tx, ty = bx - ax, by - ay; tl = math.hypot(tx, ty) or 1; tx, ty = tx / tl, ty / tl
        nx, ny = -ty, tx
        def rect(l, w, off=0.0):
            return [(cx + tx * (off + sx * l / 2) + nx * sy * w / 2, cy + ty * (off + sx * l / 2) + ny * sy * w / 2) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        add("Polygon", rect(L, Wd), role="wagon-body", side=side, phase=phase, h=1.3, b=0.45)
        add("Polygon", rect(L * 0.62, Wd * 0.92, -L * 0.12), role="wagon-hood", side=side, phase=phase, h=2.8, b=1.3)
        # the disselboom runs forward under the next wagon
        fx, fy = cx + tx * L / 2, cy + ty * L / 2
        add("LineString", [(fx, fy), (fx + tx * 1.6, fy + ty * 1.6)], role="dissel", side=side, phase=phase)
        ends.append(((cx - tx * L / 2, cy - ty * L / 2), (fx, fy)))
    # thorn branches and hurdles between wagons that do not quite touch (not across the gate)
    for k in range(n):
        if gate is not None and k == n - 1: break
        (b0, f0), (b1, f1) = ends[k], ends[(k + 1) % n]
        if math.dist(f0, b1) > 0.4: add("LineString", [f0, b1], role="thorn", side=side, phase=phase)
    # cattle and horses inside
    for i in range(cattle):
        a = (i * 137.5) % 360; rr = 0.25 + 0.45 * ((i * 0.618) % 1)
        r0 = rfun(a) * rr
        add("Point", (r0 * math.cos(math.radians(a)), r0 * math.sin(math.radians(a))), role="cattle", side=side, phase=phase, tone=i % 3)


# ---------------------------------------------------------------- Blood River / Ncome, 16 December 1838
# Distances and directions after G. Chadwick, "The Battle of Blood River", SA Military History Society
# tour notes (1978), and the Talana Museum account: laager (about 65 m across) on the west bank; donga
# to the south joining the river; river to the north-east, with a deep hippo pool above the donga
# confluence; marsh with deep pools about 400 m north; a drift about 600 m downstream; reed marsh about
# 1,000 m downstream; on the east bank a level plain about 2,500 m wide to the Shogane ridge.
def ncome():
    o = (30.5417, -28.1053)
    F = []
    add = lambda *a, **k: F.append(feat(o, *a, **k))
    # canvas (the war-table sheet) and a 500 m grid
    add("Polygon", [(-2200, -1700), (2900, -1700), (2900, 1500), (-2200, 1500)], role="canvas")
    for gx in range(-2000, 2901, 500): add("LineString", [(gx, -1700), (gx, 1500)], role="grid")
    for gy in range(-1500, 1501, 500): add("LineString", [(-2200, gy), (2900, gy)], role="grid")
    # terrain
    river = smooth([(60, 1500), (110, 900), (170, 480), (135, 200), (105, 60), (95, -70), (150, -330), (190, -620), (240, -1000), (300, -1350), (330, -1700)])
    add("LineString", river, role="water", name="Ncome River (Blood River)", name_af="Ncomerivier (Bloedrivier)")
    add("Polygon", arc(115, 25, 45, 0, 360), role="marsh", name="Deep hippo pool", name_af="Diep seekoeigat")
    add("Polygon", [(60, 300), (260, 330), (300, 470), (220, 560), (70, 520)], role="marsh", name="Marsh and deep pools", name_af="Moeras en diep poele")
    add("Polygon", [(80, -880), (380, -900), (420, -1150), (150, -1200), (60, -1050)], role="reeds", name="Reed marsh", name_af="Rietmoeras")
    donga = smooth([(-900, -260), (-560, -170), (-260, -95), (-60, -70), (95, -70)])
    add("LineString", donga, role="donga", name="Donga (deep gully)", name_af="Donga (diep sloot)")
    add("Polygon", [(-1050, -500), (-650, -430), (-560, -760), (-900, -900), (-1150, -760)], role="hill", name="Vegkop (Ntibane)", name_af="Vegkop (Ntibane)")
    add("LineString", smooth([(2450, -1300), (2550, -500), (2500, 300), (2600, 1100)]), role="ridge", name="Shogane ridge", name_af="Shogane-rant")
    add("Polygon", [(950, 330), (1250, 360), (1300, 560), (1000, 600), (900, 470)], role="hill", name="Hill where the Zulu commanders gathered (approx.)", name_af="Heuwel waar die Zoeloe-aanvoerders bymekaar was (by benadering)")
    add("Point", (190, -620), role="ford", name="Drift (ford)", name_af="Drif (deurgang)")
    add("Point", (150, 190), role="ford", name="Ford above the pool", name_af="Drif bo die poel")
    add("Point", (1400, -150), role="label", name="East bank: open plain", name_af="Oosoewer: oop vlakte")
    add("Point", (-1300, 400), role="label", name="West bank", name_af="Westoewer")
    # the laager: 64 wagons in a rough oval, flattened towards the donga; entrance to the north
    lg = [(33 * math.cos(math.radians(a)), (28 if math.sin(math.radians(a)) < -0.5 else 33) * math.sin(math.radians(a))) for a in range(0, 360, 6)]
    add("Polygon", lg, role="laager", side="a", name="Wagon laager (64 wagons)", name_af="Waenlaer (64 waens)")
    for i, a in enumerate(range(0, 360, 360 // 32)):
        add("Point", (33 * math.cos(math.radians(a)), (28 if math.sin(math.radians(a)) < -0.5 else 33) * math.sin(math.radians(a))), role="wagon", side="a")
    # close up: the 64 wagons one by one, chained, with hurdles in the gaps, the gate on the north, horses and oxen inside
    laager(add, lambda a: 28 if math.sin(math.radians(a)) < -0.5 else 33, 64, gate=90, side="a", cattle=40)
    add("Point", (-24, 24), role="gun", side="a", name="Cannon (north-west)", name_af="Kanon (noordwes)")
    add("Point", (34, 2), role="gun", side="a", name="Long-range gun (east)", name_af="Langafstandkanon (oos)")
    add("Point", (0, 34), role="gun", side="a", name="'Ou Grietjie' at the entrance", name_af="'Ou Grietjie' by die ingang")
    # phase 1: the night of 15 December: the left horn crosses by the drift and circles to the north-west
    add("LineString", smooth([(1300, -1000), (700, -760), (190, -620), (-300, -560), (-520, -300), (-480, 60), (-180, 120)]), role="move", side="b", phase=1,
        name="Left horn crosses at night", name_af="Linkerhoring steek snags oor")
    add("Polygon", crescent(0, 0, 90, 190, 100, 200), role="force", side="b", phase=1, name="Left horn (about 3,000)", name_af="Linkerhoring (sowat 3 000)")
    add("Polygon", [(1700, -700), (2300, -650), (2350, -150), (1750, -100)], role="force", side="b", phase=1, name="Main army gathering", name_af="Hoofmag kom bymekaar")
    # phase 2: dawn attack and the sally into the donga
    for a in (120, 150, 180):
        r0, r1 = 185, 45
        add("LineString", [(r0 * math.cos(math.radians(a)), r0 * math.sin(math.radians(a))), (r1 * math.cos(math.radians(a)), r1 * math.sin(math.radians(a)))], role="move", side="b", phase=2,
            name="Charge" if a == 150 else "", name_af="Bestorming" if a == 150 else "")
    add("LineString", smooth([(-10, -30), (-90, -75), (-260, -110)]), role="move", side="a", phase=2, name="Sally into the donga", name_af="Uitval die donga in")
    add("LineString", smooth([(-280, -120), (-560, -400), (-760, -600)]), role="move", side="b", phase=2, name="Withdrawal over Vegkop", name_af="Terugtog oor Vegkop")
    # phase 3: the main army advances; cannon fire on the commanders' hill
    add("LineString", smooth([(1900, -400), (1200, -420), (650, -480), (320, -560)]), role="move", side="b", phase=3, name="Main army advances", name_af="Hoofmag ruk op")
    add("LineString", [(20, 15), (1080, 450)], role="fire", side="a", phase=3, name="Cannon fire on the commanders", name_af="Kanonvuur op die aanvoerders")
    add("Polygon", [(950, -650), (1500, -620), (1520, -250), (980, -230)], role="force", side="b", phase=3, name="Reserve (east bank)", name_af="Reserwe (oosoewer)")
    # phase 4: repeated assaults by the right horn and chest, across the drift and up the donga
    add("LineString", smooth([(260, -560), (150, -330), (60, -120), (15, -40)]), role="move", side="b", phase=4, name="Right horn storms the laager", name_af="Regterhoring bestorm die laer")
    add("LineString", smooth([(420, -620), (230, -380), (120, -160), (40, -55)]), role="move", side="b", phase=4, name="Chest follows", name_af="Bors volg")
    add("Polygon", crescent(0, 0, 110, 230, 230, 320), role="force", side="b", phase=4, name="Right horn and chest", name_af="Regterhoring en bors")
    # phase 5: mounted sortie (about 160 men), the river and the pursuit
    add("LineString", smooth([(5, 35), (60, 140), (160, 160), (420, 60), (900, -60), (1700, 50), (2300, 250)]), role="move", side="a", phase=5,
        name="Mounted sortie and pursuit", name_af="Berede uitval en agtervolging")
    add("LineString", smooth([(40, -20), (160, -300), (230, -700), (600, -1000)]), role="move", side="a", phase=5, name="Pursuit to the drift", name_af="Agtervolging na die drif")
    add("Point", (240, 60), role="label", side="b", phase=5, name="The river 'ran red'", name_af="Die rivier het 'rooi geloop'")
    add("Point", (1100, -330), role="label", side="b", phase=5, name="Mtambo, 'the plain of bones'", name_af="Mtambo, 'die vlakte van bene'")
    return F


# ---------------------------------------------------------------- Blaauwberg, 8 January 1806
# After W. Steenkamp and A. Gordon, Military History Journal 13(4) (2005), and the Highlanders' Museum:
# the British landed at Losperd's Bay to the north-west and took the heights of Blaauwberg; Janssens
# formed a line on the plain below with his left on the Kleinberg; after about two hours he withdrew
# about 4 km to his camp at Rietvlei. The exact lines are known only from rough sketch maps, so this
# is a schematic layout, kept east of the present coastline.
def blaauwberg():
    o = (18.4656, -33.7561)
    F = []
    add = lambda *a, **k: F.append(feat(o, *a, **k))
    add("Polygon", [(-900, -3600), (5200, -3600), (5200, 3400), (-900, 3400)], role="canvas")
    for gx in range(-500, 5201, 500): add("LineString", [(gx, -3600), (gx, 3400)], role="grid")
    for gy in range(-3500, 3401, 500): add("LineString", [(-900, gy), (5200, gy)], role="grid")
    add("Polygon", [(1200, 900), (2300, 800), (3300, 1300), (3100, 2300), (1900, 2500), (1100, 1800)], role="hill", name="Heights of Blaauwberg", name_af="Blaauwberg-hoogtes")
    add("Polygon", arc(250, 50, 260, 0, 360), role="hill", name="Kleinberg", name_af="Kleinberg")
    add("Polygon", [(2600, -3550), (3700, -3500), (3900, -3050), (2900, -2950)], role="marsh", name="Rietvlei (Janssens's camp)", name_af="Rietvlei (Janssens se kamp)")
    add("Point", (-450, 3050), role="label", name="From Losperd's Bay (Melkbosstrand)", name_af="Van Losperdsbaai (Melkbosstrand)")
    add("Point", (4500, -500), role="label", name="Bloubergsvlei farm: hospital for both sides", name_af="Bloubergsvlei-plaas: hospitaal vir albei kante")
    add("Point", (1600, -3300), role="label", name="To Cape Town (about 20 km)", name_af="Na Kaapstad (sowat 20 km)")
    add("Point", (2600, 300), role="label", name="Sandy plain with dunes and bush", name_af="Sanderige vlakte met duine en bosse")
    # phase 1: landing, march over the dunes; Batavian march from Rietvlei
    add("LineString", smooth([(-600, 3300), (100, 2700), (700, 2100), (1300, 1500)]), role="move", side="a", phase=1, name="British march from the landing", name_af="Britse opmars van die landing af")
    add("LineString", smooth([(3100, -3100), (2600, -2200), (1800, -1200), (1500, -700)]), role="move", side="b", phase=1, name="Batavian army marches from Rietvlei", name_af="Bataafse leër marsjeer van Rietvlei af")
    add("Polygon", [(900, 1050), (1250, 1050), (1250, 1600), (900, 1600)], role="force", side="a", phase=1, name="Right brigade (24th, 59th, 83rd)", name_af="Regterbrigade (24ste, 59ste, 83ste)")
    add("Polygon", [(1650, 1050), (2000, 1050), (2000, 1600), (1650, 1600)], role="force", side="a", phase=1, name="Highland Brigade (71st, 72nd, 93rd)", name_af="Hooglandbrigade (71ste, 72ste, 93ste)")
    # phase 2: the Batavian line, the attack on the Kleinberg, the guns
    add("Polygon", [(550, -560), (1250, -560), (1250, -380), (550, -380)], role="force", side="b", phase=2, name="22nd battalion (left wing)", name_af="22ste bataljon (linkervleuel)")
    add("Polygon", [(1350, -560), (1900, -560), (1900, -380), (1350, -380)], role="force", side="b", phase=2, name="Waldeck battalion (centre)", name_af="Waldeck-bataljon (middel)")
    add("Polygon", [(2000, -560), (2700, -560), (2700, -380), (2000, -380)], role="force", side="b", phase=2, name="French sailors, riflemen, Hottentot Light Infantry", name_af="Franse matrose, skutters, Hottentot-ligte infanterie")
    add("Polygon", arc(250, 50, 170, 0, 360, 16), role="force", side="b", phase=2, name="Burghers and dragoons", name_af="Burgers en dragonders")
    add("Point", (1500, -330), role="gun", side="b", name="Javanese artillery", name_af="Javaanse artillerie", phase=2)
    add("Point", (1850, -330), role="gun", side="b", phase=2)
    add("Point", (1450, 1000), role="gun", side="a", phase=2)
    add("LineString", smooth([(1000, 1000), (800, 600), (500, 280)]), role="move", side="a", phase=2, name="Attack on the Kleinberg", name_af="Aanval op die Kleinberg")
    add("LineString", [(1450, 1000), (1650, -360)], role="fire", side="a", phase=2, name="Artillery duel", name_af="Kanonduel")
    add("LineString", [(1500, -330), (1500, 950)], role="fire", side="b", phase=2)
    # phase 3: the Highland charge; the Waldeckers break
    add("LineString", smooth([(1700, 1000), (1650, 500), (1600, -330)]), role="move", side="a", phase=3, name="Highland charge", name_af="Hooglanderstorm")
    add("LineString", smooth([(1950, 1000), (1900, 400), (1800, -330)]), role="move", side="a", phase=3)
    add("LineString", smooth([(1620, -600), (1700, -1100), (1900, -1700)]), role="move", side="b", phase=3, name="Waldeckers break and run", name_af="Waldeckers breek en vlug")
    # phase 4: the line gives way; the rearguard holds
    add("LineString", smooth([(900, -600), (1100, -1200), (1500, -1800)]), role="move", side="b", phase=4, name="22nd falls back", name_af="22ste val terug")
    add("LineString", smooth([(1100, 900), (1150, 200), (1250, -400)]), role="move", side="a", phase=4)
    add("Polygon", [(1400, -1500), (3000, -1500), (3000, -1250), (1400, -1250)], role="force", side="b", phase=4, name="Rearguard: Hottentot Light Infantry, burghers, horse artillery", name_af="Agterhoede: Hottentot-ligte infanterie, burgers, perde-artillerie")
    # phase 5: withdrawal to Rietvlei
    add("LineString", smooth([(2000, -1500), (2400, -2200), (2900, -2900)]), role="move", side="b", phase=5, name="Withdrawal to Rietvlei (about 4 km)", name_af="Terugtog na Rietvlei (sowat 4 km)")
    add("Point", (1700, -700), role="label", side="a", phase=5, name="British too exhausted to pursue closely", name_af="Britte te uitgeput om kort agterna te volg")
    return F


# ---------------------------------------------------------------- Rhenosterkop, 29 November 1900
# Positions after the map "British and Boer positions" in Robin Smith, "Rhenosterkop, 29 November 1900", Military
# History Journal 17(2), 2016 (drawn on the 1:50 000 survey sheet), read at about 24 m to the millimetre-grid unit
# used here, with the order of the Boer line and the British attacks from The Times History, vol. V (1907),
# pp. 61-63, and Viljoen's own account (1902). Origin: today's Wolvenkop village on the R25 (not there in 1900).
def rhenosterkop():
    o = (28.993, -25.519)
    F = []
    add = lambda *a, **k: F.append(feat(o, *a, **k))
    add("Polygon", [(-7600, -8600), (4800, -8600), (4800, 3000), (-7600, 3000)], role="canvas")
    for gx in range(-7000, 4801, 1000): add("LineString", [(gx, -8600), (gx, 3000)], role="grid")
    for gy in range(-8000, 3001, 1000): add("LineString", [(-7600, gy), (4800, gy)], role="grid")
    # terrain
    add("Polygon", [(-5500, -7300), (-4300, -7100), (-4000, -7900), (-4700, -8400), (-5500, -8100)], role="hill", name="Rhenosterkop", name_af="Rhenosterkop")
    add("LineString", smooth([(-4400, -3250), (-3600, -3150), (-2600, -3250), (-1700, -2850), (-900, -2500), (200, -2050), (1300, -1500), (2000, -1000)]), role="ridge",
        name="Row of boulder-strewn kopjes (the Boer line)", name_af="Ry klipbesaaide koppies (die Boerelinie)")
    add("Polygon", [(-1850, -1650), (-1250, -1700), (-1150, -2350), (-1700, -2450), (-1950, -2050)], role="hill", name="Large rocks, rough ridge", name_af="Groot rotse, ruwe rant")
    add("Polygon", [(-5700, -2450), (-4300, -2500), (-4250, -2850), (-5650, -2800)], role="hill", name="Rocky ridge", name_af="Klipperige rant")
    add("Polygon", [(2100, -500), (2700, -350), (2900, -950), (2300, -1150)], role="hill", name="Strong kopjes on the Boer right", name_af="Sterk koppies op die Boere se regterflank")
    add("Polygon", [(2600, 150), (3300, 300), (3400, -300), (2750, -400)], role="hill", name="Viljoen's headquarters and heliograph kop", name_af="Viljoen se hoofkwartier- en heliografkop")
    add("LineString", smooth([(-4700, -3000), (-3250, -3250), (-1700, -3000), (0, -2750), (1450, -2500), (2050, -2750), (1900, -3350), (2300, -4300)]), role="water",
        name="Stream and ravine behind the Boer line", name_af="Spruit en kloof agter die Boerelinie")
    add("LineString", smooth([(-350, -2750), (700, -1450), (1550, -1100), (1900, -500), (2850, 250)]), role="water", name="Spruit", name_af="Spruit")
    add("Point", (-2900, -150), role="label", name="Flat open plain: no cover", name_af="Plat, oop vlakte: geen dekking")
    add("Point", (0, 300), role="label", name="Today's Wolvenkop (not there in 1900)", name_af="Huidige Wolvenkop (nie daar in 1900 nie)")
    add("Point", (-6300, 1700), role="label", name="To Paget's camp at Hartebeestfontein", name_af="Na Paget se kamp op Hartebeestfontein")
    add("Point", (3600, -7800), role="label", name="Wilge River gorges; Waterval Drift about 12 km east", name_af="Wilgerivier-klowe; Watervaldrif sowat 12 km oos")
    add("Point", (1200, -8200), role="label", name="Thys Pretorius (200 Middelburgers) on Kranspoort, 12 km south-east", name_af="Thys Pretorius (200 Middelburgers) op Kranspoort, 12 km suidoos")
    add("Point", (4000, 2500), role="label", name="Erasmus (400 Pretoria burghers) watches the road to Poortjiesnek", name_af="Erasmus (400 Pretoriase burgers) bewaak die pad na Poortjiesnek")
    # phase 1: the approach (25-28 November) and the Boer positions
    add("LineString", smooth([(-7500, 2900), (-7000, 1800), (-6400, 1100)]), role="move", side="a", phase=1,
        name="Paget's march: De Wagensdrift, Sybrandskraal, Sustershoek", name_af="Paget se opmars: De Wagensdrift, Sybrandskraal, Sustershoek")
    add("Polygon", [(-6800, 700), (-6000, 700), (-6000, 1200), (-6800, 1200)], role="force", side="a", phase=1, name="Paget's camp (28 Nov)", name_af="Paget se kamp (28 Nov)")
    add("Polygon", [(-4100, -3750), (-3000, -3700), (-3000, -3330), (-4100, -3380)], role="force", side="b", phase=1,
        name="Johannesburgers (Comdt W. Viljoen)", name_af="Johannesburgers (kmdt. W. Viljoen)")
    add("Polygon", [(-2300, -3850), (-1650, -3800), (-1650, -3550), (-2300, -3600)], role="force", side="b", phase=1,
        name="Johannesburg and Pretoria burghers (Theunissen)", name_af="Johannesburgse en Pretoriase burgers (Theunissen)")
    add("Polygon", [(-1850, -3050), (-1400, -3050), (-1400, -2500), (-1850, -2500)], role="force", side="b", phase=1,
        name="ZARP (Johannesburg Police), Lt D. Smith", name_af="ZARP (Johannesburgse Polisie), lt. D. Smith")
    add("Polygon", [(1650, -1600), (2100, -1600), (2100, -950), (1650, -950)], role="force", side="b", phase=1,
        name="Boksburgers and Pretorians (C. J. Muller)", name_af="Boksburgers en Pretorianers (C. J. Muller)")
    add("Point", (3100, 300), role="gun", side="b", phase=1, name="General Ben Viljoen's HQ, heliograph", name_af="Genl. Ben Viljoen se HK, heliograaf")
    add("Point", (2650, -1950), role="gun", side="b", phase=1, name="Krupp", name_af="Krupp")
    add("Point", (-3500, -4550), role="gun", side="b", phase=1, name="Pom-pom", name_af="Pom-pom")
    add("Point", (1800, 250), role="gun", side="b", phase=1, name="Pom-pom", name_af="Pom-pom")
    # phase 2: dawn, the advance across the plain
    add("Polygon", [(-4200, -2330), (-3350, -2330), (-3350, -2120), (-4200, -2120)], role="force", side="a", phase=2, name="Royal Munster Fusiliers (5 coys)", name_af="Royal Munster Fusiliers (5 kompanies)")
    add("Polygon", [(-3250, -2450), (-2400, -2450), (-2400, -2240), (-3250, -2240)], role="force", side="a", phase=2, name="1st West Riding (7 coys)", name_af="1ste West Riding (7 kompanies)")
    add("Polygon", [(-2450, -2300), (-1850, -2300), (-1850, -1800), (-2450, -1800)], role="force", side="a", phase=2, name="4th Queensland and 4th SA Imperial Bushmen (Hickman)", name_af="4de Queensland- en 4de SA Imperial Bushmen (Hickman)")
    add("Polygon", [(0, -1450), (750, -1450), (750, -950), (0, -950)], role="force", side="a", phase=2, name="3rd New Zealand MR, 4th West Australian MI", name_af="3de Nieu-Seelandse BR, 4de Wes-Australiese BI")
    add("Polygon", [(1080, -250), (1600, -250), (1600, 480), (1080, 480)], role="force", side="a", phase=2, name="3rd Queensland MR, 3rd Victorian Bushmen", name_af="3de Queensland BR, 3de Victoria-Bushmen")
    for pts in ([(-6300, 900), (-5000, -300), (-4200, -1900)], [(-6200, 800), (-4200, -900), (-2900, -2100)], [(-6100, 1000), (-3400, -500), (-2150, -1750)],
                [(-6000, 1100), (-2500, 900), (350, -900)], [(-6000, 1200), (-1500, 1700), (1300, 500)]):
        add("LineString", smooth(pts), role="move", side="a", phase=2)
    add("Point", (-5100, 1500), role="gun", side="a", phase=2, name="Two naval 12-pounders (about 7,500 yards out)", name_af="Twee vloot-12-ponders (sowat 7 500 tree weg)")
    add("Point", (-4100, -250), role="gun", side="a", phase=2, name="15-pounders", name_af="15-ponders")
    add("Point", (-1200, 1300), role="gun", side="a", phase=2, name="15-pounders", name_af="15-ponders")
    add("LineString", [(2650, -1950), (0, -1200)], role="fire", side="b", phase=2, name="The Krupp opens the battle", name_af="Die Krupp open die geveg")
    # phase 3: the infantry attacks stopped close to the boulders; Lloyd killed
    add("LineString", smooth([(-2850, -2400), (-3100, -2800), (-3300, -3250)]), role="move", side="a", phase=3, name="West Ridings charge, stopped about 70 paces out", name_af="West Ridings storm, gestuit sowat 70 tree voor")
    add("LineString", smooth([(-3800, -2300), (-4100, -2500), (-4450, -2650)]), role="move", side="a", phase=3, name="Munsters take a detached kopje", name_af="Munsters neem 'n alleenstaande koppie")
    add("LineString", smooth([(-2150, -2250), (-1900, -2450), (-1700, -2550)]), role="move", side="a", phase=3, name="Bushmen pinned 300 yards from the ZARP", name_af="Bushmen 300 tree van die ZARP vasgepen")
    add("LineString", [(-3500, -3350), (-2900, -2450)], role="fire", side="b", phase=3)
    add("LineString", [(-1600, -2600), (-2050, -2200)], role="fire", side="b", phase=3)
    add("Point", (-2600, -1750), role="gun", side="a", phase=3, name="38th Battery section, about 800 yards from the Boer line", name_af="Seksie van die 38ste Battery, sowat 800 tree van die Boerelinie")
    add("Point", (-3150, -2950), role="label", side="a", phase=3, name="Lt-Col Lloyd killed", name_af="Lt.kol. Lloyd gesneuwel")
    # phase 4: the mounted brigades try the Boer right; standstill from 07:30
    add("LineString", smooth([(400, -1200), (1000, -1250), (1550, -1300)]), role="move", side="a", phase=4, name="New Zealanders work round to the left", name_af="Nieu-Seelanders werk links om")
    add("LineString", smooth([(1350, 100), (1900, -100), (2350, -500)]), role="move", side="a", phase=4, name="Vialls tries to turn the Boer right", name_af="Vialls probeer die Boere se regterflank omtrek")
    add("LineString", [(1900, -1250), (700, -1200)], role="fire", side="b", phase=4)
    add("LineString", [(2300, -700), (1500, 0)], role="fire", side="b", phase=4)
    add("Point", (-600, -1000), role="label", side="a", phase=4, name="The whole British line pinned down until dark", name_af="Die hele Britse linie tot donker vasgepen")
    # phase 5: last effort at sunset; Muller's counter-attack at 19:00
    add("LineString", smooth([(1900, -1300), (1300, -1350), (750, -1250)]), role="move", side="b", phase=5, name="Muller's counter-attack, about 19:00", name_af="Muller se teenaanval, omstreeks 19:00")
    add("LineString", [(-3500, -3400), (-3000, -2500)], role="fire", side="b", phase=5)
    add("LineString", [(-1600, -2700), (-2100, -2250)], role="fire", side="b", phase=5)
    add("Point", (-2800, -1600), role="label", side="a", phase=5, name="British infantry dig in where they lie", name_af="Britse infanterie grawe in waar hulle lê")
    # phase 6: the night withdrawal and the empty positions at dawn
    add("LineString", smooth([(-3500, -3600), (-1000, -3700), (1800, -3000), (3600, -1500), (4400, 900), (4700, 2800)]), role="move", side="b", phase=6,
        name="Commandos slip away north-east to Poortjiesnek and Langkloof", name_af="Kommando's glip noordoos weg na Poortjiesnek en Langkloof")
    add("LineString", smooth([(-2800, -2400), (-3200, -3100), (-3400, -3500)]), role="move", side="a", phase=6, name="Dawn 30 Nov: the kopjes found empty", name_af="Dagbreek 30 Nov: die koppies leeg gevind")
    add("LineString", smooth([(700, -1200), (1300, -1600), (1800, -1800)]), role="move", side="a", phase=6)
    add("Point", (2600, -4600), role="label", side="b", phase=6, name="Muller's rearguard checks the pursuit at Engelbrecht's Drift", name_af="Muller se agterhoede stuit die agtervolging by Engelbrechtsdrif")
    return F


# ---------------------------------------------------------------- Helvetia, 29 December 1900
# After the map "Helvetia (Captured Dec. 29 1900)" in The Times History of the War in South Africa, vol. V (1907),
# facing p. 126 (public domain), measured against its scale of yards (about 6 m to the pixel of the archive.org scan),
# and the accounts in the same volume (pp. 121-122), Conan Doyle (1902) and Viljoen (1902). Origin: the
# headquarters camp. The post itself is placed about 10 km north of Machadodorp (approximate).
def helvetia():
    o = (30.270, -25.585)
    F = []
    add = lambda *a, **k: F.append(feat(o, *a, **k))
    add("Polygon", [(-2600, -1900), (2700, -1900), (2700, 2500), (-2600, 2500)], role="canvas")
    for gx in range(-2500, 2701, 500): add("LineString", [(gx, -1900), (gx, 2500)], role="grid")
    for gy in range(-1500, 2501, 500): add("LineString", [(-2600, gy), (2700, gy)], role="grid")
    hill = lambda cx, cy, rx, ry: [(cx + rx * math.cos(math.radians(a)), cy + ry * math.sin(math.radians(a))) for a in range(0, 360, 20)]
    add("Polygon", hill(-1700, -300, 330, 260), role="hill", name="King's Kopje", name_af="King's Kopje")
    add("Polygon", hill(-740, -190, 300, 240), role="hill", name="South Hill", name_af="South Hill")
    add("Polygon", hill(170, -610, 330, 300), role="hill", name="Middle Hill", name_af="Middle Hill")
    add("Polygon", hill(760, -1230, 520, 420), role="hill", name="Gun Hill (the key)", name_af="Gun Hill (die sleutel)")
    add("LineString", smooth([(-2600, 1950), (-1300, 2150), (0, 1950), (900, 2250), (1900, 1950), (2700, 2050)]), role="water", name="Stream", name_af="Spruit")
    add("LineString", smooth([(-2050, 1250), (-900, 580), (200, 50), (1500, -500), (2400, -1200), (2700, -1450)]), role="ridge",
        name="Road from Dullstroom to Waterval Onder (8 miles)", name_af="Pad van Dullstroom na Waterval Onder (8 myl)")
    add("LineString", smooth([(500, -150), (900, 700), (1200, 1500), (1350, 2500)]), role="ridge", name="Road to Zwart Kopjes (3 miles)", name_af="Pad na Zwart Kopjes (3 myl)")
    add("Point", (-500, 1000), role="label", name="Helvetia farm and store (kraal fortified)", name_af="Helvetia-plaas en winkel (kraal versterk)")
    add("LineString", [(-1000, 380), (-560, 230), (-80, 160), (300, 200)], role="ridge", name="Trenches and loopholed wall", name_af="Loopgrawe en skietgatmuur")
    add("LineString", [(-650, 820), (-400, 900), (-100, 870), (250, 780)], role="ridge", name="Wire entanglements and deep trench", name_af="Doringdraadversperrings en diep loopgraaf")
    add("Polygon", [(-20, -20), (130, -20), (130, 80), (-20, 80)], role="laager", side="a", name="Headquarters camp", name_af="Hoofkwartierkamp")
    add("Point", (700, -1240), role="gun", side="a", name="4.7-inch naval gun 'The Lady Roberts'", name_af="4,7-duim-vlootkanon 'The Lady Roberts'")
    # phase 1: the garrison and the night march
    add("Polygon", [(560, -1150), (900, -1150), (900, -950), (560, -950)], role="force", side="a", phase=1, name="Gun Hill: about 100 Liverpools and gunners", name_af="Gun Hill: sowat 100 Liverpools en kanonniers")
    add("Polygon", [(-1830, -380), (-1580, -380), (-1580, -200), (-1830, -200)], role="force", side="a", phase=1, name="King's Kopje: 47 men (Wilkinson)", name_af="King's Kopje: 47 man (Wilkinson)")
    add("Polygon", [(-200, 380), (150, 380), (150, 560), (-200, 560)], role="force", side="a", phase=1, name="Half F and B Companies, Liverpools", name_af="Halwe F- en B-kompanie, Liverpools")
    add("Polygon", [(-400, -560), (-150, -560), (-150, -420), (-400, -420)], role="force", side="a", phase=1, name="19th Hussars detachment", name_af="Afdeling van die 19de Hussars")
    add("LineString", smooth([(-2600, 2400), (-2100, 1700), (-1500, 1250)]), role="move", side="b", phase=1, name="From Windhoek via Dullstroom, night of 28 Dec", name_af="Van Windhoek oor Dullstroom, nag van 28 Des")
    add("LineString", smooth([(-1500, 1250), (-200, 2300), (1500, 2300), (2600, 800), (2400, -900)]), role="move", side="b", phase=1, name="Muller (150 men) circles to the east", name_af="Muller (150 man) swaai na die ooste")
    add("Point", (-2300, 900), role="label", side="b", phase=1, name="Fog from 02:00; Myburgh and Cevonia lose their way to Zwart Kopjes", name_af="Mis vanaf 02:00; Myburgh en Cevonia verdwaal op pad na Zwart Kopjes")
    # phase 2: 03:30, the storm
    add("LineString", smooth([(1900, -1260), (1400, -1250), (950, -1180)]), role="move", side="b", phase=2, name="Muller storms Gun Hill from the east", name_af="Muller bestorm Gun Hill uit die ooste")
    add("LineString", smooth([(-1490, 1300), (-1000, 900), (-400, 500)]), role="move", side="b", phase=2, name="W. Viljoen's Johannesburgers and Police attack the north trenches", name_af="W. Viljoen se Johannesburgers en Polisie val die noordelike loopgrawe aan")
    add("LineString", [(-700, 700), (-100, 350)], role="fire", side="b", phase=2)
    add("LineString", [(1300, -1000), (800, -1150)], role="fire", side="b", phase=2)
    add("Point", (1400, -1650), role="label", side="b", phase=2, name="03:30: Gun Hill carried almost at once", name_af="03:30: Gun Hill byna dadelik ingeneem")
    # phase 3: dawn, the surrender
    add("LineString", smooth([(-400, 450), (-500, 150), (-700, -100)]), role="move", side="b", phase=3, name="Ring tightens on South and Middle Hills", name_af="Ring trek toe om South en Middle Hill")
    add("Point", (170, -300), role="label", side="a", phase=3, name="Major Cotton wounded on Middle Hill; surrender", name_af="Majoor Cotton op Middle Hill gewond; oorgawe")
    add("Point", (-1700, -650), role="label", side="a", phase=3, name="King's Kopje holds out", name_af="King's Kopje hou uit")
    # phase 4: the gun is taken away
    add("LineString", smooth([(700, -1100), (300, -300), (-400, 700), (-1500, 1300), (-2500, 2300)]), role="move", side="b", phase=4,
        name="The 'Lady Roberts', 250 prisoners and wagons to Dullstroom", name_af="Die 'Lady Roberts', 250 krygsgevangenes en waens na Dullstroom")
    add("LineString", [(1300, 2450), (600, 900)], role="fire", side="a", phase=4, name="Shellfire from Zwart Kopjes", name_af="Granaatvuur van Zwart Kopjes")
    add("Point", (-1100, -1500), role="label", side="b", phase=4, name="Shell cart left stuck in a marsh; hailstorm", name_af="Granaatkar in 'n moeras vasgeval; haelstorm")
    return F


# ---------------------------------------------------------------- Vegkop, 16 October 1836
# After the Wikipedia article on the battle and the SA Military History Society account (Retief): 46 wagons in a circle
# on the ridge, thorn branches in the gaps, four wagons as a shelter in the middle; the army surrounded the laager
# about 500 m out and attacked from both sides; livestock driven off to the north.
def vegkop():
    origin = (27.91389, -27.4775)   # SAHRIS and Wikipedia position of the battlefield (15 Dec 2026; was 9 km north-west)
    F = []; add = lambda k, p, **pr: F.append(feat(origin, k, p, **pr))
    add("Polygon", [(-1400, -1000), (1400, -1000), (1400, 1000), (-1400, 1000)], role="canvas")
    for x in range(-1400, 1401, 200): add("LineString", [(x, -1000), (x, 1000)], role="grid")
    for y in range(-1000, 1001, 200): add("LineString", [(-1400, y), (1400, y)], role="grid")
    add("Polygon", smooth([(-420, -160), (-150, -260), (260, -230), (460, -60), (380, 160), (60, 250), (-320, 190), (-480, 20)], 2), role="hill", name="Vegkop ridge", name_af="Vegkop-rant")
    add("Polygon", [(27 * math.cos(math.radians(a)), 27 * math.sin(math.radians(a))) for a in range(0, 360, 6)], role="laager", side="a", name="Laager (46 wagons)", name_af="Laer (46 waens)")
    for a in range(0, 360, 360 // 23): add("Point", (27 * math.cos(math.radians(a)), 27 * math.sin(math.radians(a))), role="wagon", side="a")
    laager(add, lambda a: 27, 46, gate=None, side="a", cattle=0)
    add("Polygon", [(-4, -4), (4, -4), (4, 4), (-4, 4)], role="force", side="a", name="Shelter for women and children", name_af="Skuiling vir vroue en kinders")
    add("Point", (900, 700), role="label", name="North: towards the Vaal and Mzilikazi's lands", name_af="Noord: na die Vaal en Mzilikazi se gebied")
    # phase 2: the sortie
    add("LineString", smooth([(0, 30), (60, 300), (120, 650)]), role="move", side="a", phase=2, name="About 15 horsemen ride out", name_af="Sowat 15 ruiters ry uit")
    add("Polygon", [(-500, 750), (700, 750), (700, 950), (-500, 950)], role="force", side="b", phase=2, name="The army approaches (est. 4,000–5,000)", name_af="Die leër nader (geskat 4 000–5 000)")
    add("LineString", smooth([(120, 650), (60, 300), (10, 40)]), role="move", side="a", phase=2, name="Back to the laager", name_af="Terug na die laer")
    # phase 3: the ring closes about 500 m out; cattle rounded up
    add("Polygon", crescent(0, 0, 440, 560, 20, 340), role="force", side="b", phase=3, name="Ring about 500 m out", name_af="Kring sowat 500 m uit")
    add("Polygon", [(-900, -500), (-600, -500), (-600, -250), (-900, -250)], role="force", side="b", phase=3, name="Men rounding up the livestock", name_af="Manne wat die vee bymekaarmaak")
    # phase 4: the attack from both sides; fire held to 20–30 m
    for a0 in (150, 30, 210, 330):
        r0, r1 = 450, 40
        add("LineString", [((r0 + (r1 - r0) * t / 4) * math.cos(math.radians(a0 + 6 * t)), (r0 + (r1 - r0) * t / 4) * math.sin(math.radians(a0 + 6 * t))) for t in range(5)], role="move", side="b", phase=4,
            name="Charge from both sides" if a0 == 150 else "", name_af="Storm van albei kante" if a0 == 150 else "")
    for a in range(0, 360, 30):
        add("LineString", [(30 * math.cos(math.radians(a)), 30 * math.sin(math.radians(a))), (55 * math.cos(math.radians(a)), 55 * math.sin(math.radians(a)))], role="fire", side="a", phase=4)
    add("Point", (0, -60), role="label", phase=4, name="Fire held until 20–30 m", name_af="Vuur teruggehou tot 20–30 m")
    # phase 5: the withdrawal north with the livestock
    add("LineString", smooth([(-750, -380), (-600, 200), (-300, 700), (100, 980)]), role="move", side="b", phase=5, name="Withdrawal with about 5,000 cattle and 50,000 sheep and goats", name_af="Onttrekking met sowat 5 000 beeste en 50 000 skape en bokke")
    add("Point", (300, -350), role="label", phase=5, name="184 bodies found outside the laager", name_af="184 lyke buite die laer gevind")
    return F


# ---------------------------------------------------------------- Majuba, 27 February 1881
# After the Wikipedia article and the SA Military History Society account: summit held by about 400 men, reserve in the
# central hollow, Gordon's Knoll on the right; three Boer storming parties climbing through dead ground under covering
# fire from 800-1,200 yards; Laing's Nek to the north-west.
def majuba():
    o = (29.8505, -27.4768)
    F = []; add = lambda *a, **k: F.append(feat(o, *a, **k))
    add("Polygon", [(-3200, -1800), (1800, -1800), (1800, 2400), (-3200, 2400)], role="canvas")
    for gx in range(-3000, 1801, 500): add("LineString", [(gx, -1800), (gx, 2400)], role="grid")
    for gy in range(-1500, 2401, 500): add("LineString", [(-3200, gy), (1800, gy)], role="grid")
    add("Polygon", smooth([(-900, -700), (-200, -1000), (700, -650), (900, 100), (500, 800), (-300, 900), (-950, 300)], 2), role="hill", name="Majuba mountain", name_af="Majubaberg")
    add("Polygon", smooth([(-180, -120), (60, -170), (200, -40), (170, 120), (-40, 170), (-190, 60)], 2), role="hill", name="Summit plateau", name_af="Kruinplato")
    add("Polygon", smooth([(-60, -40), (40, -50), (60, 20), (0, 50), (-60, 20)], 2), role="laager", side="b", name="Central hollow (reserve)", name_af="Middelste holte (reserwe)")
    add("Polygon", smooth([(150, 110), (215, 120), (225, 175), (165, 185)], 1), role="hill", name="Gordon's Knoll", name_af="Gordon's Knoll")
    add("Polygon", [(-2700, 1500), (-2300, 1500), (-2300, 1850), (-2700, 1850)], role="laager", side="a", name="Boer laager at Laing's Nek", name_af="Boerelaer by Laingsnek")
    add("Point", (-2500, 2150), role="label", name="Laing's Nek", name_af="Laingsnek")
    # phase 1: the night climb from the south
    add("LineString", smooth([(600, -1700), (400, -1100), (150, -600), (0, -180)]), role="move", side="b", phase=1, name="Night climb (about 400 men, no guns)", name_af="Nagtelike klim (sowat 400 man, geen kanonne)")
    add("Polygon", [(300, -1050), (520, -1050), (520, -900), (300, -900)], role="force", side="b", phase=1, name="60th Rifles pickets", name_af="60ste Rifles-brandwagte")
    # phase 2: thin line round the rim
    add("Polygon", crescent(0, 0, 150, 190, 0, 360), role="force", side="b", phase=2, name="Gordons spread round the rim", name_af="Gordons rondom die rand versprei")
    # phase 3: three storming parties climb through dead ground; marksmen below
    for (x0, y0), nm, nm_af in (((-1500, 1200), "Roos's party", "Roos se groep"), ((-1800, 300), "Malan's party", "Malan se groep"), ((-600, 1500), "Ferreira's party", "Ferreira se groep")):
        add("LineString", smooth([(x0, y0), (x0 * 0.55, y0 * 0.55), (x0 * 0.18, y0 * 0.18)]), role="move", side="a", phase=3, name=nm, name_af=nm_af)
    add("Polygon", crescent(0, 0, 900, 1100, 95, 200), role="force", side="a", phase=3, name="Marksmen firing from 800–1,200 yards", name_af="Skerpskutters wat van 800–1 200 tree vuur")
    for a in (110, 140, 170, 195):
        add("LineString", [(1000 * math.cos(math.radians(a)), 1000 * math.sin(math.radians(a))), (200 * math.cos(math.radians(a)), 200 * math.sin(math.radians(a)))], role="fire", side="a", phase=3)
    # phase 4: Gordon's Knoll falls at 12:45
    add("LineString", smooth([(-200, 700), (60, 420), (180, 160)]), role="move", side="a", phase=4, name="Ferreira's men take the knoll (12:45)", name_af="Ferreira se manne neem die koppie (12:45)")
    add("Polygon", crescent(0, 0, 160, 240, 60, 200), role="force", side="a", phase=4, name="Boers over the rim", name_af="Boere oor die rand")
    # phase 5: the rout down the southern slopes
    add("LineString", smooth([(0, -60), (120, -500), (380, -1100), (700, -1700)]), role="move", side="b", phase=5, name="Flight down the slopes", name_af="Vlug teen die hange af")
    add("Point", (-40, -90), role="label", phase=5, name="Colley killed", name_af="Colley gesneuwel")
    return F


# ---------------------------------------------------------------- Spioenkop, 23-24 January 1900
# After the Wikipedia article, Thorneycroft's report and Warren's despatch: the summit with its shallow trench on the
# crest, Aloe Knoll and Conical Hill to the east, Twin Peaks further east, Green Hill to the north-west, Boer guns on
# Tabanyama to the west, the Tugela to the south. Distances approximate.
def spioenkop():
    o = (29.5164, -28.65)
    F = []; add = lambda *a, **k: F.append(feat(o, *a, **k))
    add("Polygon", [(-5200, -4200), (4200, -4200), (4200, 2600), (-5200, 2600)], role="canvas")
    for gx in range(-5000, 4201, 1000): add("LineString", [(gx, -4200), (gx, 2600)], role="grid")
    for gy in range(-4000, 2601, 1000): add("LineString", [(-5200, gy), (4200, gy)], role="grid")
    add("LineString", smooth([(-5200, -3300), (-3000, -2800), (-1000, -3400), (1200, -3000), (4200, -3500)]), role="water", name="Tugela River", name_af="Tugelarivier")
    add("Point", (-4300, -3000), role="ford", name="Trichardt's Drift (approx.)", name_af="Trichardtsdrif (by benadering)")
    add("Polygon", smooth([(-700, -900), (200, -1100), (800, -500), (600, 400), (-200, 600), (-800, 100)], 2), role="hill", name="Spioenkop", name_af="Spioenkop")
    add("Polygon", smooth([(550, -150), (850, -200), (900, 100), (600, 150)], 1), role="hill", name="Aloe Knoll (approx.)", name_af="Aloe Knoll (by benadering)")
    add("Polygon", smooth([(1100, 600), (1500, 550), (1550, 900), (1150, 950)], 1), role="hill", name="Conical Hill (approx.)", name_af="Conical Hill (by benadering)")
    add("Polygon", smooth([(2300, -300), (3100, -350), (3150, 250), (2350, 300)], 1), role="hill", name="Twin Peaks (approx.)", name_af="Twin Peaks (by benadering)")
    add("Polygon", smooth([(-1700, 1000), (-1100, 950), (-1050, 1500), (-1650, 1550)], 1), role="hill", name="Green Hill (approx.)", name_af="Green Hill (by benadering)")
    add("Polygon", smooth([(-5000, -800), (-3600, -900), (-3500, 900), (-4900, 1000)], 1), role="hill", name="Tabanyama (Rangeworthy Heights)", name_af="Tabanyama (Rangeworthy-hoogtes)")
    for x, y in ((-3900, 200), (-4200, -300)): add("Point", (x, y), role="gun", side="a", name="")
    add("LineString", [(-150, 20), (-60, 60), (40, 50), (140, 10)], role="ridge", side="b", name="Shallow trench on the crest", name_af="Vlak loopgraaf op die kruin")
    # phase 1: climb in the mist from the south-west
    add("LineString", smooth([(-2600, -2800), (-1500, -2000), (-700, -1100), (-100, -100)]), role="move", side="b", phase=1, name="Night climb in the mist", name_af="Nagtelike klim in die mis")
    # phase 2: on the summit
    add("Polygon", [(-200, -60), (180, -60), (180, 60), (-200, 60)], role="force", side="b", phase=2, name="British on the summit", name_af="Britte op die kruin")
    # phase 3: the counter-attack and the guns
    add("LineString", smooth([(1300, 750), (900, 300), (700, 0)]), role="move", side="a", phase=3, name="Carolina commando takes Aloe Knoll and Conical Hill", name_af="Carolina-kommando neem Aloe Knoll en Conical Hill")
    add("LineString", smooth([(-400, 1600), (-200, 900), (-60, 150)]), role="move", side="a", phase=3, name="Pretoria commando storms the crest (about 300)", name_af="Pretoria-kommando bestorm die kruin (sowat 300)")
    add("LineString", [(700, 0), (150, 0)], role="fire", side="a", phase=3)
    for x, y in ((-3900, 200), (-4200, -300)): add("LineString", [(x, y), (-150, 0)], role="fire", side="a", phase=3)
    # phase 4: Twin Peaks
    add("LineString", smooth([(2000, -2900), (2500, -1600), (2700, -300)]), role="move", side="b", phase=4, name="King's Royal Rifle Corps storms Twin Peaks (17:00)", name_af="King's Royal Rifle Corps bestorm Twin Peaks (17:00)")
    # phase 5: withdrawals
    add("LineString", smooth([(0, -60), (-700, -1200), (-1800, -2300), (-2600, -2900)]), role="move", side="b", phase=5, name="British withdraw from the summit", name_af="Britte onttrek van die kruin")
    add("LineString", smooth([(2700, -300), (2500, -1600), (2000, -2900)]), role="move", side="b", phase=5, name="Riflemen recalled from Twin Peaks", name_af="Skutters van Twin Peaks teruggeroep")
    return F


# ---------------------------------------------------------------- Potchefstroom, 16 December 1880 - 21 March 1881
# The fort on its real site (artefacts.co.za: 26°43'02.80"S 27°05'09.34"E). Everything else after the sketch map in Julian
# Orford's article (Military History Journal Vol 5 No 2, 1980), which marks distances in yards from the fort with north to
# the right: Boer positions 300, 400, 500 and 700 yards out, the cemetery (loopholed wall) 365 yards, the gaol across the
# water furrow 350 yards, the landdrost's office and courthouse 800 yards. Directions read off the sketch, so approximate;
# the magazine 200 yards away (angloboerwar.com forum, after Orford). The sketch is not to scale and was not traced.
def potchefstroom():
    o = (27.085928, -26.717444)
    F = []; add = lambda *a, **k: F.append(feat(o, *a, **k))
    Y = 0.9144  # metres per yard
    def at(yds, brg):
        """x east, y north of the fort, from a distance in yards and a compass bearing."""
        return (yds * Y * math.sin(math.radians(brg)), yds * Y * math.cos(math.radians(brg)))
    add("Polygon", [(-900, -1000), (1100, -1000), (1100, 900), (-900, 900)], role="canvas")
    for gx in range(-800, 1101, 200): add("LineString", [(gx, -1000), (gx, 900)], role="grid")
    for gy in range(-1000, 901, 200): add("LineString", [(-900, gy), (1100, gy)], role="grid")
    add("Polygon", smooth([(-160, -140), (120, -170), (190, 40), (90, 190), (-150, 160), (-210, 10)], 2), role="hill", name="Low rise west of the town", name_af="Lae bult wes van die dorp")
    add("LineString", [(320, -700), (318, -250), (322, 150), (318, 650)], role="water", name="Water furrow", name_af="Watervoor")
    add("Point", (820, -60), role="label", name="Potchefstroom town", name_af="Dorp Potchefstroom")
    add("Point", (0, 620), role="label", name="Towards 'The Willows'", name_af="Na 'The Willows'")
    # town buildings
    gx, gy = 335, 15
    add("Polygon", [(gx - 14, gy - 9), (gx + 14, gy - 9), (gx + 14, gy + 9), (gx - 14, gy + 9)], role="laager", side="b", phase=2, name="Gaol (350 yards)", name_af="Tronk (350 tree)")
    add("Polygon", [(335 - 12, 240 - 8), (335 + 12, 240 - 8), (335 + 12, 240 + 8), (335 - 12, 240 + 8)], role="terrain", name="Pound", name_af="Skut")
    lx, ly = at(800, 114)
    add("Polygon", [(lx - 20, ly - 12), (lx + 20, ly - 12), (lx + 20, ly + 12), (lx - 20, ly + 12)], role="laager", side="b", phase=2, name="Landdrost's office and courthouse (800 yards)", name_af="Landdroskantoor en hofgebou (800 tree)")
    add("Point", (lx + 60, ly - 60), role="label", phase=2, name="Market Square", name_af="Markplein")
    cx, cy = at(365, 16.5)
    add("Polygon", [(cx - 25, cy - 25), (cx + 25, cy - 25), (cx + 25, cy + 25), (cx - 25, cy + 25)], role="terrain", name="Cemetery, loopholed wall (365 yards)", name_af="Begraafplaas, skietgatmuur (365 tree)")
    add("Polygon", [(185, 240), (209, 240), (209, 262), (185, 262)], role="terrain", name="Dr Poortman's house", name_af="Dr. Poortman se huis")
    mx, my = at(200, 350)
    add("Polygon", [(mx - 6, my - 6), (mx + 6, my - 6), (mx + 6, my + 6), (mx - 6, my + 6)], role="terrain", name="Powder magazine (about 200 yards)", name_af="Kruithuis (sowat 200 tree)")
    # phase 1: the troops arrive and the fort is begun, about 30 yards square, guns at the north-east corner
    add("LineString", smooth([(900, 880), (520, 520), (200, 200), (30, 30)]), role="move", side="b", phase=1, name="Troops from Pretoria (18 Nov)", name_af="Troepe uit Pretoria (18 Nov)")
    h = 30 * Y / 2
    add("Polygon", [(-h, -h), (h, -h), (h, h), (-h, h)], role="laager", side="b", phase=1, name="Earthwork begun, about 30 yards square (22 Nov)", name_af="Grondwal begin, sowat 30 tree in die vierkant (22 Nov)")
    for x, y in ((h + 6, h + 2), (h + 2, h + 8)): add("Point", (x, y), role="gun", side="b", phase=1, name="")
    # phase 2: Cronjé rides in to the printing press
    add("LineString", smooth([(1050, 850), (1000, 400), (900, 0), (lx + 120, ly + 40)]), role="move", side="a", phase=2, name="Cronjé's commando rides in (15 Dec)", name_af="Cronjé se kommando ry in (15 Des)")
    add("Point", (lx + 180, ly + 80), role="label", phase=2, name="Borrius's press", name_af="Borrius se drukpers")
    # phase 3: the first shots, fire from three sides, Poortman's house
    add("LineString", smooth([(-20, 5), (-180, 30), (-380, 40)]), role="move", side="b", phase=3, name="Mounted infantry patrol (Lindsell)", name_af="Berede infanterie-patrollie (Lindsell)")
    add("Polygon", crescent(-430, 40, 20, 55, 120, 240), role="force", side="a", phase=3, name="Burghers west of the town; Robbertse wounded", name_af="Burgers wes van die dorp; Robbertse gewond")
    add("Polygon", [(180, 230), (215, 230), (215, 270), (180, 270)], role="force", side="a", phase=3, name="Burghers in Dr Poortman's house", name_af="Burgers in dr. Poortman se huis")
    add("LineString", [(197, 251), (12, 12)], role="fire", side="a", phase=3)
    add("LineString", [(h + 6, h + 4), (190, 245)], role="fire", side="b", phase=3, name="Rundle's guns shell the house", name_af="Rundle se kanonne bestook die huis")
    add("LineString", smooth([(lx + 150, ly + 120), (lx + 60, ly + 40), (lx + 20, ly + 10)]), role="move", side="a", phase=3, name="Rush round the market square, broken after 20 minutes", name_af="Stormloop om die markplein, ná 20 minute gebreek")
    # phase 4: the town posts fall; the fort is cut down to 23 yards square
    add("Point", (lx, ly - 45), role="label", phase=4, name="Thatch fired; Clarke surrenders (18 Dec)", name_af="Grasdak aan die brand; Clarke gee oor (18 Des)")
    add("LineString", smooth([(gx - 15, gy), (200, 25), (60, 10), (12, 2)]), role="move", side="b", phase=4, name="Gaol garrison slips back at night", name_af="Tronkgarnisoen sluip snags terug")
    k = 23 * Y / 2
    add("Polygon", [(-k, -k), (k, -k), (k, k), (-k, k)], role="laager", side="b", phase=4, name="Fort cut down to about 23 yards square", name_af="Fort verklein tot sowat 23 tree in die vierkant")
    # Boer positions round the fort, at the distances on the sketch
    for yds, brg, nm, nm_af in ((300, 205, "Burghers (300 yards)", "Burgers (300 tree)"), (400, 152, "Burghers (400 yards)", "Burgers (400 tree)"),
                                (500, 309, "Burghers (500 yards)", "Burgers (500 tree)"), (700, 271, "Burghers (700 yards)", "Burgers (700 tree)"),
                                (420, 233, "Burghers (distance not marked)", "Burgers (afstand nie aangedui nie)")):
        x, y = at(yds, brg)
        r = yds * Y; ang = math.degrees(math.atan2(y, x)); span = math.degrees(70 / r)  # about 140 m of front
        add("Polygon", crescent(0, 0, r - 16, r + 16, ang - span, ang + span), role="force", side="a", phase=4, name=nm, name_af=nm_af)
    # phase 5: Ou Griet and the magazine raid
    wx, wy = at(700, 271)
    add("Point", (wx + 30, wy - 30), role="gun", side="a", phase=5, name="Ou Griet (exact position not recorded)", name_af="Ou Griet (presiese posisie nie aangeteken nie)")
    add("LineString", [(wx + 30, wy - 30), (-10, 0)], role="fire", side="a", phase=5)
    add("LineString", [(h + 4, h + 4), (wx + 40, wy - 20)], role="fire", side="b", phase=5, name="The 9-pounders silence it (1 Jan)", name_af="Die 9-ponders laat dit swyg (1 Jan)")
    for yds, brg in ((500, 309), (300, 205)):
        x, y = at(yds, brg)
        add("LineString", smooth([(x, y), (x * 0.6, y * 0.6), (x * 0.25, y * 0.25)]), role="move", side="a", phase=5, name="")
    add("LineString", smooth([(-4, h + 2), (mx + 6, my * 0.5), (mx, my - 8)]), role="move", side="b", phase=5, name="Rundle's raid on the magazine (3 Jan)", name_af="Rundle se strooptog op die kruithuis (3 Jan)")
    add("LineString", [(-2, h), (mx * 0.5, my * 0.5), (mx, my - 6)], role="ridge", side="b", phase=5, name="Trench to the magazine", name_af="Loopgraaf na die kruithuis")
    # phase 6: the long siege
    for yds, brg in ((300, 205), (400, 152), (500, 309), (700, 271)):
        x, y = at(yds, brg)
        add("LineString", [(x * 0.95, y * 0.95), (x * 0.08, y * 0.08)], role="fire", side="a", phase=6)
    add("Point", (-70, -60), role="label", phase=6, name="Wells, rain, fever: the sick isolated in the ditch", name_af="Putte, reën, koors: die siekes in die grag afgesonder")
    # phase 7: the meeting in the tent and the march out
    add("Point", (300, -130), role="label", phase=7, name="Tent: Winsloe meets Cronjé (19 Mar)", name_af="Tent: Winsloe ontmoet Cronjé (19 Mrt)")
    add("LineString", smooth([(0, -14), (80, -300), (200, -650), (330, -980)]), role="move", side="b", phase=7, name="Garrison marches out with the honours of war", name_af="Garnisoen marsjeer met krygseer uit")
    return F


def boomplaats():
    """Boomplaats, 29 August 1848. Schematic, after Wikipedia's account and Langham-Carter (MHJ 1969): the track to
    Bloemfontein runs north, low stony hills stand to the right (east) of it, the farmhouse lies by the track."""
    o = (25.649039, -29.848186)
    F = []; add = lambda *a, **k: F.append(feat(o, *a, **k))
    add("Polygon", [(-1600, -2400), (2200, -2400), (2200, 2100), (-1600, 2100)], role="canvas")
    for gx in range(-1400, 2201, 400): add("LineString", [(gx, -2400), (gx, 2100)], role="grid")
    for gy in range(-2400, 2101, 400): add("LineString", [(-1600, gy), (2200, gy)], role="grid")
    add("LineString", smooth([(-350, -2400), (-200, -1200), (-60, -200), (80, 800), (250, 2100)]), role="ridge", name="Track to Bloemfontein", name_af="Pad na Bloemfontein")
    hills = [((650, -450), "First hill", "Eerste heuwel"), ((760, 250), "", ""), ((900, 950), "", "")]
    for (hx, hy), nm, nm_af in hills:
        add("Polygon", smooth([(hx - 260, hy - 120), (hx - 40, hy - 230), (hx + 230, hy - 140), (hx + 260, hy + 90), (hx + 40, hy + 210), (hx - 220, hy + 140)], 2), role="hill", name=nm, name_af=nm_af)
    add("Polygon", smooth([(1300, 1300), (1900, 1150), (2150, 1700), (1700, 2050), (1250, 1850)], 2), role="hill", name="Higher ground behind", name_af="Hoër grond agter")
    add("Polygon", [(280, 1180), (340, 1180), (340, 1230), (280, 1230)], role="terrain", name="Boomplaats farmhouse", name_af="Boomplaats-plaashuis")
    add("Polygon", smooth([(360, 1120), (520, 1130), (540, 1300), (370, 1310)], 1), role="terrain", name="Orchard", name_af="Boord")
    add("Point", (-250, -2250), role="label", name="From Touwfontein, about 12 miles south", name_af="Van Touwfontein, sowat 12 myl suid")
    # phase 1: the column on the track; the burghers hidden on the hills
    add("Polygon", [(-330, -2100), (-230, -2100), (-190, -1500), (-290, -1500)], role="force", side="b", phase=1, name="Smith's column with wagons", name_af="Smith se kolonne met waens")
    for (hx, hy), _, _ in hills:
        add("Polygon", crescent(hx + 700, hy, 640, 700, 160, 200), role="force", side="a", phase=1, name="")
    add("Point", (1350, 250), role="label", phase=1, name="Burghers along the low hills", name_af="Burgers langs die lae heuwels")
    # phase 2: the reconnoitring party; a shot too soon
    add("LineString", smooth([(-230, -1450), (-150, -900), (-60, -350), (60, -200)]), role="move", side="b", phase=2, name="Reconnoitring party", name_af="Verkenningsgroep")
    add("LineString", [(440, -380), (80, -210)], role="fire", side="a", phase=2, name="One burgher fires too soon", name_af="Een burger skiet te gou")
    # phase 3: Smith deploys and the guns open
    add("Polygon", [(-90, 380), (90, 380), (110, 520), (-70, 520)], role="force", side="b", phase=3, name="Cape Mounted Rifles (left)", name_af="Cape Mounted Rifles (links)")
    add("Polygon", [(-20, -120), (160, -120), (170, 20), (-10, 20)], role="force", side="b", phase=3, name="45th (centre)", name_af="45ste (middel)")
    add("Polygon", [(20, -700), (200, -700), (210, -560), (30, -560)], role="force", side="b", phase=3, name="Rifle Brigade (right)", name_af="Rifle Brigade (regs)")
    add("Polygon", [(-330, -620), (-170, -620), (-160, -500), (-320, -500)], role="force", side="b", phase=3, name="91st (reserve)", name_af="91ste (reserwe)")
    add("Polygon", [(-420, -1050), (-260, -1050), (-240, -850), (-400, -850)], role="laager", side="b", phase=3, name="Wagons", name_af="Waens")
    for gx, gy in ((-120, -330), (-90, -300), (-60, -270)): add("Point", (gx, gy), role="gun", side="b", phase=3, name="")
    add("Point", (-330, -300), role="label", phase=3, name="Three guns (Lt Dynely)", name_af="Drie kanonne (lt. Dynely)")
    for (hx, hy), _, _ in hills: add("LineString", [(-90, -300), (hx - 80, hy)], role="fire", side="b", phase=3)
    # phase 4: the 45th pinned down; Murray falls on the first hill; the flank ride on the wagons
    add("LineString", smooth([(110, -630), (330, -560), (520, -480)]), role="move", side="b", phase=4, name="Rifle Brigade rush the first hill; Murray falls", name_af="Rifle Brigade bestorm die eerste heuwel; Murray val")
    add("LineString", [(560, 240), (170, -50)], role="fire", side="a", phase=4, name="Heavy fire pins the 45th", name_af="Swaar vuur pen die 45ste vas")
    add("LineString", smooth([(-250, -500), (-120, -250), (40, -100)]), role="move", side="b", phase=4, name="The 91st come up", name_af="Die 91ste kom by")
    add("LineString", smooth([(700, 1150), (100, 1300), (-700, 900), (-900, 100), (-650, -800), (-450, -950)]), role="move", side="a", phase=4, name="Burghers ride round the British left for the wagons", name_af="Burgers ry om die Britse linkerflank na die waens")
    add("LineString", smooth([(0, 450), (-350, 250), (-650, -150), (-760, -500)]), role="move", side="b", phase=4, name="Cape Mounted Rifles drive them off", name_af="Cape Mounted Rifles dryf hulle terug")
    # phase 5: ridge by ridge towards Winburg; the farmhouse a field hospital
    for (hx, hy), _, _ in hills:
        add("LineString", smooth([(hx + 120, hy), (hx + 600, hy + 500), (1650, 1700)]), role="move", side="a", phase=5, name="")
    add("Point", (1800, 1950), role="label", phase=5, name="Burghers fall back towards Winburg", name_af="Burgers val terug na Winburg")
    add("LineString", smooth([(100, -50), (450, 120), (700, 250)]), role="move", side="b", phase=5, name="British take the hills", name_af="Britte neem die heuwels")
    add("Point", (310, 1080), role="label", phase=5, name="Farmhouse becomes Dr Hall's field hospital", name_af="Plaashuis word dr. Hall se veldhospitaal")
    return F


# ---------------------------------------------------------------- Dwarsvlei, 11 July 1900
# Illustrative landscape only, from Shaw (Military History Journal, 1999)
# and Carruthers (Heritage Portal). No surveyed positions or measured routes.
def dwarsvlei():
    origin = (27.6187, -25.88108)
    specs = json.loads(r'''[["Polygon",[[-1500,-1250],[1500,-1250],[1500,1250],[-1500,1250]],{"role":"canvas","phase":0,"side":"none"}],["LineString",[[-1500,-1250],[-1500,1250]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-1250,-1250],[-1250,1250]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-1000,-1250],[-1000,1250]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-750,-1250],[-750,1250]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-500,-1250],[-500,1250]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-250,-1250],[-250,1250]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[0,-1250],[0,1250]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[250,-1250],[250,1250]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[500,-1250],[500,1250]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[750,-1250],[750,1250]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[1000,-1250],[1000,1250]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[1250,-1250],[1250,1250]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[1500,-1250],[1500,1250]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-1500,-1250],[1500,-1250]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-1500,-1000],[1500,-1000]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-1500,-750],[1500,-750]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-1500,-500],[1500,-500]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-1500,-250],[1500,-250]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-1500,0],[1500,0]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-1500,250],[1500,250]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-1500,500],[1500,500]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-1500,750],[1500,750]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-1500,1000],[1500,1000]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-1500,1250],[1500,1250]],{"role":"grid","phase":0,"side":"none"}],["Polygon",[[-1400,650],[-900,450],[-350,620],[150,500],[650,650],[1400,500],[1500,1250],[-1500,1250]],{"role":"hill","phase":0,"side":"none","name":"Witwatersberg ridge (schematic)","name_af":"Witwatersberg-rant (skematies)"}],["Polygon",[[-830,-260],[-600,-500],[-260,-480],[-150,-200],[-300,20],[-670,50]],{"role":"hill","phase":0,"side":"none","name":"Western kopje","name_af":"Westelike koppie"}],["Polygon",[[180,-480],[580,-500],[830,-230],[660,50],[300,30],[130,-190]],{"role":"hill","phase":0,"side":"none","name":"Eastern kopje","name_af":"Oostelike koppie"}],["Point",[0,140],{"role":"label","phase":0,"side":"none","name":"Open hollow","name_af":"Oop laagte"}],["Point",[-1050,950],{"role":"label","phase":0,"side":"none","name":"Towards Hekpoort and Rustenburg","name_af":"Na Hekpoort en Rustenburg"}],["Point",[-950,-1050],{"role":"label","phase":0,"side":"none","name":"Towards Krugersdorp","name_af":"Na Krugersdorp"}],["Point",[1000,1000],{"role":"label","phase":0,"side":"none","name":"Diagram not to scale","name_af":"Diagram nie volgens skaal nie"}],["Polygon",[[-1050,740],[-350,740],[-350,1000],[-1050,1000]],{"role":"force","phase":1,"side":"a","name":"Krugersdorp Commando (symbolic)","name_af":"Krugersdorp-kommando (simbolies)"}],["LineString",[[0,-1060],[0,-750],[0,-500]],{"role":"move","phase":2,"side":"b","name":"British relief column (general direction)","name_af":"Britse ontsettingskolonne (algemene rigting)"}],["Polygon",[[-320,-800],[320,-800],[320,-620],[-320,-620]],{"role":"force","phase":2,"side":"b","name":"British column (symbolic)","name_af":"Britse kolonne (simbolies)"}],["Point",[0,220],{"role":"label","phase":3,"side":"none","name":"Engagement at Dwarsvlei","name_af":"Geveg by Dwarsvlei"}],["Point",[0,360],{"role":"label","phase":4,"side":"none","name":"Artillery crews suffer losses","name_af":"Artilleriebemannings ly verliese"}],["Point",[-960,-350],{"role":"label","phase":5,"side":"none","name":"Gordon, Younger and MacKay","name_af":"Gordon, Younger en MacKay"}],["Point",[950,-700],{"role":"label","phase":6,"side":"none","name":"Relief operation interrupted","name_af":"Ontsettingsoperasie onderbreek"}],["Point",[900,300],{"role":"label","phase":7,"side":"none","name":"Prolonged fighting","name_af":"Uitgerekte gevegte"}],["Point",[-950,330],{"role":"label","phase":8,"side":"a","name":"Oosthuizen mortally wounded (symbolic)","name_af":"Oosthuizen dodelik gewond (simbolies)"}],["LineString",[[0,-500],[0,-780],[0,-1100]],{"role":"move","phase":9,"side":"b","name":"Return towards Krugersdorp (general direction)","name_af":"Terug na Krugersdorp (algemene rigting)"}],["Point",[900,-1030],{"role":"label","phase":9,"side":"none","name":"Both forces disengage","name_af":"Albei magte onttrek"}]]''')
    return [feat(origin, kind, points, **props) for kind, points, props in specs]


# Bethlehem: illustrative locality overview, not surveyed positions.
def bethlehem():
    origin = (28.30707, -28.23078)
    specs = json.loads(r'''[["Polygon",[[-4700,-6200],[4700,-6200],[4700,2300],[-4700,2300]],{"role":"canvas","phase":0,"side":"none"}],["LineString",[[-4000,-6200],[-4000,2300]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-3000,-6200],[-3000,2300]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-2000,-6200],[-2000,2300]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-1000,-6200],[-1000,2300]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[0,-6200],[0,2300]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[1000,-6200],[1000,2300]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[2000,-6200],[2000,2300]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[3000,-6200],[3000,2300]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[4000,-6200],[4000,2300]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-4700,-6000],[4700,-6000]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-4700,-5000],[4700,-5000]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-4700,-4000],[4700,-4000]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-4700,-3000],[4700,-3000]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-4700,-2000],[4700,-2000]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-4700,-1000],[4700,-1000]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-4700,0],[4700,0]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-4700,1000],[4700,1000]],{"role":"grid","phase":0,"side":"none"}],["LineString",[[-4700,2000],[4700,2000]],{"role":"grid","phase":0,"side":"none"}],["Polygon",[[-3159.786937183909,-5257.127599999912],[-2859.786937183909,-4407.127599999912],[-2159.786937183909,-4207.127599999912],[-1659.7869371839088,-4757.127599999912],[-1909.7869371839088,-5357.127599999912]],{"role":"hill","phase":0,"side":"none","name":"Wolhuterskop area (schematic)","name_af":"Wolhuterskop-gebied (skematies)"}],["Polygon",[[-3600,-1800],[-2500,-2400],[-1600,-1500],[-2200,-800],[-3500,-800]],{"role":"hill","phase":0,"side":"none","name":"Illustrative sandstone hills","name_af":"Illustratiewe sandsteenheuwels"}],["Point",[0,0],{"role":"label","phase":0,"side":"none","name":"Bethlehem (town reference)","name_af":"Bethlehem (dorpsverwysing)"}],["Point",[2800,1500],{"role":"label","phase":0,"side":"none","name":"Historical overview — not to scale","name_af":"Historiese oorsig — nie volgens skaal nie"}],["Point",[-3000,1100],{"role":"label","phase":1,"side":"none","name":"1. Free State campaign","name_af":"1. Vrystaatse veldtog"}],["Point",[-1600,200],{"role":"label","phase":2,"side":"none","name":"2. Fighting begins","name_af":"2. Geveg begin"}],["Point",[-3300,-2600],{"role":"label","phase":3,"side":"none","name":"3. First day's fighting","name_af":"3. Eerste dag se geveg"}],["Point",[700,650],{"role":"label","phase":4,"side":"none","name":"4. Bethlehem captured","name_af":"4. Bethlehem ingeneem"}],["Point",[1100,-3900],{"role":"label","phase":5,"side":"none","name":"5. Government relocates","name_af":"5. Regering verskuif"}],["Point",[2600,-5300],{"role":"label","phase":6,"side":"none","name":"6. Brandwater Basin aftermath","name_af":"6. Brandwaterkom-nadraai"}]]''')
    return [feat(origin, kind, points, **props) for kind, points, props in specs]


BATTLES = {"evt-1900-bethlehem": bethlehem, "evt-1900-dwarsvlei": dwarsvlei, "evt-1848-boomplaats": boomplaats, "evt-1880-siege-of-potchefstroom": potchefstroom, "evt-1836-vegkop": vegkop,"evt-1881-majuba": majuba, "evt-1900-spioenkop": spioenkop, "evt-1838-ncome": ncome, "evt-1806-blaauwberg": blaauwberg, "evt-1900-renosterkop": rhenosterkop, "evt-1900-helvetia": helvetia}


# Plans kept as data: scripts/battle-plans/<record id>.json holds {"origin": [lng, lat], "source_note": "...",
# "features": [[kind, points, props], ...]} with points in metres east and north of the origin, drawn with the same
# roles as above (canvas, grid, hill, ridge, water, donga, ford, force, move, fire, gun, label). River lines in these
# plans are taken from the atlas's own OpenStreetMap river cells (geo/hydro/cells); positions follow written accounts.
SPECS = ROOT / "scripts/battle-plans"


def from_spec(path):
    spec = json.loads(path.read_text())
    origin = tuple(spec["origin"])
    return [feat(origin, kind, [tuple(p) for p in pts] if kind != "Point" else tuple(pts), **props) for kind, pts, props in spec["features"]]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    plans = {rid: fn for rid, fn in BATTLES.items()}
    for path in sorted(SPECS.glob("*.json")) if SPECS.exists() else []:
        plans[path.stem] = (lambda p=path: from_spec(p))
    for rid, fn in plans.items():
        fc = {"type": "FeatureCollection", "features": fn()}
        (OUT / f"{rid}.geojson").write_text(json.dumps(fc, ensure_ascii=False, separators=(",", ":")) + "\n")
        print(rid, len(fc["features"]), "features")


if __name__ == "__main__":
    main()
