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


BATTLES = {"evt-1838-ncome": ncome}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for rid, fn in BATTLES.items():
        fc = {"type": "FeatureCollection", "features": fn()}
        (OUT / f"{rid}.geojson").write_text(json.dumps(fc, ensure_ascii=False, separators=(",", ":")) + "\n")
        print(rid, len(fc["features"]), "features")


if __name__ == "__main__":
    main()
