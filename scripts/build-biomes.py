#!/usr/bin/env python3
"""Build geo/biomes.geojson: real biome boundaries for the board's texture.

Source: RESOLVE Ecoregions 2017 (Dinerstein et al. 2017, CC BY 4.0), clipped to southern Africa by
.github/workflows/fetch-ecoregions.yml (branch `ecoregions-raw`). Each ecoregion is assigned to one
of the board's ten biome colours (js/board.js, BIOMES), dissolved, clipped to the board (South Africa,
Lesotho, Eswatini) plus a small margin, and simplified.

Ecoregions are not the same classification as SANBI's National Vegetation Map biomes; they are the
best openly licensed boundaries available. If SANBI grants permission to use VEGMAP 2018, its biome
layer replaces this file (same property: `biome`).

Usage: python3 scripts/build-biomes.py <ecoregions-southern-africa.geojson> [geo/biomes.geojson]
"""
import json, sys, importlib.util
from pathlib import Path
from shapely.geometry import shape, mapping
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("cl", ROOT / "scripts/check-locations.py")
cl = importlib.util.module_from_spec(spec); spec.loader.exec_module(cl)

ECO_TO_BIOME = {
 "Namib Desert": "desert", "Kaokoveld desert": "desert",
 "Succulent Karoo xeric shrublands": "succulent-karoo", "Namaqualand-Richtersveld steppe": "succulent-karoo",
 "Nama Karoo shrublands": "nama-karoo", "Gariep Karoo": "nama-karoo",
 "Fynbos shrubland": "fynbos", "Renosterveld shrubland": "fynbos",
 "Albany thickets": "albany-thicket",
 "Highveld grasslands": "grassland", "Drakensberg grasslands": "grassland",
 "Kalahari xeric savanna": "savanna-arid", "Kalahari Acacia woodlands": "savanna-arid", "Namibian savanna woodlands": "savanna-arid",
 "Central bushveld": "savanna", "Limpopo lowveld": "savanna", "Drakensberg Escarpment savanna and thicket": "savanna",
 "Zambezian mopane woodlands": "savanna", "Zambezian-Limpopo mixed woodlands": "savanna",
 "Kwazulu Natal-Cape coastal forests": "coastal-belt", "Maputaland coastal forests and woodlands": "coastal-belt",
 "Southern Africa mangroves": "coastal-belt",
 "Knysna-Amatole montane forests": "forest",
}


def main():
    src = sys.argv[1]
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "geo/biomes.geojson"
    topo = json.load(open(ROOT / "geo/base.topo.json"))
    board = unary_union([shape(f["geometry"]) for f in cl.topo_features(topo, "board")]).buffer(0.25)
    groups = {}
    for f in json.load(open(src))["features"]:
        g = shape(f["geometry"])
        if not g.is_valid: g = g.buffer(0)
        if not g.intersects(board): continue
        biome = ECO_TO_BIOME.get(f["properties"]["ECO_NAME"], "savanna")
        groups.setdefault(biome, []).append(g.intersection(board))
    feats = []
    for biome, gs in sorted(groups.items()):
        g = unary_union(gs).simplify(0.02, preserve_topology=True)
        g = g.buffer(0)
        geo = json.loads(json.dumps(mapping(g)), parse_float=lambda x: round(float(x), 3))
        feats.append({"type": "Feature", "properties": {"biome": biome}, "geometry": geo})
    out.write_text(json.dumps({"type": "FeatureCollection",
                               "source": "RESOLVE Ecoregions 2017 (Dinerstein et al. 2017, BioScience 67:534-545), CC BY 4.0",
                               "features": feats}, separators=(",", ":")) + "\n")
    print(f"{len(feats)} biomes -> {out} ({out.stat().st_size // 1024} KB):", ", ".join(sorted(groups)))


if __name__ == "__main__":
    main()
