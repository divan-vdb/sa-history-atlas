# SA History Atlas: Progress Log
*Update at the end of every session. Newest entries first.*

## Status

| S | Session | Status | Date | Notes |
|---|---------|--------|------|-------|
| 0 | Plan | ✅ done | 2026-12-03 | Plan, inventory, log; first fact-checks |
| 1 | Foundation | ✅ done (live on GitHub Pages) | 2026-12-03 | Engine, 27 seed records, schema, CI, **board look (D17)**. Live at divan-vdb.github.io/sa-history-atlas |
| 1b | Registers + owner's named topics (D18–D21) | 🔄 in progress | 2026-12-03 | Register scan running on GitHub; 28 new records (people, diamonds, currency, fossils, dams, N1); viewer-driven animation (D20); 5 new categories (D21); **owner requests register `04-owner-requests.md`** |
| 1c | Cinematic redesign, battle plans, points of interest (D24–D26) | 🔄 first pass live | 2026-12-04 | In-game look, wider dossier, red timeline handle, emblem pins, ambient sound (off by default), credits and Contribute; battle plans for Blood River/Ncome and Blaauwberg; 1,535 points of interest in every province; open-licence images |
| 1d | Re-plan v3 + first pieces of the bigger build (D27–D38) | 🔄 in progress | 2026-12-04 | Master plan v3 (tracks A–F). Built: plainer type, full month names, calendar of days, storylines (Chris Hani), sea and currents, ships of 1652, Laingsburg flood with depth gauge, town outlines 1975–2020, town cards, mountains, foliage, facts, cemeteries. Pipelines running: SAHO, Wikipedia text |
| 1e | Owner's two lists of "untold" stories checked; Project Coast; Support button | ✅ live | 2026-12-04 | 28 new records checked against sources, with corrections on the cards where popular versions are wrong; Project Coast from the UNIDIR study; 16 town facts; field notes can be marked as claims; Support button ready, waiting for the owner's payment link |
| 1f | Storyline controls, categories widget, insight boxes, battle simulation; SAHO places; 7 battles | ✅ live | 2026-12-04 | Back/Forward for storylines (bright red); categories pop-up at top left; on-map insight box for opened markers; Play the battle (Ncome, Blaauwberg); 800 SAHO places + 259 town links; Boomplaats, Bronkhorstspruit, Majuba, Chieveley, Colenso, Spioenkop, Leliefontein |
| 1g | Sharp map at every zoom; 3D replicas; the real Big Hole; a much deeper VOC and Boer era | ✅ live | 2026-12-04 | Close-up textures that never blur; 3D replicas of the Big Hole (a 175 m pit on its real outline), Voortrekker Monument and laager, Union Buildings, Castle, Women's Monument, Paardekraal, Fort Harlech; 50 new records and two storylines (VOC Cape, Great Trek); three pins moved onto the real landmarks |
| 2 | Art direction & era skins | ⬜ | | Now builds on the board look (D17) and the war-table theme (D24) |
| 3–23 | (see plan §10) | ⬜ | | |

**Repo:** `divan-vdb/sa-history-atlas` · latest commit on `main`: see `git log` (S1b batch 1 = `63a8ba2`) · raw elevation tiles on branch `terrain-raw` · register scan output on branch `registers-raw` (when the scan finishes) · **Live site:** `https://divan-vdb.github.io/sa-history-atlas/` (switched on by the owner, 4 Dec 2026)

---

## Before Session 2 (owner)
1. ~~Switch on GitHub Pages~~ Done by the owner on 4 Dec 2026; every push to `main` now redeploys the site.
2. **SANBI vegetation map (optional, by email).** SANBI's terms for VEGMAP 2018 forbid redistributing it on a website without prior permission, so it cannot be taken from their online viewers. Email Vegmap@sanbi.org.za to ask (Claude drafted the email on 4 Dec). Until then the board uses RESOLVE Ecoregions 2017 (CC BY 4.0), see D23.
3. ~~Confirm the order~~ Owner (3 Dec): order is not important as long as everything is logged. S1b runs now; every request is tracked in `04-owner-requests.md`.
4. Open the live site on phone and desktop and note anything that feels wrong.
5. Optional for S2: any fonts, paper textures or reference images you like for the era skins.
6. ~~Notify SAHO~~ Done by the owner on 4 Dec 2026 (letter sent to SAHO).
7. **Donations (optional).** To switch on the "Support the atlas" button, open an account with a payment provider that pays into your own bank account (for example a PayFast individual account, or GitHub Sponsors, which supports South Africa), create a donation or payment link there, and send Claude the link (never bank details). It goes into `DONATE_URL` in `js/config.js`. Since SAHO's material is licensed NonCommercial, mention the donate button to SAHO when you next write to them.

## Before Session 4 (owner)
Download these free Quaternius packs (glTF versions) and attach them in chat, or put them in a folder connected to this chat: **Universal Base Characters**, **Universal Animation Library**, and any outfit or prop packs you like. Attach any of your own models, images or sounds whenever you want.

---

