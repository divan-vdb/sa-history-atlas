# 3D model specs: a map model for every monument and heritage site

*Owner, 18 Dec 2026: "The reconstruction of monuments, land sites, heritage sites must be dealt with 2-fold: an actual mini 3D model showing up on the actual map timeline that aligns with the erection and unveiling and built date of each monument placed accurately in a geographical fashion, and also each monument must exist in an isolate instance but will only be built once I provide high resolution images and various angles of details, plaques and surrounds."*

## The two folds

| | **1. Map model** | **2. Detailed model** ("Explore the 3D model") |
|---|---|---|
| What | A small model in the atlas style, at the monument's true position, shown from its unveiling or building date (and hidden after it was removed, if it was). | A full reconstruction in the Paardekraal standard, opened in the viewer, with numbered features and sources. |
| Built from | One **spec line** in `data/model-specs.json`: type, size, material, dates, position and facing, with sources. `js/replicas.js` (`buildSpec`) turns every valid line into a map model automatically. | The owner's own high-resolution photographs: all sides, plaques and inscriptions straight on, figures and reliefs close up, and the surroundings. |
| Who | ChatGPT or Claude, one batch at a time (`docs/queue`, kind `models`). Research and data only, no code. | Claude only, following `docs/3d-model-standard.md`, when the photographs arrive. |
| List | `docs/queue/models-NNN.md` | `docs/queue/photos-needed.md`: every monument with a map model, what to photograph and whether the detailed model is built. |

A hand-built model always wins over its spec: the spec stays in the file as the record of the research, and the map shows the hand-built one.

## One spec line

One JSON object per line in `data/model-specs.json`, in the order the batches are done. Example (shape only, not a real spec):

```json
{"id":"site-example-monument","name":"Example Monument","name_af":"Voorbeeldmonument","type":"obelisk","lng":26.20836,"lat":-29.14160,"loc_precision":"exact","facing_deg":0,"built":"1912","unveiled":"1913-12-16","height_m":36.5,"width_m":3.9,"material":"sandstone","detail":"awaiting-photos","photo_needs":["front with the inscription","each side","the plaques close up","the bronze group from three angles","an aerial or high view of the grounds"],"notes":"Width measured from a frontal photograph against the published height.","notes_af":"Breedte uit 'n foto van voor teen die gepubliseerde hoogte gemeet.","sources":["https://…","https://…"]}
```

