# The 3D model standard

*Owner, 18 Dec 2026: "standardise the 3D models … do not change or shy away from the look and feel of the Paardekraal monument, all monuments, statues and 3D builds must harness that level of detail and code."*

Every 3D model in the atlas is built the way `buildPaardekraal()` is built in `js/replicas.js`, and opens in the one atlas viewer (`js/replica-viewer.js`). Models that follow it: Paardekraal, Slangkop Lighthouse (rebuilt to this standard on 18 Dec), the National Women's Monument (18 Dec, from 15 owner photographs), the Castle of Good Hope (21 Dec, from 14 owner pictures and OpenStreetMap's outline), Vegkop, Slagtersnek, Fort Amiel, the Danie Theron Gedenksuil, the Voortrekker Monument and the laagers.

**Two kinds of model** (owner, 18 Dec 2026). Every monument and heritage site gets a **map model** from a researched spec line in `data/model-specs.json` (`docs/model-specs.md`; built automatically by `buildSpec()`), shown from its unveiling or building date. A **detailed model**, the kind this page describes, is built only from the owner's own high-resolution photographs; `docs/queue/photos-needed.md` lists what to photograph. A detailed model replaces the map model with the same id.

## How a model is made

1. **One builder function** in `js/replicas.js`, named `buildPlaceName({ viewer = false } = {})`. It returns `root` for the map, or `{ group: root, parts: { building, inside, site, beam } }` for the viewer. It also sets `root.userData.site = site` (the grounds hide on the map when zoomed out).
2. **Four groups.** `building` is the structure. `inside` is what "Cut away" shows: interiors, stairs, chambers. `site` is the grounds ("Grounds" toggle). `beam` is a special effect: the Voortrekker Monument's sunbeam, the lighthouse's light. `inside` and `beam` start hidden.
3. **Real metres**, y up, x east, z south. When the true bearing of the front is known, build it facing that way (the Women's Monument's stair faces north, −z); otherwise put the entrance at +z and say the orientation is approximate. Use published dimensions where they exist (state them in a comment). Estimates from photographs are allowed and must be said: in a comment, in the model's `facts`, and in the viewer's `note`.
4. **Materials** come from `mat(color, extra)`: `MeshStandardMaterial` with roughness ≈ 0.9 for stone, paint and earth. Use metalness only for metal (bronze, iron, brass), and transparency for glass.
5. **Surfaces are drawn, not flat.** Masonry, painted iron, concrete, veld and sand get a canvas texture via `canvasTex(key, size, draw)`, using the helpers `speckle()` (weathered grain) and `blocks()` (coursed stone), as in Paardekraal's ashlar and veld. Flat faces go through `mesh(geo, mat, x, y, z, s)` so textures tile at real scale.
6. **Detail in relief.** Model what the eye reads: mouldings, cornices, corbels, railings with their ornaments, bars, bolts and seams, steps, inscriptions (the real text when the owner's photographs show it legibly, drawn on a canvas; otherwise engraved lines, never invented text), bronze figures and reliefs (swept and lofted forms, patina in vertex colours, as in the Women's Monument and Vegkop), the cairn or rocks around it. Many small parts are merged per material so the map draws them in a few calls. Repeated parts (ribs, steps, rails) use `T.InstancedMesh` or loops.
7. **Seeded randomness** only: `rng(seed)` for rocks and weathering, so the model is the same every time.
8. **Grounds are interpretive.** Use the immediate setting (rocks, veld, walls, paths) and keep it modest. Never invent buildings that aren't documented.

## Registering it

- **`MODELS` in `js/replicas.js`:** `{ id, lng, lat, radius, from: year (decimal), build, title, title_af, facts: [[en, af, sourceUrl]] }`. The id is the site record's id, or the point of interest's Wikidata id.
- **`buildViewerModel(id)`:** one line returning `{ T, ...buildPlaceName({ viewer: true }) }`.
- **`VIEWERS` in `js/replica-viewer.js`:** `{ title, title_af, note, note_af, sources: [[label, url]], cleanModel: true, exteriorOnly: true|false, beamLabel?, hotspots: [] }`. Add the camera presets (`home`, `front`, `aerial`) for the id.
- Link it from its card: a site record gets the "3D" button automatically; a place story uses `"replica": {"viewer": "<id>"}`.

## Never

- No separate page or renderer for a model (that's why Slangkop looked different).
- No photographs of people, and no figures that copy a real person's likeness unless it's a public monument's statue.
- No copied or traced 3D files, plans or maps (atlas rule). Build from published dimensions and photographs.

## Check before publishing

Open the model in the viewer (Front, Aerial, Cut away, Grounds) and on the map at its place and year. Run `node scripts/validate-data.mjs`, `node scripts/test-engine.mjs` and `python3 scripts/check-overlaps.py`.