## Decision log
- 2026-12-04 (S1d, owner): **D27–D38 · Re-plan for a much bigger build** (owner, 10:31: "this is a much much bigger build than initially anticipated, please re-plan it"). Master plan v3: plainer type (D27), calendar of days (D28), storylines and connections (D29), the ocean and ships (D30), water through time and floods with a depth gauge (D31), towns as shapes (D32), mountains (D33), foliage (D34), content tiers: records / index entries / registers (D35), SAHO as a source under its licence (D36), "did you know" facts (D37), every battle (D38). The roadmap is now six tracks (A world map, B time and connections, C pipelines, D researched records by era, E presentation, F finish) that run side by side. See `01-master-plan.md`.
- 2026-12-04 (S1c, owner): **D26 · Points of interest and images from open libraries.** "Each province needs multiple points of interest … I don't want to manually add all the photos." (1) A Wikidata fetch run on GitHub (`fetch-poi.yml` → branch `poi-raw`; built by `scripts/build-poi.py`) finds battles, massacres, disasters, shipwrecks, archaeological sites, caves, forts, mines, monuments, museums, churches and missions, prisons, universities, stadiums, lighthouses, dams, bridges, nature areas, historic buildings and declared heritage sites inside the board: **1,535 points** (Western Cape 335, Gauteng 313, KwaZulu-Natal 206, Eastern Cape 194, Northern Cape 88, Mpumalanga 85, Free State 83, Limpopo 82, North West 59, Lesotho 24, Eswatini 21). They show as small diamonds from zoom 6.3, from their year (nature, caves and archaeology always; undated points from 1950). Each card carries the Wikipedia summary in English and, where it exists, Afrikaans (credited, CC BY-SA), a **"not yet verified" badge** (D7: Wikipedia is a starting map) and a link to propose it as a full record. Points that duplicate a record are dropped. (2) **Images come only from Wikimedia Commons** under free licences (public domain, CC0, CC BY, CC BY-SA), linked rather than copied, with author and licence shown under each. 761 points and 12 records have one. Britannica and Wêreldspektrum are copyrighted and are not used. (3) **No pictures of people** (the site's rule since S0): files whose Commons "depicts" is a human, portrait categories, or a file name matching a person record are skipped; Sharpeville carries no image (sensitive). People keep their illustrated tokens.
- 2026-12-04 (S1c, owner): **D25 · Battle plans.** "A strategic layout on that area, order of events … where were the Afrikaners, where were the Zulus advancing from … day or night attack, casualties on both sides, how long it lasted, the weather, the main reason for this war, were there negotiations first, who was on which side of the river. Don't show contested, just show estimated." A battle record can carry a `battle` block (schema and validator): sides with commanders, strength, losses and positions; time of day, duration, weather, terrain, cause and negotiations, each sourced; and numbered phases. Opening it shows the **Battle plan** in the dossier, and *Enter the battlefield* draws a tactical overlay on the map (`geo/battles/<id>.geojson`, from `scripts/build-battles.py`): river, donga, laager or lines, guns, the forces of each side in their colour, movement arrows and fire, phase by phase with the camera framing each step (the viewer steps; nothing plays by itself, D19). Unit shapes and arrows are schematic and the panel says so. Figures that sources dispute are shown as **"est." with a range**, and the differences are kept in the collapsed *Sources & notes* footer instead of a "contested" label. First two: **Blood River/Ncome (1838)** and **Blaauwberg (1806)**; the template takes any battle.
- 2026-12-04 (S1c, owner): **D24 · In-game look.** After the owner's mockups (quest select, character and area-map screens): a dark leather-and-gilt "war table" theme; Cinzel, Cinzel Decorative and EB Garamond (SIL OFL, self-hosted); the dossier is **wider** (460–640 px, 36% of the screen) with a hero header, stat tiles, people tokens and the sources moved to a small collapsible footer; **category colours** made distinct and each pin carries its category emblem (21 hand-drawn icons); the **timeline handle is a red gem-and-needle** marker; HUD corner brackets and an era banner over the map; a callout plate with a leader line on the selected pin; **ambient sound** (wind, birds, a low drone, drums on the battlefield, soft clicks) synthesised in the browser, **off until the viewer turns it on**. Status labels in plain words: Verified · Estimates · Being checked · Claim. The About panel credits **"Created by D. van den Berg"** and says the atlas is built from open-source data and information from many sources; a new **Contribute** dialog explains how to suggest factual changes through GitHub issues and pull requests.
- 2026-12-04 (S1b, owner): **D23 · Biome texture from open data.** The owner offered SANBI's online viewers (2018 Vegetation Map, Strategic Water Source Areas). Their metadata says the data "may not be reproduced by any means, nor redistributed via web site or ftp site, without prior permission", so nothing is extracted from those viewers. The board texture now follows **RESOLVE Ecoregions 2017** (Dinerstein et al. 2017, CC BY 4.0), each ecoregion assigned to one of the board's ten biome colours (`scripts/build-biomes.py` → `geo/biomes.geojson`; fetched by `.github/workflows/fetch-ecoregions.yml`). Ecoregions are not SANBI's classification; if SANBI grants permission, VEGMAP 2018's biome layer replaces the file (same `biome` property). The hand-placed anchors in `js/board.js` remain only as a fallback.
- 2026-12-04 (S1b, owner): **D22 · Zoom shows more detail; the whole country first.** "South Africa map as whole visible; as a person zooms in on cursor or marker provinces show, and towns, cities etc." (1) The atlas opens with the whole board fitted on screen at the diorama tilt (computed from the board's outline, so it works on phones), clear of an open panel; a ⌂ button returns to it. (2) Province borders and names fade in as the viewer zooms in and fade out at town level. (3) A **towns and cities layer** (`geo/places.geojson`, 1,614 places from Wikidata, with Natural Earth for neighbouring countries): national capitals and the biggest cities are always labelled; other cities from zoom 5.2, towns from 6.2/7.1/8.0, villages from 9.0. (4) **A town appears from its founding year, under the name it had then** (Wikidata inception dates as a starting map, D7; renames after Wikipedia's list, e.g. Port Elizabeth → Gqeberha 2021, Pietersburg → Polokwane 2005, Lourenço Marques → Maputo 1976). Towns with no recorded founding year appear only from 1950, so a town is never shown before it existed; each moves to its true year when its date is checked. (5) Scroll, pinch and double-click zoom where the viewer points; double-clicking a pin zooms in on that pin. All of this is viewer-driven (D19).
- 2026-12-03 (S1b, owner): **D21 · Categories.** Five new filterable categories: *Infrastructure: roads, rail, dams & power* (split out of Monuments), *Discoveries, science & inventions*, *Fauna, flora & conservation*, *Sport & sporting heroes*, *Crime, justice & punishment*. Relabelled: *Warfare: wars & battles*, *Politics, leaders & government*, *Monuments & landmarks*. Preferences now store the categories a viewer has hidden, so new categories appear for returning viewers. *Plan §9 updated.*
- 2026-12-03 (S1b, owner): **D20 · Viewer-driven animation.** "As the viewer scrolls the elements can very well animate when triggered, building of dams to animate water etc." Records may carry an `anim` block: `fill` (a dam's reservoir spreads up the valley from the wall between two dates) or `draw` (a route draws itself along its course between two dates). Crossing an event while scrubbing or playing makes it flash, styled by category (wars: double red ring; discoveries: triple ring; others: one ring in the category colour); jumps of more than 25 years (era chips, links) do not flash, and at most six flash at once. Animations are illustrations, and each record's panel says so ("How it moves on the map"). Geometry in `geo/anim.geojson`, built by `scripts/build-anim.py` from Natural Earth. `prefers-reduced-motion` turns the flashes and pulses off. *Plan §6.3 added.*
- 2026-12-03 (S1b, owner): **D19 · The viewer is always in control.** "Map must not auto play, must just give viewer full control." The atlas opens paused; the timeline plays only when the viewer presses Play; the camera never flies on its own (no automatic flyovers on era changes; tours start only when the viewer starts them); ceremony pulses run for about four seconds after the viewer arrives and then hold still instead of looping. *Plan §6, §12.5 updated.*
- 2026-12-03 (S1, owner): **D17 · Board look.** The map is a game-board diorama, like the owner's sample image (`Isomatric_sample.png`, 3 Dec 2026): South Africa, Lesotho and Eswatini as a raised slab with earth walls, tilted camera, top surface textured by biome (true to South Africa), real mountain relief, all nine provinces shown, teardrop pins. Built in code (D11): biome texture in `js/board.js`, relief from Terrain Tiles (SRTM/GMTED/ETOPO1) in `geo/terrain/` (zoom 3–8, flattened outside the board), walls drawn as screen-shifted copies of the outline. Biome colours currently come from ~50 anchor points following SANBI's biome extents; **swap in the SANBI biome layer when the owner supplies it.** Today's provinces are drawn as a reference layer at every date until S7 adds historical borders. Plan §12.1's per-era map styles now act as tints and paper effects over this board (S2), not as separate map designs. *Fold into plan §1 and §12 at the next plan revision.*
- 2026-12-03 (S1, owner): **D18 · Complete coverage.** "If I mean everything needs to be added I mean it. From Sarah Baartman to J.G. Strijdom." The atlas aims for every person and every topic in South African history, not a curated sample. Approach: (1) a **people register** and a **topic register** built from Wikipedia's lists and categories of South African people, events, places and laws (Wikipedia as a starting map only, per D7), stored in the repo with a status per entry (listed → researched → verified → on the map); (2) data sessions are sized by the register and split into a/b/c… as needed, instead of ~60–90 hand-picked records; (3) every person still needs Tier-A verification before their card says "verified". Proposed: a new **S1b · Registers** session to build both registers before or alongside S2. *Fold into plan §2 and §10 at the next plan revision.*
- 2026-12-03 (S1): **MapLibre GL JS 6.20.0** is ES-module only; vendored as `maplibre-gl.mjs` + `maplibre-gl-worker.mjs` side by side (the worker is loaded relative to the module). D3 7.9.0 and topojson-client 3.1.0 vendored as UMD globals. Versions in `vendor/VERSIONS.md`.
- 2026-12-03 (S1): **Data conventions.** One JSON array per file, one record per line; `data/index.json` lists the files. Deep-past dates are astronomical years (`"-71000"`), shown as "years ago" counted from 2000 CE. English fields at top level, Afrikaans in `i18n.af` (top level) and `*_af` twins (nested). Discrepancies are structured: `{field, field_af, values:[{value, value_af, src}], note}`. Figures and field notes can carry their own `status`.
- 2026-12-03 (S1): **Accuracy rules are enforced by the validator**: `status: "verified"` needs ≥2 sources incl. one Tier A; a figure without that must be marked `single-source` or `contested`; every source id must exist; missing Afrikaans fails the build. Engine tests (`scripts/test-engine.mjs`) run in the same Action.
- 2026-12-03 (S1): **People on the map:** person records are not markers; appearances are. Events and site phases that list `people` generate appearances automatically (no duplicates with explicit ones). Between appearances people are hidden for now; "waiting at the last known place" and trails come in S3.
- 2026-12-03 (S1): **Base geography:** Natural Earth 1:10m clipped to 8°E–43°E, 13°S–38°S. Reservoirs removed (dams will appear as sites in their own time). Today's borders shown faintly by default as a reference layer (toggle under Layers); today's provinces off by default.
- 2026-12-03 (S1): Default view opens at **December 1891** (Kruger unveiling the Paardekraal Monument). URLs: `#y1891-12/site-paardekraal-monument/af`.
- 2026-12-03: Website on GitHub Pages; no build step; MapLibre + D3; data in JSON-lines files; Grokipedia excluded as a source; portrait photos link out (owner may add his own files). See plan §1.
- 2026-12-03: Game layer added (plan §12): era skins where the paper gets younger, game-style Dossier panel, Three.js 3D figures and monuments on Quaternius CC0 bases, sound design, cinematic map. Roadmap grows to 24 sessions (S0–S23).
- 2026-12-03: Timeline scrubs by month and year; records keep exact days. People move across the map through dated appearances and stays, with Tier 1/2/3 coverage (plan §6.1). Images: open-licence only; stock thumbnails and watermarked previews excluded (plan §8).
- 2026-12-03: Landmarks become living objects with build phases, ceremonies, status today and field notes (plan §6.2, D15). Monuments session split into S20a (memorials) and S20b (forts, dams and infrastructure).
- 2026-12-03: **Bilingual EN/AF** from Session 1 (plan D16). Afrikaans spelling follows Afrikaans Wikipedia, with the Taalkommissie's AWS as tie-breaker. Every record needs both languages.

---

## Session notes

### S1g · 2026-12-04, 22:12 onwards · Sharp close-ups, 3D replicas, the real Big Hole, and the VOC and Boer eras
**Owner (22:12):** the VOC era and its key figures, the Boer era, the kommandos, settlers, the Groot Trek and the Voortrekker Monument feel underwhelming; the actual Kimberley hole on the map, not just a marker; actual 3D replicas of all the monuments; the map must not pixelate when zoomed in and must keep its authentic textures; a Union Buildings replica.

**Built** (commits `640d379` to `aaddd44`)
- **Sharp at every zoom:** the board texture is one painted picture of the whole country (about 1 km a pixel), so it blurred close up. From zoom 7 it now hands over to the real biome polygons (`geo/biomes-hi.geojson`, cut to the board) filled with seamless 256 px textures drawn per biome (`addBiomeTextures` in `js/board.js`: soil patches, grass tufts, bush clumps, karoo pebbles) that repeat at screen scale and stay crisp at any zoom. Terrain shading is softened close up, because the elevation tiles stop at zoom 8. Maximum zoom raised to 18.2.
- **3D replicas** (`js/replicas.js`; three.js 0.187 vendored, bundled and minified, 190 KB compressed, loaded only when a replica first comes into view at zoom 12+), drawn as a MapLibre custom layer under the labels, with stone, sandstone, roof-tile and plaster textures drawn in metres:
  - **The Big Hole** as a pit going down 175 m to the water, with a sloping upper funnel, terraced rock walls coloured red-brown, ochre, then grey-blue shale and kimberlite, green water, a rim fence, and the ground hiding what the near rim would hide. It sits on its **real outline from OpenStreetMap** (18 ha, matching the published 17 ha and 463 m width).
  - **Voortrekker Monument**: 40 × 40 m base, 40 m high, battered walls, chevron band, rounded crown and oculus, arched amber windows, the four corner statues (stand-in figures), the Voortrekker woman and children, wildebeest reliefs, and the **64-wagon granite laager**, its radius (about 54 m) measured from OpenStreetMap's wall lines, with the gate on the north.
  - **Union Buildings** (new site record `site-union-buildings`): two wings and the semicircular colonnade (285 m in three 95 m sections), twin domed towers with Atlas figures (60 m), red roofs, the amphitheatre, terraced gardens, and the Mandela (9 m) and Louis Botha statues **at their OpenStreetMap positions**.
  - **Castle of Good Hope** (pentagon with five bastions about 180 m apart, 10 m curtain walls, yellow buildings, the Kat wall 116 × 12 × 3.5 m), **Women's Monument** (35 m obelisk, semicircular walls, bronze group), **Paardekraal** (18 m, simplified), **Fort Harlech** blockhouse.
  - A **3D chip** names the replicas in view; "How it's made" lists each one's measurements with links to the sources and the OpenStreetMap credit. Every replica is labelled an illustration; statues are stand-in figures, not portraits. Site cards with a replica get **"View the 3D replica"** (on phones the card closes so the replica can be seen).
- **OpenStreetMap outlines** (`.github/workflows/fetch-osm.yml` → branch `osm-raw` → `scripts/build-footprints.py` → `geo/footprints.geojson`, ODbL, credited on the map and in CREDITS). They showed that three pins were off: the **Voortrekker Monument's quoted coordinates are 173 m east of the building** (now corrected, with a note on the card), the Big Hole's 64 m and the Women's Monument's 75 m.
- **VOC era (21 records):** free burghers 1657; the slave ships Amersfoort and Hasselt 1658; the First (Doman, 1659–60) and Second (Gonnema, 1673–77) Khoikhoi–Dutch wars; Stellenbosch 1679; the Huguenots 1688; Adam Tas and the burghers against W.A. van der Stel 1706–07; Hendrik Biebouw's "Ik ben een Afrikaander" 1707; Swellendam 1745; Graaff-Reinet 1786; the republics of Graaff-Reinet and Swellendam 1795; Muizenberg and the end of VOC rule 1795. People: Jan van Riebeeck, Krotoa, Autshumao, Doman, Zacharias Wagenaer, Simon and Willem Adriaan van der Stel, Adam Tas, Ryk Tulbagh.
- **Commandos, frontier, settlers (9):** the commando system (from 1659), the frontier wars begin (1779), Slagtersnek and the broken ropes (1815–16), Makhanda's attack on Grahamstown (1819), the 1820 Settlers, Ordinance 50 (1828), emancipation (1834–38), the Sixth Frontier War and Hintsa's killing (1835), Nongqawuse and the cattle-killing (1856–57).
- **Great Trek (9 events, 11 people):** Tregardt and Van Rensburg (1835–36), Vegkop, Mosega and Kapain, Retief's manifesto, Tregardt at Delagoa Bay, the Vow, Congella and Dick King's ride, the Sand River (1852) and Orange River (1854) conventions; Retief, Pretorius, Potgieter, Maritz, Tregardt, Cilliers, Mzilikazi, Hintsa, Nongqawuse, Makhanda, Dick King.
- **Storylines:** "The Company's Cape, 1652–1795" (11 steps) and "The Great Trek, 1835–1854" (12 steps), with Back/Forward.
- **Accuracy:** each draft was checked against the sources; details that could not be found in them were cut (for example a quoted text of Retief's manifesto, the Pandour corps at Muizenberg, numbers at Grahamstown and Vegkop not in the sources). Most VOC and trek records have a Tier A source (Britannica, SAHRIS, Iziko, Historia, Scientia Militaria, the Military History Journal, African Studies Quarterly, the Cory Library, Western Cape Government, HiPSA); the rest are marked single-source. Reading list fetched by a new small workflow (`fetch-wiki-titles.yml`, 88 pages).
- Checked in headless Chrome: close-up textures, each replica, the replica chip and panel (phone, Afrikaans), both storylines (desktop English, phone Afrikaans). Data validates; 12 engine test groups pass.

**Scheduled follow-up (5 Dec, about 00:00 SA time, commit `56fbc73`):** the Castle of Good Hope and the Union Buildings are relations in OpenStreetMap, and the first fetch asked for tags only, so their outlines were empty. With the query fixed, the Castle replica now stands on its true bastioned outline (tips about 137 m from the centre), and the Union Buildings replica is centred on its real footprint (283 m long, 92 m deep; published 285 × 100 m) and turned to its real axis, about 13° off east–west. The fetch timed out on its third run while the Overpass servers were overloaded; its partial push would have dropped the Big Hole's outline, so the extract on `osm-raw` was merged by hand (all 17 landmarks) and the workflow now starts from the previous extract, keeping whatever it cannot refetch.

**Not done yet (next):** replicas of monuments that are not yet records (Afrikaans Language Monument, 1820 Settlers Monument, Freedom Park, Rhodes Memorial, Hector Pieterson Memorial; their outlines are already fetched); battle plans for Vegkop, Congella and the seven battles of S1f; more trek and VOC figures (Piet Uys, Karel Landman, Anna Steenkamp, Erasmus Smit, Isbrand Goske, Hendrik Swellengrebel, Joachim van Plettenberg); the owner's decisions on the donate link and on extending past 2023.

### S1f · 2026-12-04, 14:06 onwards · SAHO places, seven battles, and the owner's 15:38 requests
**Built** (commits `82ddf99` to `095676f`)
- **SAHO places:** `scripts/build-saho.py` turns SAHO's place pages into **800 points of interest** (`geo/saho-places.geojson`; name, position and link only; credited CC BY-NC-SA 4.0; "From SAHO · not yet verified"; SAHO's positions can be approximate and the card says so; 367 pages had latitude and longitude swapped and were corrected) and **259 town-card links** ("Read on SAHO", `data/saho-links.json`). A stale run of the old workflow, which would have overwritten the places branch with an empty one, was force-cancelled. SAHO credited in `assets/CREDITS.json`.
- **Seven battles from the owner's list** as records: Boomplaats (1848), Bronkhorstspruit (1880), Majuba (1881), the Chieveley armoured train (1899), Colenso (1899), Spioenkop (1900), Leliefontein (1900). Disputed figures show as estimates with the differences on the card (Spioenkop losses, Colenso guns lost, Bronkhorstspruit Boer strength).
- **Storylines (owner 15:38):** Back and Forward on a bar over the map and in the panel; the step the viewer is on is highlighted; all storyline headings, boxes, the hero and the "Follow the storyline" buttons in bright red.
- **Categories widget (owner 15:38):** a button at the map's top left opens and closes a pop-up of the 21 categories with colour, emblem, the number of markers on the map at this date, and an "only" shortcut; it follows the same filters as Layers.
- **Insight box (owner 15:38):** like the Laingsburg depth gauge, a second box on the map for the opened marker: the two sides of a battle (commanders, strength, losses), key figures marked est. or 1 source, a site's life (opened, declared, today), a person's dates, the image with its credit, "sources differ" count, the storyline (red) and up to three connections. Towns and points of interest with a picture or facts get one too. On phones it opens folded.
- **Battle simulation (owner 15:38):** "Play the battle" in the battle plan and on the battle bar: phases play in order with fades, soldier figures stand in each force and march along the movement arrows, guns and fire lines flash, a progress bar runs; Pause, Back and Forward at any time; it stops after the last phase and starts only on the viewer's press (D19). Battlefield markers bigger and brighter; record pins and points of interest about 25% bigger and brighter across the map. Works for battles with a battle plan (Blood River/Ncome, Blaauwberg).
- **Headshots (owner 15:38): not done.** The site does not show photos of real people, copied or linked; people keep their illustrated tokens and each card links to the person's own page, where photos and their credits are.
- Checked in headless Chrome at desktop and phone sizes, English and Afrikaans: storyline Back/Forward, categories widget, insight boxes (Ncome, Avalon), the simulation (Ncome, Blaauwberg). Data validates; 12 engine test groups pass.

**Scheduled follow-up (19:20 SA time):** the SAHO biography job finished all 10,748 pages. `scripts/build-saho-people.py` linked **1,043 register people** to their SAHO biography (full name; given name or nickname with surname; or surname with birth date or year; a birth year more than a year apart blocks a match) and added **9,700 people** known only from SAHO (status listed, priority D, credited). SAHO's dates sit beside Wikidata's, never over them (30 birth years differ). No SAHO photos or biography text are used. The people register now holds 32,620 people; the calendar gained SAHO-only births and deaths (30,440 entries).

**Not done yet (next):** battle plans (tactical overlays with sourced phases) for the seven new battles and the other big ones, so each can be played; the remaining ~14,000 SAHO dated-event pages; more province facts and cemeteries; the owner's decisions on the donate link and on extending past 2023.

### S1e · 2026-12-04, 11:50 onwards · The owner's two lists of "untold" stories, Project Coast, Support button
**Built** (commits `f169ae0`, `81217dc`)
- **28 new records**, each checked against sources, EN+AF, with the popular version corrected on the card where it is wrong (see the table). Field notes can now carry the status *claim*, shown with a purple "Claim" tag.
- **Project Coast** from Gould & Folb's UNIDIR study (2002), which the owner linked: approval (1981), front companies and where they were, what was made (about 20 t of CR; a ton each of MDMA and Mandrax, purpose unknown), RRL's covert poisons, the anti-fertility claims set against the evidence (no race-specific weapon found), the Chikane poisoning (who supplied the poison is unproven), wind-down (1991 to 1995); Basson's arrest (1997), the TRC hearings (1998) and his acquittal (11 April 2002).
- **16 town facts** (Malmesbury/Swartland, Kimberley, Uitenhage, Oudtshoorn, Soweto/Vilakazi Street, Carletonville, Mafikeng, Sasolburg, Pretoria/Wonderboom, Simon's Town, Springs, Pinetown, Krugersdorp, Stellenbosch, Peddie, Qonce). Town-card fact keys are now URL-decoded (Simon's Town works).
- **Support button:** "Support the atlas" in the top bar and the About panel, hidden until a payment link is set in `js/config.js` (`DONATE_URL`). No bank details on the site. Says plainly that contributions go to the maker, are not tax-deductible, and that all content stays free.

**Verification of the owner's lists (4 Dec, 11:50 and 11:51)**

| Claim as sent | Verdict | On the atlas as |
|---|---|---|
| VOC outpost was a "floating hospital" | Partly: a refreshment station (fort, garden, cattle trade) with a hospital for the sick, scurvy above all; not a colony at first | note on `evt-1652-van-riebeeck-arrives` |
| First wine 2 Feb 1659 | True (journal entry); "only wine industry that knows its birthday" is a claim | `evt-1659-first-cape-wine` |
| Sheikh Yusuf's first Muslim congregation, 1694 | First cohesive Muslim community at Zandvliet, yes; not the first Muslims at the Cape; "secret" unsupported; arrival 2 Apr vs 31 Mar | `evt-1694-sheikh-yusuf-arrives` |
| Swartland named for renosterbos | True | fact (Malmesbury) |
| Jack the baboon signalman | True; 9 years vs "nearly eight" | `evt-1881-jack-baboon-signalman` |
| Kimberley street lights before London | Lights true (Sept 1882, 16 lamps, first in Africa); "before London" contested (Newcastle 1879, Holborn Viaduct and the Embankment earlier) | `evt-1882-kimberley-street-lights` |
| Ostrich-feather crash | True (1914); motor-car cause is anecdote; "richest town in the world" not supported | `evt-1914-ostrich-feather-crash` |
| Mafeking Cadet Corps → Scouting | True, but formed by Lord Edward Cecil, not Baden-Powell | `evt-1899-mafeking-cadet-corps` |
| Nuclear disarmament (1989) | Six weapons; dismantling ordered 26 Feb 1990; NPT 10 Jul 1991; disclosed 24 Mar 1993 | `evt-1993-nuclear-weapons-disclosed` |
| Cormack invented the CAT scan, 1972 | Wrong: maths 1963–64, scanner was Hounsfield's; Nobel 1979 shared | `per-allan-cormack` |
| Sasol world's first oil from coal, 1955 | Wrong: German Fischer–Tropsch came first; Sasol's first petrol 23 Aug 1955 | `evt-1955-sasol-first-petrol` |
| Space Shuttle / Faget born in SA | Wrong: Faget was born in British Honduras; the Baharav claim could not be found | not mapped |
| Pool noodle invented in SA | Wrong: credited to Steve Hartman, Canada | not mapped |
| Vilakazi Street, two Nobel laureates | True as commonly stated ("said to be the only street") | fact (Soweto) |
| Mponeng "deepest lab" bacterium, ~4 km | Organism true (Desulforudis audaxviator, *Science* 2008), but 2.8 km down | `evt-2008-desulforudis-mponeng` |
| Same-sex marriage 2006, fifth country | True (fifth, first in Africa); Home Affairs' "14th" counts all forms of recognition | `law-2006-civil-union-act` |
| Comrades oldest and largest | True (Guinness); first run 24 May 1921 | `evt-1921-first-comrades-marathon` |
| 2024 election and GNU | True, but after the atlas's 2023 end; waiting for the owner's decision on extending | not mapped |
| First war filmed (Boer War) | Partly: first major war of the film era; no real battle filmed; fakes shot near Blackburn (golf courses not confirmed) | `evt-1899-boer-war-on-film` |
| Gandhi's corps of 1,100 at Spion Kop, carrying Churchill's comrades | Corps and numbers true; the Churchill link is not in the sources | `evt-1899-indian-ambulance-corps` |
| Boer "ghost radio" telegraph hoax | Not found in any source; there was no field radio for the Boers | not mapped |
| First modern guerrilla war; 8,000 blockhouses | Blockhouses true (about 8,000, about 6,000 km); "first modern guerrilla war" is a popular label | `evt-1901-blockhouse-lines` |
| Project Coast: race-targeting bacteria, anthrax envelopes, poison umbrellas | Programme true; race-specific weapon: testimony about intent only, no product; envelopes and umbrellas not documented | `evt-1981-project-coast` |
| Vela incident: joint SA–Israel test | Flash true; attribution unproven | `evt-1979-vela-incident` (contested) |
| "Safari-1" uranium enrichment | Wrong name: enrichment was the Y-Plant (Helikon process); SAFARI-1 is a research reactor | `evt-1975-y-plant-enrichment` |
| Vlakplaas | True | `evt-1979-vlakplaas-unit` |
| Speed gun 1992 | Supported by SA sources (launched at the 1999 World Cup); radar guns existed earlier | `evt-1992-cricket-speed-gun` |
| Kreepy Krauly 1974 | True; "first commercially successful", not the first pool cleaner | `evt-1974-kreepy-krauly` |
| Q20 1950, Pinetown | Supported; the Beetle story fits awkwardly (Beetles arrived Aug 1951) | `evt-1950-q20-invented` |
| Pratley Putty on the Moon | Invention true (early 1960s, not 1969); the Moon story traces back to the company | `evt-1960-pratley-putty` (claim) |
| Hamilton Naki did the transplant work | Wrong: obituaries retracted; he was a gifted lab surgeon and teacher, not in the 1967 theatre | `per-hamilton-naki` |
| Just Nuisance | True | `evt-1939-just-nuisance` |
| Radio dramas cut crime; cinemas paused films | Not confirmed; TV did arrive only on 5 Jan 1976 | `evt-1976-television-begins` |
| Huberta the hippo | True; shot near Peddie, ~30 km from King William's Town | `evt-1928-huberta-the-hippo` |
| Wonderboom "gold rush cave", 100,000-year tools | Wrong framing: an Earlier Stone Age (Acheulean) site, found 1955, not yet dated | fact (Pretoria) |

**Scheduled follow-up (12:35, same day)**
- **SAHO fetch fixed and restarted.** SAHO's sitemap lists every address with the placeholder host `http://default/`, so the old run spent two hours retrying an address that does not exist and found nothing. `fetch-saho.py` now restores the real host (and reads one malformed sitemap page by pattern); the workflow runs timeline → archives → places → people as separate jobs, one at a time, each stopping itself in time so its results are always pushed. The address list now has 61,395 SAHO pages: 28,302 archive items, 17,655 dated events, 10,748 biographies, 2,815 articles, 1,875 places. Places and biographies were still being fetched at the time of writing (`saho-raw-places`, `saho-raw-people`).
- **Calendar:** 3,517 dated events from SAHO's Timeline API added (credited, linked, CC BY-NC-SA): 28,476 entries in all. The other ~14,000 SAHO dated events exist only as pages; fetching them is a further job (next).
- **Two new storylines** (8 records): *From Retief's treaty to Ncome and Maqongqo, 1837–1843* (Retief's killing with three perspectives, Bloukrans/Weenen, Italeni, Ncome, Maqongqo, Natalia annexed) and *From the Jameson Raid to the Anglo-Boer War, 1895–1899* (gold, the raid, the Kaiser's telegram, Rhodes's fall, Bloemfontein, the ultimatum, Vereeniging).
- **Cemeteries as curated records:** Heroes' Acre (Pretoria), Braamfontein (Enoch Sontonga's grave), Avalon (Soweto), Tana Baru (Bo-Kaap).
- New discrepancies on the cards: Italeni 9 vs 10 vs 11 April 1838; Retief's deed signed 4 vs 6 February 1838; Bloemfontein Conference began 30 vs 31 May 1899.

