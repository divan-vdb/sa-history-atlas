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


BATTLES = {"evt-1838-ncome": ncome, "evt-1806-blaauwberg": blaauwberg}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for rid, fn in BATTLES.items():
        fc = {"type": "FeatureCollection", "features": fn()}
        (OUT / f"{rid}.geojson").write_text(json.dumps(fc, ensure_ascii=False, separators=(",", ":")) + "\n")
        print(rid, len(fc["features"]), "features")


if __name__ == "__main__":
    main()