| Field | Required | What to put |
|---|---|---|
| `id` | yes | The item's key without its prefix: a site record id (`site-…`) for `site:` items, the Wikidata id (`Q…`) or coastal light id (`light-…`, from `data/lighthouses.json`) for `poi:` items. |
| `name`, `name_af` | yes | The monument's name in English and Afrikaans (the official Afrikaans name where there is one). |
| `type` | yes | One of: `obelisk`, `column`, `statue`, `bust`, `equestrian`, `cross`, `cairn`, `wall`, `arch`, `tower`, `blockhouse`, `fort`, `church`, `house`, `building`, `lighthouse`, `tablet`, `grave`, `gateway`, `bridge`, `sculpture`, `dam` (a dam wall), `ruin` (stone walls of an old settlement), `shelter` (a rock shelter or cave), `laager` (a ring of wagons: `width_m` is the ring's diameter, `wagons` the number, `centre: "cairn"` for a cairn inside), `tree` (a heritage tree), `pit` (an open pit or mine: `depth_below_m`), `pyramid` (a four-sided stone pyramid). Pick what it looks like, not what it commemorates. A statue on a tall pedestal is `statue`; a plaque on a low stone is `tablet`; a cemetery is `grave`; a museum in an old house is `house`. |
| `lng`, `lat` | yes | The object itself, to 5 decimals (about 1 m), from the best source: OpenStreetMap, SAHRIS, the official site or Wikidata. For a site record, start from its `loc`. If you correct it, say why in `notes`. |
| `loc_precision` | yes | `exact` (the object itself) or `approx` (only the area is known). |
| `facing_deg` | no | The compass bearing the front faces: 0 north, 90 east, 180 south, 270 west, from aerial imagery or a photograph with a known view. Leave it out if you can't tell. |
| `built`, `unveiled` | one of them | `YYYY`, `YYYY-MM` or `YYYY-MM-DD`. The map model appears from `unveiled`, or from `built` when there was no unveiling. Never guess a day. |
| `known_by` | only instead of `built` and `unveiled` | When no building or unveiling date can be found but a source documents the object (a photograph, a survey, an inventory), its date. The map shows it from then and says the building date is not yet known. |
| `removed` | no | When it was taken down or demolished; the map model disappears from that date. If it was moved, use the current place and explain in `notes`. |
| `height_m` | yes | Overall height in metres, including the pedestal. Use a published figure; if none, estimate from a photograph against something of known size (a door 2.1 m, a step 0.17 m, a person 1.7 m) and say so in `notes`. |
| `width_m`, `depth_m` | no | Footprint in metres (width across the front). |
| `pedestal_m` | no | For statues, busts and equestrian statues: the pedestal's height. |
| `material` | yes | The main material: `sandstone`, `granite`, `marble`, `bronze`, `brick`, `concrete`, `whitewash`, `stone` (rubble or field stone), `iron`, `steel`, `wood`. |
| `trim`, `roof`, `figure_material`, `ground` | no | The same list plus `thatch`, `tile`, `slate`, `paving`: mouldings and steps, the roof, the figure, and the ground around it. |
| `figure` | no | `man` or `woman`, for a statue's figure. The map model's figure is a generic shape, never a likeness. |
| `shape`, `style`, `tower`, `bands`, `spans`, `graves`, `wagons`, `centre`, `depth_below_m` | no | `shape: "round"` for a round tower; `tower: false` for a church without a tower; `style: "cape-dutch"` for a gabled Cape Dutch house or church; `bands` for a striped lighthouse; `spans` for a bridge; `graves` for the number of headstones (at most 80 are drawn); `wagons` and `centre` for a laager; `depth_below_m` for a pit. |
| `band_material`, `arch`, `arch_rise_m`, `pylon_m` | no | `band_material` colours a lighthouse's bands (`brick` reads red, `iron` dark, default `brick`); for a bridge, `arch: "below"` for a deck arch (the arch springs from the ground under the deck, e.g. Bloukrans), `arch: "above"` with `arch_rise_m` for an arch over the road with hangers (e.g. the C. H. Mitchell Bridge), `pylon_m` for a cable-stayed bridge's pylon height above the deck. |
| `detail` | yes | `awaiting-photos` for every new spec. Claude changes it to `photos-received` and then `built`. |
| `photo_needs` | no, but please | What the owner should photograph for the detailed model, in short phrases: each face, every plaque and inscription, the figures, reliefs, railings, the surroundings. |
| `notes`, `notes_af` | no | What was estimated and how; at most 400 characters each. |
| `sources` | yes | The https pages that support the dimensions, dates and position, best first. At least one Tier A (official, heritage register, academic, primary) where possible. |

## Research, in order

1. Start from the fact sheet `docs/queue/packets/<batch>.json`: the atlas record or point of interest, Wikidata's height, material, makers and dates, and a link to a reference picture.
2. Confirm the dates and the position in a second source: SAHRIS (`sahris.org.za`), the Artefacts register (`artefacts.co.za`), the official site, a municipal heritage list, a newspaper report of the unveiling, a SAHO page (links and facts only).
3. Measure: a published height first; otherwise estimate from a photograph and say so. Reference pictures are for measuring only: never copy, trace, upload or show them.
4. A memorial whose shape is not described anywhere you can read is drawn as a `tablet` (a plain memorial stone) with a note saying the form is not yet known; the owner's photographs correct it. If nothing can be sourced, skip the item with the reason on the batch line (`skipped`). Never invent a size, date or position.
5. Skip, with the reason, anything that is not a built structure or a site with one: an ecoregion, a nature reserve without a monument or building, a whole town. The batch lists come from broad Wikidata classes and a few of these slip in.

## Checks

`node scripts/validate-data.mjs` checks every line: known type and materials, coordinates inside South Africa, Lesotho and Eswatini, dates in the right form and order, sizes in metres, sources as https addresses, and that a `site-…` id exists. It warns when a spec is more than 500 m from its site record. Claude then looks at new map models on the map at their place and year.