**Not done yet (next):** SAHO places → points of interest and biographies → people register when their jobs finish; a job for the remaining SAHO dated-event pages; battle records from the owner's list; more province facts; more cemeteries (Thomas Nkobi Memorial Park, Westpark, Maitland, concentration-camp cemeteries, kramats); ask the owner whether to extend past 2023; set `DONATE_URL` when the owner sends a link.

### S1d · 2026-12-04, 10:31 onwards · Re-plan v3 and the first pieces of the bigger build
**Built** (commits `1049e97`, `e59a6a8`, `e255f1c`)
- **Plan v3** in the repo and the project.
- **A1 type and labels:** Barlow Condensed + Barlow (SIL OFL) replace Cinzel and EB Garamond; the timeline shows months in full ("April 1993"); Afrikaans speed labels "1 jaar per sek." / "5 jare per sek." and "jare gelede".
- **B1 calendar of days (D28):** the month and the year on the timeline are buttons. Month view: days with dots by kind, gold days with atlas records, a list per day grouped by kind (atlas records, events, battles, offices, organisations, laws, building, letters, disasters, births, deaths) with filters; year view: months with counts. 24,960 dated index entries from the registers (births and deaths with a full date, dated topics) in `data/calendar/` by decade; SAHO's ~17,600 dated events are added when the fetch finishes. An entry opens a card (credited, "not yet verified", read the source, suggest it as a record).
- **B2/B3 storylines and connections (D29):** typed `links` on records (shown as Connections, both directions); `data/stories.json`; story mode draws numbered steps and arrows on the map and the chain in the panel; each step moves the map and the timeline. **First storyline: the assassination of Chris Hani**, 14 steps from the unbanning (1990) to Waluś's deportation (2024), the cast, the killers' motives in their own recorded words, the TRC's findings and three perspectives. **7 new records**: the arrests, Mandela's televised appeal, the funeral, the election date being fixed, the verdict, the TRC's refusal of amnesty, Waluś's parole and deportation.
- **A2 the sea and ships (D30):** depth bands from Natural Earth bathymetry, surf along the coast, the Agulhas (warm) and Benguela (cold) currents, ocean names (`scripts/build-sea.py`); ships drawn as 17th-century Dutch jachts; **Van Riebeeck's three ships** (Drommedaris, Reijger, Goede Hoop) on an illustrative approach in February–March 1652 and at anchor in Table Bay from 6 April until the Drommedaris sails for Batavia on 25 May; the record gets a ship table.
- **A5 water (D31):** dams already stay full after completion (checked); **the Laingsburg flood** is drawn where the water stood (illustration from the sources' descriptions, `scripts/build-water.py`) with an on-map **depth gauge**: a 1.7 m person beside a ruler, the 5 m mark at the school hostel and the peak of about 10 m above the river (est.), and the flood hour by hour.
- **A3 towns (D32):** founding years for 343 more towns from Wikipedia infoboxes and article text (`scripts/build-town-years.py`; 845 of 1,614 still undated); **built-up outlines** for 1975–2020 in five-year steps from the GHSL (JRC, CC BY 4.0; `fetch-ghsl.yml`, `scripts/build-urban.py`); **town cards**: click a town for its Wikipedia opening, founding year and where the year came from.
- **A4 mountains and foliage (D33, D34):** 24 ranges labelled along their ridges (courses snapped to the high ground of the atlas's own elevation tiles), 31 peaks with heights from Wikipedia's list and Natural Earth; trees redrawn as foliage clumps by biome (groves, forest, thicket, acacia, fynbos, karoo bushes, grass tufts).
- **D37 facts:** `data/facts.json`, keyed by Wikipedia title; first two: Brits (Africa's first cloned animal, 2003) and J.B.M. Hertzog (the Hertzoggie).
- **Cemeteries:** 5 as points of interest so far (Avalon, Westpark, Heroes' Acre, Tana Baru, Brook Street); 102 mountains added to the points of interest (1,670 in all).
- **Pipelines (Track C):** `fetch-saho.yml` (SAHO's Timeline API and page JSON-LD, one request at a time; running), `fetch-wiki.yml` (done: 5,169 pages of wikitext with references: the owner's reading list, every battle article linked from the lists, heritage lists, 637 category pages, every town), `fetch-ghsl.yml` (done), `fetch-poi.yml` (rerun with cemeteries and mountains). The owner's links are in `docs/owner-links.md`.
- Checked in headless Chrome: calendar (desktop and phone, EN and AF), the Hani storyline, the Laingsburg gauge, the ships in Table Bay, town outlines over Gauteng in 1993, a town card. Data validates; 12 engine test groups pass.

**Sources differ (shown on the cards):** source of the Z88 pistol (TRC: Faan Venter; Wikipedia: stolen from the military); Mandela's televised address (13 April, ANC text; some accounts: the evening of 10 April); the day the election date was agreed (1 June 1993 vs "about six weeks after" the killing).

**Not done yet (next)**
1. SAHO: add its dated events to the calendar, its places as points of interest and its biographies to the people register (when the fetch finishes).
2. Famous cemeteries as curated records (Heroes' Acre, Braamfontein, Avalon, Thomas Nkobi Memorial Park, Maitland, Gladstone, concentration-camp cemeteries, kramats …).
3. More storylines (Retief → Ncome; Jameson Raid → Second Boer War; Sharpeville; Soweto 1976; Maritz Rebellion) and more facts per province.
4. Every battle from the lists as a record (D38), working through `docs/owner-links.md` era by era (Track D).
5. Reservoir outlines for all dams (OpenStreetMap) so every dam's water appears from its completion year; more floods (1987 Natal, 2022 KZN, 2023 Western and Eastern Cape).
6. More voyages (Dias, Da Gama, the 1820 Settlers, the Birkenhead, the Mendi) and shipwrecks.
7. Batch 5 of the owner's topics (writers, disasters, bombings, earliest treason and murder cases).

### S1c · 2026-12-04, 06:57 onwards · Cinematic redesign, battle plans, points of interest (first pass live)
**Built** (commits `6ee6025`, `48acb32`, `0142847`, `b2c66df`, `ab2919a`)
- **D24 look:** `css/atlas.css` rewritten; `js/icons.js` (category and kind emblems); `js/panels.js` rewritten (hero, stat tiles, battle plan, people tokens, sources footer, point-of-interest card); `js/sound.js`; red handle in `js/timeline.js`; HUD and callout in `js/map.js`; credits plate and Contribute dialog in `index.html`; new EN/AF strings.
- **D25 battles:** `js/battle.js` (overlay, phase stepping with the HUD bar, camera framing clear of the panel, labels placed once per area), `scripts/build-battles.py`, `geo/battles/evt-1838-ncome.geojson` (85 features) and `evt-1806-blaauwberg.geojson` (56). Blood River/Ncome, five phases: the laager of 64 wagons between the donga and the river and the Zulu crossing on the misty night of 15 Dec; the left horn's charge at dawn (about 06:30–08:00); the main army comes up; the main assault, met by cannon and musket fire at 40–50 m; at about 11:00 some 160 mounted men break out, and the river and pursuit. Est. 5–7 hours in all; Voortrekkers 3 wounded, none killed; Zulu army est. 10,000–15,000, est. 3,000 killed. Blaauwberg, five phases: the landing at Losperd's Bay (Melkbosstrand) on 6–7 Jan 1806; the British columns at first light on 8 Jan and the fight for the Kleinberg; the Highland Brigade's volley and bayonet charge, which breaks the Waldeck mercenaries; the Batavian line gives way; withdrawal to Rietvlei and the Hottentots-Holland, and the surrender. About two hours.
- **D26 points of interest and images:** `scripts/fetch-poi.py` and `.github/workflows/fetch-poi.yml` (1,795 items, 2,547 summaries, 939 images, of which 21 depict people and are dropped), `scripts/build-poi.py`, `geo/poi.geojson`, `data/poi-text.json` (loaded only when a point is opened), `data/media.json`; credits in `assets/CREDITS.json`.
- **Registers pass 2 processed:** `data/registers/` now holds **22,920 people and 9,218 topics** (pass 2 added police, lodges, disasters, bombings, legends, trials, sports teams, inventions, literary works, foods, endemic species, office-holders and party members); records missing from the scans were added as "atlas-record".
- Phones: on the battlefield the phase bar moves to the top and the dossier sheet shrinks to 38% so the battle stays in view.
- Checked in headless Chrome at desktop and phone sizes, English and Afrikaans: battle phases 1–5 for both battles, 265 points of interest on screen in the Western Cape at zoom 8.6 in 2000, a point card with its credit and badge, the Blaauwberg dossier with its public-domain painting; no page errors. Pins re-checked: 72, none misplaced. Data validates; 12 engine test groups pass; CI green.

**Figures shown as estimates (sources differ; details in each card's Sources & notes):** the Zulu army at Ncome (10,000–15,000) and its dead (about 3,000), the Voortrekker party (about 470 men), the length of the Ncome fight (5–7 hours); at Blaauwberg the British force (5,000–5,400), the Batavian force (about 2,000) and Batavian losses (350–650).

**Not done yet (carried forward)**
1. More battle plans: Isandlwana, Rorke's Drift, Majuba, Spioenkop, Magersfontein, Colenso, Elands River, Vegkop, Boomplaats, Ulundi, Talana and others (template ready; each needs its own sourced phases).
2. People, animals and "first sightings" as their own points of interest (today's points are places and events; people sit in the registers and become records one by one).
3. More record images: a Commons fetch by each record's Wikidata item.
4. Deeper detail on every older record (stat tiles and phases where sources allow).
5. Batch 5 of the owner's topics: famous writers, disasters (1969 Tulbagh–Ceres earthquake, 1987 Natal floods, 2022 KZN floods, 2017 Knysna fires), more bombings, earliest treason and murder cases.

### S1b · 2026-12-03 · Registers and the owner's named topics (in progress)
**Built**
- **Register scan (D18):** `scripts/fetch-registers.py` and `.github/workflows/fetch-registers.yml` query Wikidata from GitHub's runner (Claude's workspace cannot reach Wikidata): every human linked to South Africa or its predecessor states (citizenship, birth or death place, offices, ethnic group, residence) and topics of ~60 kinds (battles, wars, massacres, laws, currencies, coins, mines, diamonds, gold rushes, monuments, forts, dams …). Output goes to the `registers-raw` branch. First run started 14:44 UTC and was still querying at 15:10.
- **28 new records, all EN+AF, 103 new sources (258 total), 55 records in all:** Sarah Baartman (person; taken from Cape Town 1810; laid to rest at Hankey 2002) · Shaka (person; killed at KwaDukuza 1828) · Dingane · Sol Plaatje · John Dube · SANNC founded (8 Jan 1912) · J.G. Strijdom (person; MP for Waterberg) · Trevor Noah (person; born 1984) · Eureka diamond (1867) · Star of South Africa (1869) · the Big Hole, Kimberley (site, 1871–1914) · the Cullinan (26 Jan 1905) · sterling replaces the rixdollar (1825) · Decimal Day: the rand (14 Feb 1961) · Taung Child (1924) · Mrs Ples (18 Apr 1947) · Fossil Hominid Sites / Cradle of Humankind (site, 1999/2005) · Homo naledi (10 Sep 2015) · the coelacanth (22 Dec 1938) · first heart transplant (3 Dec 1967) · Gariep Dam (site, animated) · Vaal Dam (site, animated) · N1 national route (route, animated).
- **Viewer-driven animation (D20)** in the new `js/anim.js`; **no-autoplay rules (D19)** applied to the pulse; **categories (D21)**.
- Panel: "How it moves on the map" note for animated records; birth/death discrepancies labelled properly.
- Schema: `anim` block; five new categories. Validator: checks `anim.geom` exists in `geo/anim.geojson` and dates are in order.
- Checked in headless Chrome: Gariep fills in four visible stages from 1971 to 1973; the N1 head moves from Cape Town (1970) to Beitbridge (1980); the Cullinan flashes when scrubbing from Dec 1904 to Feb 1905; CI passed.

**Figures-and-dates check (§7.4):** every date and figure in the new records was taken from sources opened this session. Single-source or still needing Tier A: Dingane's dates; John Dube's record; the N1's dates (needs SANRAL / Department of Transport); Big Hole width and depth; Gariep wall dimensions; Vaal Dam wall height; Mrs Ples's age; the shepherd's name "Booi" (Star of South Africa).

**New discrepancies (shown on the cards)**

| Field | Values found | Sources |
|---|---|---|
| Baartman's death | 29 Dec 1815 vs 26 Dec 1815 | SAHO, Wikipedia vs University of Exeter |
| Baartman's remains reach SA | May 2002 vs Jan 2002 vs 6 Mar 2002 (French law) | UniGe vs Brand SA vs SAHO |
| Shaka's death | 22 vs 24 Sep 1828 | Britannica, SAHO vs Military History Journal ("some accounts") |
| Dingane's death | 29 Jan 1840 vs Feb 1840 | Wikipedia vs SAHO |
| Plaatje's birth | 9 Oct 1876 vs 1877 | Presidency, SAHO, Wikipedia vs Britannica |
| Plaatje's death place | Pimville, Johannesburg vs "Kimberley?" | SAHO, Wikipedia vs Britannica |
| SANNC meeting place | Wesleyan school, Waaihoek vs Maphikela House, Mangaung | two SAHO pages |
| Strijdom becomes PM | 30 Nov 1954 vs 3 Dec 1954 | SAHO, Wikipedia vs Britannica |
| Noah's birth | Johannesburg vs Soweto; 20 Feb vs 24 Feb 1984 | Britannica, Wikipedia vs Biography.com; vs BlackPast |
| Eureka find | 1867 vs 1866; 21.25 vs 24 carats | GIA reading list, Wikipedia vs GIA blog, Mining Weekly |
| Big Hole finder | Esau Damoense vs Rawstorne's party | Wikipedia, Routledge vs Britannica (compatible) |
| Cullinan found | 26 vs 25 Jan 1905 | SAHO, Guinness, WHE, Wikipedia vs GIA, HISTORY |
| Sterling sole legal tender at the Cape | 1825 vs 1 Jan 1826 vs 1826 | Wikipedia (pound) vs Wikipedia (coins) vs Ditsong |
| Union currency before 1921 | SA pound from 1910 vs sterling until 1921 | Wikipedia vs Britannica |
| Mrs Ples's age | 2.1–2.5 Ma vs 2.35 Ma | Smithsonian vs Wikipedia |
| Washkansky's age | 53 vs 54 vs 55 | UCT vs PBS vs The Conversation |
| Gariep Dam | built 1965 vs 1966; completed 1971 vs 1972 | Wikipedia, Daily Maverick vs Britannica, Eskom |
| Vaal Dam completed | 1938 vs 1937 | SAICE, Wikipedia vs Vaal Triangle History |
| N1 present course | c. 1970 vs 1975 | Wikipedia (N1) vs Wikipedia (national routes) |

**Batch 3 (same session):** Voortrekker Monument (site, with builders, cost, granite source and two perspectives); the Castle's construction story (why, labour, materials); pass laws first to last (1760 → 1809 → 1952 → 1986); the last execution (14 Nov 1989) and S v Makwanyane (6 Jun 1995). 62 records, 293 sources. New discrepancies: first pass rules 1760 vs 1709 (FOSATU 1983, DSAE/Callinicos, Wikipedia vs SAHO); end of the pass laws 18 Apr vs 23 Apr (backdated) vs 24 Jul 1986 (Papers Past vs Wikipedia); last execution 14 Nov 1989 vs 2 Feb 1989 (Refworld, Taylor & Francis vs one Oxford blog post); moratorium Feb 1990 vs Nov 1989 (Wikipedia, SAHO vs a Wikipedia biography).

**4 Dec 2026 (same session, resumed):**
- **Registers built.** The pass-1 scan finished (2 h 37 min): 21,390 people and 1,767 topics; 13 queries timed out. After dropping 170 false matches from a mis-tagged ethnic-group query, `data/registers/people.json` holds 21,220 people and `topics.json` 1,767 topics, each with a status and a notability priority (A ≥ 40 Wikipedia editions, B 15–39, C 5–14, D < 5; owner-named entries pinned to A). `docs/registers.md` lists the priority-A people and A/B topics still to do. Top occupations: cricketers (2,655), rugby players (2,141), politicians (2,103), writers (1,432).
- **Pass 2 started** (`scripts/fetch-registers-pass2.py`, branch `registers-raw-2`): retries the timed-out queries one polity at a time and adds police, masonic lodges, floods, earthquakes, fires, bombings, skyscrapers, parks, legends, trials, sports teams, things made by South African manufacturers, inventions by South Africans, literary works, foods and drinks, endemic species; plus office-holders, party members and people educated in South Africa.
- **Batch 4: 27 new records (89 in all, 379 sources).** Joe Slovo; Chris Hani and his assassination; the Kabwe conference; the raids on Matola, Maseru and Gaborone; William Anderson Soga; Cape Town's first police and the SAP; Lodge De Goede Hoop; the Rooivalk; the Casspir; the Church Street bombing; the Laingsburg flood; Ponte City; the Sabi Game Reserve, the Kruger National Park and Stevenson-Hamilton; Breyten Breytenbach and his trial; Wolraad Woltemade and De Jonge Thomas; rooibos; Coree.
- New discrepancies: Slovo's death 6 vs 5 Jan 1995 (SAHO, Wikipedia vs ANC); Soga's birth 1858 vs 1857; earliest Cape policing 1652 vs 1655 vs 1686 (all Wikipedia); Rooivalk first flight 11 Feb vs April 1990 (Wikipedia, NLR vs gov.za); Casspir in service 1980 vs 1981; Church Street killed 19 vs 21 and injured 217 vs 219 vs "over 100" (SAHO, Wikipedia vs TRC report, which itself gives both 217 and 219); Ponte 54 vs 55 storeys; Kruger NP founded 31 May vs 11 June 1926; Sabi "world's first game reserve" (EBSCO) vs first in South Africa (Wikipedia); Breytenbach left 1960 vs 1961, married 1962 vs 1964; De Jonge Thomas wrecked 1 Jun vs 25 Jul 1773 (VOC shipping records vs a Wikipedia infobox); Coree died c. 1626 vs c. 1626–27.
- Not found: the earliest recorded treason and murder cases (kept open in the requests register).

**4 Dec 2026, 06:10–06:55 (same session): map detail and pin check (D22, D23)**
- **Pin check.** New `scripts/check-locations.py` writes `docs/location-check.md`: every pin, the province or country it lands in, and the nearest town on the new settlement layer. All 72 pins land in the right province or country. Fixed: Lodge De Goede Hoop was about 3 km off (SAHO's place coordinates); now on Stalplein from SAHRA's register (site 9/2/018/0184). Blombos Cave and the coelacanth pins sat just off the map's coastline; moved a few hundred metres onto land and their notes say so. Pin tips now sit exactly on their point (the drawn tip was 2 px above it).
- **Whole country on screen, then more detail as you zoom (D22).** Built `geo/places.geojson` from a Wikidata settlement fetch (`fetch-places.yml`; the subclass query timed out and fell back to direct classes: 3,579 items, filtered to 1,614 towns; 426 with a founding year, 49 renamed over time). Checked in headless Chrome at desktop and phone sizes, 1838, 1900 and 1993, English and Afrikaans: 1838 shows Cape Town, George, Port Elizabeth, Durban but not Bloemfontein, Pretoria or Johannesburg; 1900 shows "Warmbad"; 1993 shows "Pietersburg", "Nelspruit" and "Verwoerdburg".
- **Bugs fixed on the way:** the zoom and compass buttons were hidden under an open record panel on desktop (now they move beside it); MapLibre cancelled the pin double-click zoom (now started after MapLibre finishes the event).
- **Biome texture from RESOLVE Ecoregions (D23).**
- **GitHub Pages is live** (owner switched it on; deployments succeed on every push).

**Next in S1b**
1. Process the register scan into `data/registers/` (people and topics, status per line, priority by notability).
2. Add a second scan pass for the newer categories: sport (Springbok tests, World Cups), treaties and agreements, protected areas and notable species, organisations (Black Sash, AWB), inventions (country of origin SA), crime cases.
3. Research the owner's queued topics in `04-owner-requests.md` (Voortrekker Monument and Castle construction stories, pass laws, capital punishment, meetings and pacts, AWB sites, inventions, Black Sash, Dadoo, Shuttleworth, Terre'Blanche, Pienaar and the Springboks, Riaan Cruywagen, Australian commanders, fauna and flora).

### S1 · 2026-12-03 · Foundation
**Built**
- Static site, no build step: `index.html`, `css/atlas.css`, `js/` (`main`, `map`, `timeline`, `lifecycle`, `time`, `panels`, `filters`, `i18n`, `config`).
- **Map:** MapLibre with zoom and drag (rotation off), Natural Earth land, coast, lakes, rivers, physical labels (EN/AF), modern borders/provinces as optional reference, self-hosted Open Sans glyphs. Markers coloured by the 16 category layers; landmarks drawn as icons (standing / under construction / ruin); people as tokens beside the place; pulse when a prominent event starts or a ceremony happens; hover tips; a chooser when several records share a spot.
- **Timeline:** D3 scrubber on the plan's non-linear track (6/6/8/80%), month snapping from 1488, play and reverse play at 1 month to 25 years per second (deep past never crawls), ±month, ±year, ±event, era chips, era bands, event-density strip, keyboard shortcuts (← →, Shift, Alt, Space), shareable URL hash.
- **Lifecycle engine:** the prominence table of plan §6 (5 landmark forever, 4 muted, 3 ghost for 50 years, 2 fades over 10 years, 1 hidden), `persist` overrides, "everything up to this date" vs "only what is happening now", site phases (scaffold → standing → ruin), place names that change over time (Lyttelton → Verwoerdburg → Centurion), appearances.
- **Panel (basic dossier):** dates in full ("16 Desember 1838"), place and pin precision, status badge, summary and detail, offices, life story of a landmark with who was there, builders, heritage status, figures with per-figure status, **"Sources differ"** box, perspectives, field notes, related records and backlinks, numbered sources with tier badges, Go to date / Show on map / Copy link / **Report an error** (pre-filled GitHub issue).
- **Filters:** 16 categories with colours, display mode, people on/off, reference layers, map key.
- **EN/AF:** toggle in the top bar; all interface text in `assets/i18n/en.json` and `af.json`; content from each record's `i18n.af`; choice remembered and in the URL.
- **Schema & CI:** `schema/record.schema.json`, `scripts/validate-data.mjs`, `scripts/test-engine.mjs` (12 test groups), `.github/workflows/validate-data.yml` (**first run passed**).
- Repo housekeeping: README, `docs/CONTRIBUTING.md`, LICENSE (MIT), CONTENT-LICENSE (CC BY 4.0), `vendor/VERSIONS.md`, `assets/CREDITS.json`, `.nojekyll`.
- Tested in headless Chrome at desktop (1400×900) and phone (390×844) sizes, in both languages: rendering, panel, chooser, filters, keyboard stepping, play.

**Seed records (27, all in EN and AF, 155 sources)**
Blombos drawing (c. 73,000 years ago) · Kingdom of Mapungubwe · Dias at Mossel Bay (1488) · Da Gama names Natal (1497) · Van Riebeeck arrives (1652) · Castle of Good Hope (site) · Blaauwberg (1806) · Cape emancipation (1834/1838) · Moshoeshoe at Thaba Bosiu (1824) · Blood River / Ncome (1838, three perspectives) · Paardekraal gathering (1880) · Paardekraal Monument (site, 1891) · Witwatersrand gold (1886) · Paul Kruger (person, Tier 1) · Kruger at Paardekraal (appearance) · Peace of Vereeniging (1902) · Fort Harlech blockhouse (site) · Union (1910) · National Women's Monument (site, 1913) · Sharpeville (1960, three perspectives) · Mandela's arrest (1962) · Nelson Mandela (person, Tier 1) · Mandela at Howick (appearance) · First democratic election (1994) · Mandela votes at Inanda (appearance) · Constitution signed at Sharpeville (1996) · Centurion (place with names over time).
Hartbeespoort Dam (checked in S0) was left for S20b to keep S1 at ~20 records plus people.

**Figures-and-dates check (plan §7.4):** every date and figure was taken from a source opened in this session; values backed only by Tier B/C are marked `single-source` or `contested` on the card. Still needing a Tier-A source: Van Riebeeck's 82 men and 8 women (S10); c. 39,000 people freed at the Cape (S11); Ncome casualty count (S12); 1994 vote shares and turnout, from the IEC report (S17); Centurion renaming date, from the Government Gazette (S17); Paardekraal's 1936 declaration date (SAHO only); the day of Kruger's inauguration, 9 May 1883 (Wikipedia; Britannica confirms the year).

**Board look (added late in S1 at the owner's request, D17)**
- New `js/board.js`: biome texture painted in the browser (desert, Succulent and Nama Karoo, fynbos, Albany thicket, grassland, arid and moist savanna, Indian Ocean coastal belt, forest), seeded trees and shrubs by biome, teardrop pin icons per category, landmark pins, person tokens.
- `geo/base.topo.json` gains the board outline (South Africa + Lesotho + Eswatini), country polygons and labels (EN/AF), the nine provinces with EN/AF names and label points.
- `geo/terrain/`: 389 elevation tiles (8.5 MB) for hillshade and high-altitude rock tint, built by `scripts/build-terrain.py` from zoom-8 tiles that `.github/workflows/fetch-terrain.yml` downloads on GitHub's runner (Claude's workspace cannot reach the AWS bucket).
- Camera tilted (pitch 48°, 38° on phones); map rotation and tilt now allowed (compass button resets); arrow keys stay with the timeline.

**Not done / carried forward**
- **D18 registers** not started (see proposed S1b).
- Biome colours are approximations until the SANBI layer arrives.
- **GitHub Pages is not switched on yet** (owner action above).
- Copies of the master plan and content inventory in `docs/` (only the progress log and CONTRIBUTING are mirrored so far); do this when the plan next changes.
- Mobile: when the detail sheet opens, the map does not yet shift the marker clear of the sheet (S22 polish).
- The 1913 press cables giving about 10,000 at the Vrouemonument unveiling (S0) must be re-found and linked (S14/S20a).
- Fonts and glyphs are placeholders until S2.

### S0 · 2026-12-03
Plan written. Constraints tested (GitHub reachable; Wikimedia downloads blocked in Claude's workspace, so media are fetched by a GitHub Action). Twelve items fact-checked (incl. Mandela's arrest, Fort Harlech, Pretoria forts, Hartbeespoort, blockhouses); ten discrepancies logged.

---

## Fact-check register (from Session 0)

| Item | Finding | Status |
|------|---------|--------|
| Kruger's thumb | Lost his **left thumb** as a young man when his gun burst while hunting rhinoceros. He cut away the shattered thumb himself with a knife. **Not a battlefield injury.** The knife is shown at the Kruger Museum (Pretoria). Sources: Kruger's *Memoirs* (ch. 1, archive.org); 1890s newspapers (Papers Past); Kruger Museum. S1: Wikipedia adds 1845, Steelpoort River. | ✅ verified (in record) |
| Lyttelton → Verwoerdburg → Centurion | Renamed Verwoerdburg in **1967** after Verwoerd's assassination. Renamed **Centurion in 1995**, the name taken from Centurion Park cricket ground. Became part of Tshwane in 2000. | ✅ in record as single-source; ⚠ discrepancies below |
| Vrouemonument | Proposed by ex-President M.T. Steyn (1906). **Unveiled 16 Dec 1913** by Tibbie Steyn, because Emily Hobhouse fell ill and turned back at Beaufort West. 36.5 m obelisk of Kroonstad sandstone. Hobhouse's ashes were later placed at its foot. Inscription figure: **26,370** women and children. | ✅ in record; ⚠ discrepancies below |
| Camp deaths, both systems | About 45 camps for Boers and **64 separate camps for Black Africans**. Boer deaths are usually given as c. 26,000–28,000; Black African deaths c. 14,000–20,000+ (records incomplete). Combined figures in references exceed 47,000. S1: the monument's own site says the 1913 figure was recalculated as 34,051 in 2013. | ⚠ ranges; refine in S14 |
| Paardekraal | Mass gathering in **Dec 1880**. Burghers piled stones into a cairn. Formal monument built around it and **unveiled by Kruger on 16 Dec 1891**. Declared a national monument in 1936. Academic article (HTS) argues the "Paardekraal vow" is a later construction. | ✅ in records; ⚑ vow debate (S13) |
| Kruger pond | Gold 1 pond, same standard as the British sovereign, **1892–1900**. The 1892 "double-shaft" issue was struck in **Berlin**; later years at the ZAR **Staatsmunt in Pretoria**. Designer Otto Schultz. | ✅ verified |
| Veldpond | Emergency gold pond **struck in the field by Boer forces in 1902**. Mintage disputed (986 vs 530). | ✅ core; ⚠ mintage; confirm site in S14 |
| Smuts "conspiracy" | Well documented: Afrikaner nationalists regarded him as a traitor to his people ("Slim Jannie"). He argued for peace at Vereeniging and later championed the Empire and Commonwealth. **No evidence found yet of a deliberate conspiracy** to hand the country to Britain. Research the specific versions in S15. Key source: *Reappraising the Life and Legacy of Jan C. Smuts* (UJ Press, 2024), with a chapter on the "traitor" charge. | ⚑ claim; S15 |
| Mandela's arrest | **5 Aug 1962**, on the R103 outside Howick (KZN), while posing as a chauffeur. Capture Site sculpture (50 steel columns) unveiled Aug 2012; museum on site since 2016. | ✅ in record |
| Fort Harlech, Krugersdorp | British blockhouse, **in Bill Taylor Park, corner Sarel Oosthuizen and Sarel Potgieter Streets**. The only survivor of five built in the town. Overlooked the Krugersdorp concentration camp. Garrison reported as seven soldiers plus four Black men as servants and watchmen. SAHRIS 2627BB12, Grade II. | ✅ in record (single-source); build date still unknown |
| ZAR (Pretoria) forts | Executive Council decision March 1896 after the Jameson Raid; 8 planned, 4 built and complete by 1898 (Schanskop handed over 6 Apr 1897; Wonderboompoort completed 4 Sep 1897). Disarmed before Roberts shelled Schanskop and Klapperkop on 4 June 1900. | ✅ verified |
| Hartbeespoort Dam | Built on Gen. Hendrik Schoeman's farm. His earlier private Sophia Dam was washed away. Authorised by the Hartebeestpoort Act No. 32 of 1914. Completed April 1923; road over the wall opened Sept 1923; first overflow March 1925. Arch dam, 59 m high, 149.5 m long. | ✅ core; ⚠ discrepancies below; record in S20b |
| Blockhouses | ~441 masonry blockhouses (Tomlinson, SA Military History Society). Total of all types ~8,000 (Heritage Portal) vs ~9,000 (Green, 2020); about 80 survive (Green). Masonry ones began after the fall of Pretoria (5 June 1900). | ⚠ ranges |

### Discrepancy register
All S1 conflicts are stored in the records themselves and shown on the cards under "Sources differ".

| Field | Values found | Sources | Found |
|-------|--------------|---------|-------|
| Lyttelton city-council status | 1962 vs 1964 | Wikipedia, SAHO place, Rekord vs SAHO dated event, FOTW | S0 |
| Centurion renaming date | 28 June 1995 vs September 1995 vs **1994** | SAHO, Rekord vs FOTW vs Wikipedia renaming list | S0/S1 |
| Vrouemonument death figure | 26,370 vs 26,251 vs "c. 27,000" vs **34,051 (2013 recount)** | inscription/SAHRIS/monument site vs SAHO vs Wikipedia vs monument site | S0/S1 |
| Vrouemonument attendance | ~20,000 vs ~10,000 | SAHO/Wikipedia vs 1913 NZ cables (to re-link) | S0 |
| Voortrekker Monument height | 40 m (41 m) vs 62 m | Britannica Kids, Rand Daily Mail 1936 (130 ft), Structurae vs current English Wikipedia ("citation needed") | S1g |
| Voortrekker Monument position | 25°46′35″S 28°10′39″E (Wikipedia) is 173 m east of the building | OpenStreetMap outline, Structurae | S1g |
| Battle of Vegkop date | 16 vs 19 vs 20 vs 2 October 1836 | Wikipedia, SAHO vs Military History Journal (Kotzé's calculation) vs MHJ title vs some monuments | S1g |
| Huguenots' first arrival | 13 April 1688 (Saldanha Bay) vs 26 April 1688 (Oosterland, Table Bay) | Western Cape Government, SAHO vs Coertzen (NGTT) | S1g |
| Krotoa's marriage | 26 April vs 2 June 1664 (betrothal vs wedding) | SAHRIS, Wikipedia vs SAHO | S1g |
| W.A. van der Stel's death | 1733 vs 1723 | Wikipedia vs EBSCO | S1g |
| Graaff-Reinet revolt | 29 January vs 4 February 1795 | Wikipedia (two articles) | S1g |
| Swellendam district | 1743 vs 1745 (village 1746) | Wikipedia vs Britannica | S1g |
| Stellenbosch founding | November vs December 1679 | Wikipedia vs Historia | S1g |
| Amersfoort slaves landed | 174 vs about 170 of 250 | SAHO dated event vs Iziko, SAHO article | S1g |
| Dick King's ride | 10 vs 14 days | Wikipedia (two articles) | S1g |
| Mzilikazi's death | 9 vs 5 September 1868 | the same Wikipedia article | S1g |
| Union Buildings start | 1909 vs corner stone November 1910 | the same Wikipedia article | S1g |
| Who read Hobhouse's speech | Charles Fichardt vs "Mrs Steyn represented Miss Hobhouse" | tourism site (Tier C) vs 1913 cable | S1 |
| Paardekraal gathering | 8–13 Dec vs 10–14 Dec vs "set to begin 13 Dec"; 6,000–8,000 vs 8,000–10,000 vs "more than 6,000 men" | SAHO/Wikipedia vs SAHRIS (S0) vs NWU document; SAHO vs Wikipedia vs Wikipedia (Krugersdorp) | S0/S1 |
| Veldpond mintage | 986 vs 530 | dealer catalogues; find a Tier-A numismatic source | S0 |
| Sophia Dam built | 1896 (start) vs 1898 | local tourism site vs SAHO / Akroterion | S0 |
| Sophia Dam washed away | "shortly after" 1898 vs 1909 | SAHO vs Akroterion journal | S0 |
| Hartbeespoort construction start | 1916 vs 1921 | Farmer's Weekly vs Wikipedia infobox | S0 |
| Blockhouses built (all types) | ~8,000 vs ~9,000 | Heritage Portal vs Green (2020) | S0 |
| Mapungubwe dates | c. 1220–1300 vs 1220–1290/1300 vs 1050–1270 vs 1075–1220 | ICOMOS vs Met Museum text vs Met title vs one Wikipedia version | S1 |
| Dias lands at Mossel Bay | 3 Feb 1488 vs 4 Feb 1488 | Western Cape Govt, SAHO vs Wikipedia | S1 |
| Van Riebeeck's ships | all three on 6 Apr 1652 vs Reijger on 7 Apr | SAHO, Britannica vs Wikipedia | S1 |
| Castle cornerstones | 2 Jan 1666 vs "August 1666" | SAHO, Cape Town Tourism vs 2016 ministerial speech (which also says 2 Jan) | S1 |
| Janssens's capitulation | 18 Jan 1806 vs 10 Jan 1806 | SAHO, Wikipedia (Janssens) vs Wikipedia (1806 in SA) | S1 |
| Batavian losses at Blaauwberg | 337 vs 353 vs "over 700" | Wikipedia vs Afrikaans Wikipedia vs Baird's letter (via Wikipedia) | S1 |
| Cape emancipation date | 1 Dec 1834 vs 1 Aug 1834 vs 1 Jan 1834 | SAHO, Iziko, Ekama et al. vs Wikipedia (two places) | S1 |
| Ncome forces | Trekkers 464 (+200 servants) vs 470; Zulu 10,000–20,000 vs ≥10,000 vs 25,000–30,000 | Wikipedia vs SAHO, af.wikipedia | S1 |
| Witwatersrand find | Feb 1886 vs July 1886 | Wikipedia (Johannesburg), World History Encyclopedia vs Wikipedia (Gold Rush) | S1 |
| Public diggings proclaimed | 8 Sep 1886 vs 20 Sep–11 Oct 1886 vs Gazette notice 16 Aug 1886 | SAHO, SAHRIS geoheritage report vs SAHRIS site record vs Heritage Portal | S1 |
| Kruger's birthplace | Bulhoek (near Steynsburg) vs Vaalbank (Colesberg district, his own memoirs) vs Zoutpansdrift (near Venterstad) | SAHO, Wikipedia vs Memoirs ch. 1 vs Larousse | S1 |
| Kruger leaves for Europe | 20 Oct 1900 vs 21 Oct 1899 (probably an error) | Wikipedia vs SAHO biography | S1 |
| Kruger's presidency ends | 31 May 1902 vs 1900 | Wikipedia vs Britannica | S1 |
| Fort Harlech position | -26.0969, 27.7887 vs -26.0967, 27.7810 (~770 m apart) | SA Military History Society GPS vs SAHRIS | S1 |
| Sharpeville toll | killed 69 vs ≥91; wounded 180 vs >180 vs ~300 vs ≥238; crowd ~5,000 to ~20,000 | police record (Britannica, SAHO) vs Clark & Worger 2024 (via Wikipedia) vs EBSCO | S1 |
| Capture Site sculpture unveiled | 4 Aug 2012 vs 5 Aug 2012 | artist's site, TimesLIVE vs South African Tourism | S1 |
| 1994 vote shares | ANC 62.65% vs 62.60%; NP 20.39% vs 20.40% | SAHO article vs SAHO dated event | S1 |
| Constitution in force | 4 Feb 1997 vs 3 Feb 1997 | ConCourt, Justice dept, gov.za vs SAHO dated event, Corruption Watch | S1 |
| Sheikh Yusuf's arrival | 2 Apr 1694 vs 31 Mar 1694 | Cassiem (journal) vs SAHO | S1e |
| Jack the baboon's years of service | 9 years vs "nearly eight years" | Wikipedia vs Taranaki Daily News (1920) | S1e |
| Kimberley street lights switched on | 2 Sep 1882 vs 1 Sep 1882 | kimberley.org.za, Wikipedia vs Mining Weekly | S1e |
| Same-sex marriage, place in the world | fifth country vs "14th" | Wikipedia, Japan Times vs Home Affairs (counts all recognition) | S1e |
| Hamilton Naki's birth year | 1926 vs 1930 | Wikipedia, Encyclopedia.com vs SAHO | S1e |
| Q20 and the Beetle | invented 1950 on a Beetle vs Beetles on SA roads only from Aug 1951 | FinGlobal vs Bizcommunity | S1e |
