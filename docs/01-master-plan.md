# SA History Atlas: Master Plan
*Version 3 · 4 December 2026 · read this at the start of every build session · v3 re-plans the build for the owner's 4 Dec (10:31) brief and folds in D22–D38*

An interactive, zoomable map of South Africa with a time slider running from the deep past to 2023. It covers peoples, polities, borders, wars, leaders, laws, symbols, money, disasters, monuments, infrastructure, discoveries, nature, sport, crime and justice, and families, with every fact sourced and its confidence shown.

---

## 0. What v3 changes (owner, 4 Dec 2026, 10:31)

The owner: *"You can tell this is a much, much bigger build than initially anticipated. Please re-plan it."* The atlas grows from a map with sourced pins into **a connected history engine**:

1. **Storylines and connections (D29).** Every person, event, war, treaty, meeting, organisation and region is linked to what caused it, what it led to, who was involved and why. A viewer can follow a chain of events across the map (e.g. the assassination of Chris Hani: the plan, the gun, the arrest, the motives, the trial, the TRC hearing, the aftermath) with the evidence for every link.
2. **A calendar of days (D28).** Clicking the month and year opens that month as a calendar; each day lists what happened: births, deaths, battles, offices taken, organisations formed, letters sent, construction started. Fed by the atlas's records, the registers (17,000+ dated births), SAHO's 17,600 dated events and Wikidata.
3. **A living world map (D30–D34).** The ocean around the country with depth and currents; ships at sea when they sailed (the *Drommedaris*, *Reijger* and *Goede Hoop* in 1652); dams that stay full once built; floods drawn where the water stood, with a depth gauge beside a human figure; towns drawn as shapes that grow; named mountain ranges and peaks; vegetation that looks like foliage.
4. **Much more content, in tiers (D35).** Researched *records* (sourced, bilingual, verified) sit on top of *index entries* (dated facts from SAHO, Wikidata and Wikipedia, credited and marked unverified) and the *registers* (everything still to do). Every province gets many points of interest and "did you know" facts (D37); every battle in Wikipedia's list gets a record and the major ones a full battle plan (D38); the owner's reading list (`docs/owner-links.md`, 80+ articles) is worked through.
5. **Plainer type (D27):** a clean condensed sans for headings and a sans for text, instead of ornate serifs.

The roadmap (§10) is rebuilt as **tracks** that run side by side, each split into sessions small enough to finish and log. The owner's standing rule still holds: order does not matter as long as everything is logged.

---

## 1. Decisions so far

| # | Decision | Why |
|---|----------|-----|
| D1 | **A responsive website, not a native app.** It works on phone, tablet and desktop, and can be installed to a home screen later as a PWA. | No app-store approval or fees. An update goes live the moment it's pushed. One codebase. |
| D2 | **Home: a public GitHub repo (`divan-vdb/sa-history-atlas`) served free by GitHub Pages** (`divan-vdb.github.io/sa-history-atlas`, custom `.co.za` domain optional later). | Full version history. Independent of any one tool or account. Free hosting. The public can report errors through GitHub Issues. Claude can clone, edit and push in each session. |
| D3 | **No build step**: plain HTML, CSS and ES modules, with libraries *vendored* (copied into `/vendor`, pinned versions). | Nothing to install. It will still run in 10 years, and any developer can pick it up. |
| D4 | **Map engine: MapLibre GL JS** (WebGL, BSD licence). The historical layers are drawn from our own GeoJSON. An optional "modern reference" basemap uses free OpenFreeMap tiles. | Smooth zoom and drag, fast time filtering, handles thousands of markers and polygons. |
| D5 | **Timeline: a custom D3 scrubber**, with play, rewind, fast-forward, speed, era jumps and an event-density strip. | Full control over the non-linear time scale. |
| D6 | **The data is the product.** One record per line in JSON files split by domain and era, validated by a schema on every push. | Sessions only load the files they touch, which saves usage. Errors are caught automatically. |
| D7 | **Grokipedia is not used as a source.** Wikipedia is a starting map only: we follow its citations to the underlying sources. | Grokipedia is AI-generated and largely derived from Wikipedia, with documented errors and weak sourcing. It is not an independent check. |
| D8 | **No embedded portrait photos of real people supplied by Claude.** Person cards link out to the person's Wikipedia or Commons page. The owner may add portrait files to `/media/people/` himself. People appear in the app as stylised 3D figures and busts, labelled "artistic reconstruction". | Claude's policy. It also keeps the licensing clean. |
| D9 | **Game-style presentation** (§12): the map is the game world; people and monuments are clickable pieces; panels are era-styled "dossiers"; sound effects; the paper gets younger as time moves forward. | Owner's direction, 3 Dec 2026. |
| D10 | **3D: Three.js** in the dossier viewer, plus a few 3D landmarks on the map at high zoom. Base assets come from **Quaternius CC0** packs and are reshaped in Blender (bpy) and glTF-Transform. Owner-supplied assets override any default. | Free for commercial use. Matches the requested look. Light enough for the web. |
| D11 | **Era skins are procedural** (SVG filters and CSS variables blended by year), not image files. | Small downloads, sharp on any screen, smooth transitions between eras. |
| D12 | **The timeline scrubs by month and year** (from 1488 on; the deep past moves in years). **Records keep the exact day**, and cards show it in full ("5 August 1962"). | Fine enough to follow people month by month without a cluttered slider. |
| D13 | **People move around the map** (§6.1): every person's character appears where they were at the selected month, built from dated, sourced "appearances". Applies to all people, not just Kruger and Mandela. | Owner's direction, 3 Dec 2026. |
| D14 | **Open-licence images only** (§8). No stock-agency thumbnails or watermarked previews (Getty, iStock, Shutterstock, Alamy). | Those images are copyrighted. A watermark marks an unlicensed preview, not a free one. |
| D15 | **Landmarks are living objects** (§6.2): monuments, forts, blockhouses, dams, bridges, passes, railways, lighthouses and public buildings each have a life story. They are planned, built, opened or unveiled (with the ceremony and who was there), damaged, restored, renamed or removed, and each has a **status today** (standing, museum, ruin, gone). | Owner's direction, 3 Dec 2026. |
| D16 | **Bilingual: English and Afrikaans.** An EN/AF toggle switches the interface and all content. Every record carries both languages. Afrikaans names and spelling follow **Afrikaans Wikipedia** (af.wikipedia.org); where it is silent or inconsistent, the official *Afrikaanse Woordelys en Spelreëls* (Taalkommissie) decides. Place names follow the chosen language (Kaapstad / Cape Town, Vrystaat / Free State); original-language names (Dutch, isiZulu, isiXhosa, Sesotho …) are kept as alternative titles. | Owner's direction, 3 Dec 2026. |
| D17 | **Board look.** The map is a game-board diorama like the owner's sample: South Africa, Lesotho and Eswatini as a raised, textured slab with earth walls and a tilted camera; the top is coloured by biome (true to South Africa), with real mountain relief from elevation tiles, all nine provinces, and teardrop pins. The era styles of §12.1 become tints and paper effects over this board. | Owner's direction and sample image, 3 Dec 2026. |
| D18 | **Complete coverage.** The atlas aims for *every* person and topic in South African history, not a curated sample ("from Sarah Baartman to J.G. Strijdom"; "all notable public figures in all categories; do not overlook anyone"; "leave no stone unturned"). A **people register** and a **topic register**, built by a Wikidata scan on GitHub's runner, list everything with a status per line (listed → researched → verified → on the map). Data sessions are sized by the registers and split a/b/c as needed. Every owner request is also logged in `04-owner-requests.md`. | Owner's direction, 3 Dec 2026. |
| D19 | **The viewer is always in control.** The atlas opens paused. The timeline plays only when the viewer presses Play; the camera never flies by itself (no automatic flyovers on era changes; tours start only when the viewer starts them); nothing loops while the viewer is not acting (ceremony pulses stop after a few seconds). | Owner's direction, 3 Dec 2026: "map must not auto play, must just give viewer full control". |
| D20 | **Viewer-driven animation** (§6.3). Things animate *in response to the viewer moving time*: dams fill with water up the valley after their walls are completed, roads and railways draw themselves along their course, and events flash as the viewer passes them, styled by category. Each animation is labelled an illustration on its card. Reduced-motion settings are respected. | Owner's direction, 3 Dec 2026: "as the viewer scrolls the elements can very well animate when triggered". |
| D21 | **Categories** grow from 16 to 21 (§9): Infrastructure, Discoveries & inventions, Fauna & flora, Sport, and Crime & justice are added; Wars, Leaders and Monuments are relabelled as Warfare, Politics and Monuments & landmarks. | Owner's direction, 3 Dec 2026. |
| D22 | **The whole country first; more detail as you zoom.** Provinces, then cities, then towns and villages, each town from its founding year under its name at the time. | Owner, 4 Dec (06:10). |
| D23 | **Biome texture from open data** (RESOLVE Ecoregions 2017, CC BY 4.0) until SANBI permits VEGMAP 2018. | SANBI's terms forbid redistribution without permission. |
| D24 | **In-game look:** dark war-table theme, wider dossier, category emblems on pins, red timeline handle, HUD, callouts, ambient sound (off until turned on), credits to D. van den Berg, Contribute dialog. | Owner, 4 Dec (06:57) and mockups. |
| D25 | **Battle plans:** sides, commanders, strength, losses, time of day, duration, weather, terrain, cause, negotiations; a phased tactical overlay the viewer steps through. Disputed figures shown as estimates with ranges. | Owner, 4 Dec (06:57). |
| D26 | **Points of interest and images:** places and events from Wikidata/Wikipedia in every province, marked unverified; images only from Wikimedia Commons under free licences, never of people. | Owner, 4 Dec (06:57). |
| D27 | **Plainer type.** Headings, HUD and labels in a condensed sans (Barlow Condensed); text in Barlow. No decorative capitals. Era skins (§12.1) may still tint and age the paper, but not swap in ornate faces. | Owner, 4 Dec (10:31): "a little less serif and ornate". |
| D28 | **Calendar of days.** The month and year on the timeline are buttons. They open a calendar of that month (and a year view of its months); each day lists its entries by type: events, battles, births, deaths, offices, organisations, laws, constructions, letters and documents. An entry jumps the map to that day and opens its card. Sources: records, registers, SAHO dated events, Wikidata. | Owner, 4 Dec (10:31). |
| D29 | **Storylines and connections.** Records carry typed **links** (caused, led to, responded to, planned, carried out, supplied, member of, tried in, amnesty hearing, commemorated by, part of, ended by …), each with evidence and a status. A **story** is an ordered chain of steps with a narrative, the motives in the actors' own recorded words where possible (court records, TRC hearings, memoirs) and the findings of courts and commissions; contested motives are shown as labelled perspectives with their evidence. On the map, story mode draws numbered steps and arrows between their places; the panel shows the chain; a **connections web** shows everything linked to a record. | Owner, 4 Dec (10:31): "show how people, events, wars, treaties, meetings connected … almost as if to create a storyline". |
| D30 | **The ocean and the coast.** Sea around the board with depth bands, currents (Agulhas, Benguela), named waters, coastal features. **Ships at sea:** voyages are routes at sea with dates; vessels appear on them when they sailed (e.g. the *Drommedaris*, *Reijger* and *Goede Hoop*, arriving in Table Bay on 6 April 1652). Shipwrecks sit where they sank. | Owner, 4 Dec (10:31). |
| D31 | **Water through time.** A dam's reservoir stays visible from completion onward (and is removed if the dam is). **Floods** are temporary water areas for their dates, drawn where sources place the water, with an on-map legend: a human figure of normal height beside a ruler at the recorded water level. Fires and droughts follow the same pattern (temporary areas). | Owner, 4 Dec (10:31). |
| D32 | **Towns as shapes.** Every town gets a founding year (from Wikipedia infoboxes and sources, replacing the "undated until 1950" stopgap). Built-up outlines come from the Global Human Settlement Layer (JRC, CC BY 4.0) for 1975–2020 in five-year steps, so cities visibly grow; before 1975 towns show as markers (historic footprints for the main cities later, from out-of-copyright maps). | Owner, 4 Dec (10:31): "I still do not see towns and cities outlined." |
| D33 | **Mountains and landforms.** Named ranges labelled along their length, peaks with heights, passes; stronger relief. | Owner, 4 Dec (10:31). |
| D34 | **Vegetation:** foliage clusters drawn by biome (thicket, savanna trees, fynbos, grassland tufts, forest canopy), not lollipop trees. | Owner, 4 Dec (10:31). |
| D35 | **Content tiers.** (1) **Records**: researched, bilingual, two sources incl. Tier A, on the map; (2) **index entries**: dated facts from SAHO, Wikidata and Wikipedia with title, date, place and link, credited and marked "not yet verified", shown in the calendar, search and as faint points; English-only entries are flagged in Afrikaans mode until translated; (3) **registers**: everything still to do. Index entries are promoted to records as they are researched. | Scale: tens of thousands of dated facts cannot all be hand-written at once, but none should be left out. |
| D36 | **SAHO as a source.** SAHO is used through the routes it documents for programs (Timeline API, page JSON-LD), one request at a time; every item credits SAHO and links to its page; SAHO-derived files keep SAHO's CC BY-NC-SA 4.0 licence; its archive items (mostly other people's copyrighted material) are only listed and linked. SAHO stays Tier B. The owner notifies SAHO, as its policy asks (draft supplied). | SAHO policy and llm.txt, checked 4 Dec 2026. |
| D37 | **"Did you know" facts** for every province, town, person and site (e.g. Brits: the first cloned animal in Africa, a cow; J.B.M. Hertzog: his supporters invented the Hertzoggie). Each fact is sourced; shown on cards and as a deck per province. | Owner, 4 Dec (10:31). |
| D38 | **Every battle.** Every battle in Wikipedia's *List of battles in South Africa* (and the frontier, Zulu, Basotho, Pedi and Boer war lists) gets a record: why it happened, who started it, intentions, forces, commanders, outcome; the major ones get a full battle plan (D25). The commando system is explained in its own records. | Owner, 4 Dec (10:31). |

---

## 2. Scope principles

1. **Whole-country story.** San and Khoikhoi; the Bantu-speaking kingdoms (Zulu, Xhosa, Sotho, Pedi, Venda, Tswana, Swazi, Ndebele, Tsonga); enslaved people and the Cape Muslim community; Dutch, Huguenot and German settlers and Afrikaners; British settlers; Indian South Africans; immigrants from everywhere who shaped the country; the liberation movements. Each event is told from the sides that lived it. Historic Black figures from first contact to today are a named priority (D18).
2. **Time span:** a deep-past prologue (Cradle of Humankind, Blombos), then 1488 to 31 Dec 2023.
3. **Contested topics** carry labelled perspectives, never one voice. Commemorations get dual names where they exist (Blood River / Ncome; Day of the Vow / Day of Reconciliation).
4. **Rumours and myths** live in their own layer ("Claims & controversies"). Each one has the claim, who made it and when, the evidence for and against, and a rating.
5. **Our own words.** Summaries are written fresh, never pasted from sources. Quotes are short, attributed and rare.
6. **Precision is honest.** Every date and location records its precision, and every number keeps its range and the source of each value.
7. **Complete coverage (D18).** Nothing is left out silently: if it is in the registers, it has a status, and the status shows how far it has got.
8. **Motives and blame are evidenced, not asserted.** "Who caused what, and why" is answered from court judgments, commission findings (e.g. the TRC), the actors' recorded statements and historians, each named; where motives are disputed, each reading is a labelled perspective with its evidence.
9. **Nothing is left out because of scale (D35).** What cannot yet be researched still appears as a credited, unverified index entry.
10. **Crime and violence are told with dignity.** Crimes (including serial killings), executions and extremist violence are documented from court records and reliable sources, without graphic detail or glorification; victims are named only where that is already public and respectful.

---

## 3. Platform facts (checked 3 Dec 2026)

- Claude's workspace **can** reach GitHub (raw files, cloning) and the npm and PyPI registries. That is enough for Natural Earth geodata, MapLibre and D3.
- Claude's workspace **cannot** download from upload.wikimedia.org, naturalearthdata.com, Wikidata, SANBI or the AWS elevation tiles. GitHub Actions do these downloads instead (terrain tiles → `terrain-raw` branch; register scan → `registers-raw` branch; media → `fetch-media.yml`).
- WebSearch and WebFetch can read Wikipedia, SAHO, SAHRIS, Britannica, archive.org and university repositories.
- GitHub is linked: account `divan-vdb`, push access confirmed. The Pages API is blocked from the workspace, so the owner switches Pages on once by hand.
- Claude's workspace **can** install `three` and `@gltf-transform/cli` (npm) and Blender as a Python module (`bpy`, PyPI). It **cannot** reach quaternius.com, poly.pizza or kenney.nl. The owner downloads asset packs once and attaches them.
- Quaternius packs (e.g. Universal Base Characters, glTF format, ~13k triangles per character) are licensed **CC0**, free for commercial use.
- **SAHO** documents a Timeline API (`/api/timeline/v2/index`, `/api/timeline/v2/events/{decade}`: ~17,600 dated events with sources), JSON-LD on every page (~10,800 biographies, ~1,900 places with coordinates) and a citation API; robots.txt allows crawling with a 1-second delay; bulk datasets on request from info@sahistory.org.za. Reached from GitHub Actions (`fetch-saho.yml`).
- **GHSL** built-up grids (JRC, CC BY 4.0) and **Wikipedia/Wikidata** are reached from GitHub Actions (`fetch-ghsl.yml`, `fetch-wiki.yml`, `fetch-poi.yml`, `fetch-registers.yml`, `fetch-places.yml`). Natural Earth (incl. bathymetry and geographic regions) comes straight from its GitHub repository.
- If a quick private preview is ever wanted, a Claude artifact can mirror the site. Artifacts cannot load remote images or tiles, though, so GitHub Pages stays the real home.

---

## 4. Repository layout

```
sa-history-atlas/
├─ index.html              app shell
├─ css/atlas.css
├─ js/
│  ├─ main.js              boot, state, URL hash (#y1891-12/<record-id>/af)
│  ├─ map.js               MapLibre setup, layers, markers
│  ├─ board.js             the board look: biome texture, trees, pin icons (D17)
│  ├─ anim.js              viewer-driven animation: dams, routes, crossing flashes (D20)
│  ├─ timeline.js          scrubber, play/rewind/FF, era chips, density strip
│  ├─ lifecycle.js         visibility & persistence rules (§6)
│  ├─ panels.js            detail drawer, pinned cards, sources, perspectives
│  ├─ hud.js               "State of the nation" (names, flags, arms, anthem, capital, currency)
│  ├─ leaders.js           who-was-in-charge strip
│  ├─ filters.js, search.js, list-view.js (accessible table mode)
│  ├─ skins.js             era skins: paper ageing, type, colour, map style blended by year
│  ├─ dossier.js           game-style person/place codex (§12.2)
│  ├─ viewer3d.js          Three.js viewer for figures, busts, monuments
│  ├─ map3d.js             3D landmarks on the map (MapLibre custom layer), terrain
│  ├─ audio.js / sound.js  UI sounds + era ambience, volume and mute
│  ├─ battle.js            battle plans and tactical overlays (D25)
│  ├─ calendar.js          calendar of days from the month and year (D28)
│  ├─ story.js             storylines on the map and in the panel (D29)
│  ├─ web.js               connections web for any record (D29)
│  ├─ water.js             ocean, dams that stay full, floods with the depth gauge (D30, D31)
│  ├─ ships.js             vessels on their voyages (D30)
│  └─ tours.js             guided stories, started by the viewer (later)
├─ assets/
│  ├─ 3d/people/<person-id>.glb · 3d/monuments/<id>.glb · 3d/props/
│  ├─ audio/ui/ · audio/ambience/<era>/
│  ├─ fonts/ · glyphs/     self-hosted type
│  ├─ i18n/en.json · i18n/af.json   interface text in both languages
│  └─ CREDITS.json         every non-original asset: author, licence, source
├─ data/                   one JSON array per file, one record per line
│  ├─ events-00-deep-past.json … events-09-democracy.json
│  ├─ people.json  appearances.json  places.json  sites.json  laws.json
│  ├─ polities.json  offices.json  symbols.json  claims.json
│  ├─ routes.json          trek routes, campaigns, roads, railways, life paths
│  ├─ registers/           people and topic registers with a status per line (D18)
│  ├─ stories.json         storylines (D29); links live on the records themselves
│  ├─ calendar/            index entries by period for the calendar (D28, D35)
│  ├─ saho/                SAHO-derived index files (CC BY-NC-SA 4.0, credited per item, D36)
│  └─ sources.json         bibliography; records cite source ids
├─ geo/                    base geography (TopoJSON), terrain tiles, anim.geojson (D20), places, poi, biomes, battles/,
│                          urban/ (built-up outlines by epoch, D32), sea.geojson (depth bands, D30), voyages.geojson,
│                          mountains.geojson (D33), floods/ (D31), time-sliced polity shapes
├─ media/                  flags (SVG drawn from specs), coins, monuments (licensed files + credits)
├─ vendor/                 maplibre-gl, d3, topojson-client, fuse.js (pinned)
├─ schema/record.schema.json
├─ scripts/                validate-data, test-engine, build-terrain, build-anim, fetch-registers …
├─ .github/workflows/      validate-data.yml, fetch-terrain.yml, fetch-registers.yml, check-links.yml, fetch-media.yml
├─ docs/                   copies of this plan, the inventory, the progress log, the owner requests register, CONTRIBUTING
└─ LICENSE (code: MIT) · CONTENT-LICENSE (text: CC BY 4.0; images: per file)
```

---

## 5. Data model

Every record shares one core shape. Fields specific to a kind are added on top.

```json
{
  "id": "evt-1838-ncome",
  "kind": "event|battle|war|disaster|law|ceremony|person|appearance|place|site|polity|office-term|symbol|economy|claim|route",
  "title": "Battle of Blood River / Ncome",
  "alt_titles": ["Slag van Bloedrivier", "iMpi yaseNcome"],
  "start": "1838-12-16", "end": "1838-12-16",
  "date_precision": "day|month|year|decade|century|approx",
  "loc": {"lat": -28.10, "lng": 30.54, "precision": "exact|town|region|approx"},
  "polity_ids": ["natalia", "zulu-kingdom"],
  "cats": ["wars", "african-kingdoms"],
  "tags": ["day-of-the-vow"],
  "prominence": 5,
  "persist": "auto|always|until:1900|never",
  "summary": "2–3 sentences, own words.",
  "detail": "Optional longer text.",
  "figures": [{"label": "Zulu dead", "value": "c. 3,000", "note": "Trekker estimate; disputed", "src": ["src-x", "src-y"]}],
  "people": ["per-andries-pretorius", "per-dingane"],
  "related": ["site-voortrekker-monument", "site-ncome-museum"],
  "perspectives": [{"view": "Afrikaner commemoration", "text": "…"}, {"view": "Zulu memory / Ncome Museum", "text": "…"}],
  "status": "verified|single-source|contested|claim",
  "discrepancies": [{"field": "figures[0]", "values": [{"value": "3,000", "src": ["…"]}, {"value": "…", "src": ["…"]}]}],
  "sources": ["src-saho-ncome", "src-britannica-blood-river"],
  "media": [{"file": "media/…", "credit": "", "licence": "", "source_url": ""}],
  "anim": {"type": "fill|draw", "from": "1971", "to": "1973", "geom": "dam-gariep", "note": "Illustration: …"},
  "i18n": {"af": {"title": "Slag van Bloedrivier / Ncome", "summary": "…", "detail": "…"}},
  "updated": "2026-12-03"
}
```

**Kind extras**
- **person:** born and died (date and place ids); aliases ("Oom Paul"); roles (office-term ids); family (parents, spouses, children ids); ancestry (origin such as Dutch, Huguenot or German, immigrant ancestor, arrival year); `portrait_link` (an article URL, never an image URL); `life_path` (route id).
- **place:** `names_over_time` such as `[{"name":"Lyttelton","from":"1904","to":"1967"},{"name":"Verwoerdburg","from":"1967","to":"1995-06-28"},{"name":"Centurion","from":"1995-06-28"}]`. Labels on the map change as you scrub.
- **site** (any landmark; replaces the narrower "monument"): `site_type` (memorial, statue, fort, blockhouse, dam, bridge, mountain pass, railway or station, lighthouse, harbour, public building, place of worship, mine, museum, cemetery, battlefield, rock-art site …); `phases: [{type: planned|construction|completed|documented|unveiled|opened|damaged|restored|extended|event|renamed|removed|destroyed, date, note, sources}]` (`extended` is later building work on a site already standing, `event` something that happened there; neither changes how the site is drawn, and only a phase's `people` put someone on the map, on that phase's dates); `ceremonies` (event ids, each with participants, so people appear there); `names_over_time`; `builders` (designer, engineer, contractor); `dimensions` (for 3D models); `status_today` (standing, museum, renovated, ruin, gone) with visiting notes; heritage grade (SAHRA Grade I/II/III, provincial, World Heritage) and declaration date; SAHRIS id; `commemorates` (event ids, drawn as a link line); `field_notes` (interesting facts, each sourced); for monuments also **why it was built, its budget and final cost, the years it took, and where its stone came from** (owner request, 3 Dec 2026).
- **polity:** type (kingdom, colony, republic, union, homeland, province), names, capitals and symbols over time, `shapes: [{from, to, geo_id, accuracy:"approx|good"}]`.
- **office-term:** office ("State President, ZAR"; "Prime Minister of the Union"…), person id, start, end, acting flag.
- **symbol:** flag, arms, anthem, currency, country name or capital; polity id; from and to; adopting law; svg file.
- **claim:** claim text, origin (who, when), evidence for, evidence against, scholarly view, rating `documented|disputed|unsupported|debunked`.
- **route:** a road, railway, trek or campaign with a geometry in `geo/anim.geojson` and usually an `anim` block of type `draw`.
- **appearance** (where a person was, and when): `{"id":"app-kruger-1891-12-paardekraal","kind":"appearance","person":"per-paul-kruger","start":"1891-12-16","end":"1891-12-16","date_precision":"day","loc":{…},"place":"plc-krugersdorp","activity":"Unveils the Paardekraal Monument","role":"State President","event":"site-paardekraal-monument","sources":[…]}`. A **stay** is the same record spanning a range, e.g. Mandela on Robben Island 1964–1982, or Kruger at Pretoria as president. Events list their participants as `people: [{"id":…, "role":…}]`, and an appearance is generated for each one automatically.

- **links** (on any record, D29): `[{"type": "led_to|caused|responded_to|planned|carried_out|supplied|member_of|tried_in|amnesty|commemorated_by|part_of|ended_by|influenced|related", "to": "<record id>", "note": "…", "note_af": "…", "src": [...], "status": "verified|single-source|contested|claim"}]`. Reverse links are derived.
- **story** (D29): `steps: [{n, record?, date, place?, title, text (+_af), src}]`, `motives: [{who, stated, src, finding?}]`, `perspectives`, `cast` (people with roles), `aftermath`.
- **vessel / voyage** (D30): a vessel record (type, owner such as the VOC, built, fate) and voyages as routes at sea with dated waypoints; the vessel shows at its interpolated position.
- **flood** (D31): `water: {geom, from, to, peak_depth_m, depth_src, gauge_note}` plus areas affected; the gauge compares a 1.7 m figure with the recorded level.
- **facts** (D37): `[{text, text_af, src}]` on places, people and sites.
- **index entry** (D35): `{date, precision, title, place?, loc?, type, source: "saho|wikidata|wikipedia", url, credit}`; no AF text needed until promoted.

**Source record:** id, title, author or publisher, url, type (`primary|official|academic|reference|secondary|news`), tier (A/B/C, see §7), accessed date.

---

## 6. Time engine & persistence

**Scale (piecewise, non-linear):** 3 million years ago to 100,000 years ago (6% of the track), 100,000 years ago to 1 CE (6%), 1 CE to 1487 (8%), and 1488 to 2023 (80%, linear). Era chips jump straight to: Deep past · First contacts · VOC Cape · British Cape & frontier · Mfecane & Great Trek · Republics & minerals · Anglo-Boer War · Union · Apartheid · Democracy.

**Resolution:** from 1488 onward the slider snaps to **months** and reads "Dec 1891". Before that it moves in years. Records store the exact day; the card shows the full date and the slider shows the month.

**Controls:** drag the handle; Play and Reverse-play; speed (1 month, 6 months, or 1, 5, 10 or 25 years per second); step ±1 month, ±1 year and ±1 event; keyboard shortcuts (← → months, Shift+← → years, Alt+← → events, Space plays); "window" mode that shows only a span such as Oct 1899–May 1902. **The atlas opens paused, and nothing plays, flies or loops unless the viewer starts it (D19).**

**Lifecycle of a marker at the selected year** (rules live in `lifecycle.js`):

| Prominence | Before start | During | After end |
|---|---|---|---|
| 5 (nation-defining) | hidden | full colour, pulse on entry | **always visible** as a landmark, label at all zooms |
| 4 (major) | hidden | full | stays as a muted landmark; label at mid zoom |
| 3 | hidden | full | ghost dot for 50 years, then hidden |
| 2 | hidden | full | fades over 10 years |
| 1 | hidden | full | hidden at once (shown when filtered or zoomed in) |

`persist` overrides the table. Monuments appear on their unveiling date and stay until they are removed (e.g. a statue taken down). A toggle offers **"Everything up to this year"** versus **"Only this period"**.

### 6.1 People on the move
- **Each person's character** (3D figure, medallion or the owner's portrait) stands where they were in the selected month. Scrub to **Dec 1891** and Kruger appears at Krugersdorp beside the Paardekraal Monument he unveiled on 16 Dec 1891. Scrub on, and he appears wherever his next dated appearance puts him: Pretoria, a Free State meeting, and so on. Scrub to **Aug 1962** and Mandela appears on the R103 near Howick, where police stopped his car on 5 Aug 1962. A pin marks the capture site, with the full date on the card.
- **Between appearances**, the character waits at the latest known place for that period: a stay such as a home, office or prison, or the last dated appearance. A dotted trail shows where they have been. When the viewer plays the timeline, they **travel along the trail** to the next place.
- **Honesty about gaps:** a character is solid only when a sourced appearance or stay covers that month. Otherwise they show faded, with "location uncertain", or are hidden; we never invent a location.
- **Crowds:** several people at one place and month form a "gathering" token (e.g. the Vereeniging peace talks, May 1902) that fans out when clicked. By default only prominence 4–5 people show; a People filter reveals the rest, and zooming in shows more.
- **Coverage tiers:** **Tier 1** (~40 central figures) get full month-level itineraries; **Tier 2** (~150) get every event they took part in plus their main stays; **everyone else** appears at the events they're linked to.

### 6.2 Landmarks through time
- A site appears when **construction starts**, as a scaffold icon (or a 3D model rising floor by floor in Cinematic mode). It becomes solid on **completion**.
- **Ceremonies** (foundation stones, unveilings, openings, inaugurations, re-dedications) pulse on the map when the viewer arrives at their month, with the people who attended standing at the site. Example: Dec 1891, Kruger unveils the Paardekraal Monument.
- **Damage, removal or destruction** turns the marker into a ruin or ghost with the date and reason. Example: Schoeman's first dam washed away; the Burgersdorp language monument removed during the war.
- **"Standing today" filter:** shows only what still survives, labelled intact, museum, renovated or ruin, with visiting notes. It works as a heritage-travel map as well as a history map.
- Every site dossier carries **field notes** (interesting facts with sources), its builders, dimensions, heritage status and the events it commemorates.

### 6.3 Viewer-driven animation (D20)
- **Fill (dams):** the reservoir outline is cut into stages that spread out from the dam wall; as the viewer moves past the completion date the water rises up the valley, stage by stage. Example: Gariep (1971–73), Vaal (1938–40).
- **Draw (routes):** a road, railway, trek or campaign draws itself along its course between two dates, with a marker at its head. Example: the N1 across the 1970s.
- **Crossing flashes:** when the viewer's own time movement (dragging, stepping, or playback the viewer started) passes an event, it flashes in its category's style. No flashes on jumps of more than 25 years, at most six at a time, none with reduced motion.
- **Honesty:** every animated record carries a note, shown on its card, explaining what the animation does and does not show (e.g. "it does not show the measured filling of the dam").
- **Later (S12–S20b):** trek routes moving, railway lines laid section by section with their opening dates, battle movements, cities growing, all dams and passes.

**Live panels at the selected year:**
- **State of the nation:** which polities exist, with their names, flags, arms, anthems, capitals and currency.
- **Who was in charge:** a row per office active that year. For 1880 that means the British monarch, the Cape Governor and Prime Minister, the Natal Governor, the OFS President, the ZAR Triumvirate, the Zulu king, the Basotho paramount and others.

---

## 7. Accuracy protocol

**Source tiers**
- **A:** primary documents, official registers (SAHRA/SAHRIS, gov.za, statutes), museum and monument bodies, academic books and journals, Britannica, period newspapers (e.g. Papers Past), published memoirs (archive.org).
- **B:** SAHO, Wikipedia (follow its citations), reputable news.
- **C:** blogs, commercial sites, forums, AI-generated encyclopedias. **Never enough on their own.**

**Rules**
1. Every date and every figure needs **two independent sources, at least one Tier A**. Otherwise the status is `single-source` and the card shows it.
2. **Conflicts are never silently resolved.** Both values are stored in `discrepancies` and shown on the card ("Sources differ: 26,370 vs 26,251"). The progress log keeps a register of every one found.
3. Numbers about deaths, casualties and populations always carry the range, the method and who counted.
4. Every session ends with a **figures-and-dates check**: re-open the sources for every number and date added.
5. **Independent audit (Session 23):** a separate agent that never saw the build re-verifies all prominence 4–5 records and all figures.
6. The live site has a **"Report an error"** link on every card that opens a pre-filled GitHub Issue. Corrections go into `docs/corrections-log.md`.

---

## 8. Images & media

- **Flags:** drawn by Claude as clean SVGs from official specifications (VOC/Prinsenvlag, Batavian, Union Jack pre- and post-1801, OFS 1857, ZAR Vierkleur 1858, Natalia, Stellaland, Nieuwe Republiek, the Union Red Ensign variants, 1928–1994, 1994–).
- **Coats of arms, coins, monuments, historic maps:** public-domain or CC-licensed files from Wikimedia Commons. Claude's workspace can't download them, so `media/manifest.json` lists the Commons file names, licences and credits. A **GitHub Action (`fetch-media.yml`) downloads them into the repo** on GitHub's servers. The site then self-hosts every image, so nothing breaks if a link dies.
- **Portraits:** each person card has a "Portraits & biography" link out. Claude does not add portrait photos. The owner may drop his own files into `/media/people/<person-id>.jpg`, and the card shows them automatically, with a credit line, if present.
- **Credits panel:** every image shows its author, licence and source link.
- **Allowed image sources** (public domain or open licence, checked per file): Wikimedia Commons (PD and CC files only), Library of Congress ("no known restrictions"), Smithsonian Open Access (CC0), Rijksmuseum (public-domain works), British Library and other Flickr Commons collections, Internet Archive scans of pre-1929 books, Europeana (filtered to PD/CC), and national archives where the item is marked out of copyright. Owner-made or owner-licensed files are always allowed.
- **Never used:** stock-agency previews or thumbnails (Getty, iStock, Shutterstock, Alamy, etc.), watermarked images, or anything whose licence can't be confirmed.

---

## 9. Category layers (filterable, colour-coded; 21 since D21)

1. Deep past & first peoples
2. Exploration & first contact
3. African kingdoms & polities
4. Settlers, slavery & migration (incl. Huguenots, 1820 Settlers, Indian indenture, Great Trek, immigrants)
5. Warfare: wars & battles (sub-filters: Khoikhoi–Dutch, Frontier Wars, Mfecane/Difaqane, Trek conflicts, Anglo-Zulu, Anglo-Boer I & II incl. foreign contingents such as the Australians, 1914 Rebellion, World Wars, Border War, armed struggle)
6. Concentration & internment camps (Boer and Black African camps, POW camps abroad)
7. Politics, leaders & government (incl. meetings, conventions, pacts and accords)
8. Laws & legislation (incl. pass laws from first to last)
9. Borders, states, names & symbols
10. Economy, trade & currency (diamonds, gold, imports and exports, coins, from the rixdollar to the rand)
11. Disasters & epidemics
12. Monuments & landmarks (memorials & statues; forts & blockhouses; public buildings; places of worship; museums; cemeteries & battlefields; rock-art sites; heritage grade; **standing today**)
13. **Infrastructure: roads, rail, dams & power** (dams & water schemes; national roads; bridges & passes; railways & stations; lighthouses & harbours; mines; power stations)
14. **Discoveries, science & inventions** (fossil sites, mineral finds, scientific and medical firsts, South African inventions and their inventors, innovation under sanctions)
15. **Fauna, flora & conservation** (national parks, extinctions, endemic species, World Heritage natural sites)
16. **Sport & sporting heroes** (the Springboks and other national teams, world titles, sporting isolation)
17. **Crime, justice & punishment** (major trials, capital punishment from first to last execution, notorious crimes told with dignity, policing)
18. Resistance & liberation (incl. the Black Sash, anti-pass campaigns)
19. Culture, faith, language & education (incl. broadcasting: radio 1936, television 1976, news readers)
20. Families & ancestry (incl. the oldest Afrikaans surnames, as claims until sourced)
21. Claims, myths & controversies

---

## 10. Roadmap (v3: tracks)

Work runs in **tracks**. Each track is split into sessions small enough to finish, push and log; any track can go next (the owner has said order does not matter as long as everything is logged). Every session ends by pushing to GitHub and updating `03-progress-log.md` and `04-owner-requests.md` in the repo and in this project.

**Done so far:** S0 plan · S1 foundation · S1b registers and the owner's first topics (89 records) · S1c in-game look, battle plans (Ncome, Blaauwberg), 1,535 points of interest, Commons images.

### Track A · The world map
| # | Session | Delivers |
|---|---|---|
| A1 | Type and labels | Plainer fonts (D27), full month names, "1 jaar / 2 jare" |
| A2 | Ocean and coast | Depth bands, currents, named waters, foam line; ships layer and the 1652 voyage (D30) |
| A3 | Towns as shapes | Founding years for all towns (Wikipedia infoboxes), GHSL outlines 1975–2020, town cards with facts (D32, D37) |
| A4 | Mountains and foliage | Named ranges and peaks, stronger relief, foliage by biome (D33, D34) |
| A5 | Water through time | Dams stay full; floods with gauge: Laingsburg 1981, Natal 1987, KZN 2022, Western/Eastern Cape 2023; then droughts and fires (D31) |
| A6 | Borders engine | Time-sliced polity shapes (old S7) |
| A7 | Voyages at sea | Dias, Da Gama, VOC fleets, 1820 Settlers, *Birkenhead*, *Waratah*, *Mendi*, shipwrecks (D30) |

### Track B · Time and connections
| # | Session | Delivers |
|---|---|---|
| B1 | Calendar of days | Month and year buttons, calendar pop-up, day lists by type, jump to day (D28) |
| B2 | Storyline engine | Links on records, story mode on the map, story panel, connections web (D29) |
| B3 | Storylines I | Chris Hani's assassination (first), then Retief → Ncome, Jameson Raid → Second Boer War, Sharpeville, Soweto 1976, the Rivonia Trial, Maritz Rebellion |
| B4 | Search | One search over records, index entries and registers |
| B5 | State of the nation and leaders | Names, flags, arms, anthems, capitals, currencies; every office-holder (old S8) |

### Track C · Data pipelines (GitHub Actions → index entries, D35)
| # | Session | Delivers |
|---|---|---|
| C1 | SAHO | Dated events → calendar; places → points of interest; biographies → people register with SAHO links (D36) |
| C2 | Wikipedia text | Town founding dates, "did you know" candidates, the owner's reading list parsed into the topic register (D37) |
| C3 | Battles | Every battle in the lists → skeleton records with dates, places and sides (D38) |
| C4 | Heritage | SAHRA national and provincial heritage sites; cemeteries; monuments (old S20a) |
| C5 | Built-up areas | GHSL outlines (D32) |

### Track D · Researched records, era by era (old S9–S17, now split as deep as needed)
Each era session adds records (bilingual, Tier-A checked), **storylines** (D29), **battle plans** for its major battles (D38), people's appearances (§6.1), facts (D37) and works through its share of the registers and the owner's reading list.

| # | Era | Includes (from the owner's list among others) |
|---|---|---|
| D1 | Deep past → 1652 | San, Khoekhoe, Damara, Mapungubwe, Portuguese voyages |
| D2 | VOC Cape 1652–1795 | Free burghers, the Dutch Republic and VOC, trekboers, slavery, Khoikhoi–Dutch wars, Arabic Afrikaans |
| D3 | 1795–1836 | Batavian and British Cape, frontier (Xhosa) wars, 1820 Settlers, Zulu kingdom, Mfecane |
| D4 | Great Trek 1835–1854 | Retief, Pretorius, Natalia and its annexation, Boomplaats, Sand River Convention, the Colony of Natal |
| D5 | Republics and minerals 1854–1899 | OFS, ZAR Volksraad and burghers, M.W. Pretorius, Janse van Rensburg, Joubert, Shepstone, the Genootskap van Regte Afrikaners, the gold rush, railways, Adolf Schiel, Jameson Raid |
| D6 | First Boer War 1880–1881 | Bronkhorstspruit, Laing's Nek, Majuba, Paardekraal |
| D7a–d | Second Boer War 1899–1902 | Every battle and siege (Spioenkop, Colenso I–II, Chieveley, Leliefontein, Wagon Hill …), commanders (Botha, De la Rey, De Wet, Cronjé, Meyer, Burger, Kock, Prinsloo, Snyman, Grobler, Steyn, Wessels), foreign volunteers (Ricchiardi), bittereinders, camps, Vereeniging, the Boer Argentines |
| D8 | 1902–1948 | Union, WWI, the Maritz Rebellion and Jopie Fourie, Hertzog, Kuyper's influence, the National Party, Hofmeyr |
| D9a–c | 1948–1994 | Malan, Verwoerd, Sauer, Louw, Jansen, P.G.W. Grobler, apartheid laws, resistance, the transition, Hani |
| D10 | 1994–2023 | Constitution, TRC, renamings, disasters incl. the 2022 and 2023 floods |
| D11 | Owner's topic backlog | Writers, disasters, bombings, earliest treason and murder cases, inventions, sport, Black Sash, AWB, Dadoo, Shuttleworth, Cruywagen … (see `04-owner-requests.md`) |

### Track E · Presentation (old S2–S6, S18–S19)
E1 era skins (as tints, D27) · E2 the full Dossier with the Kruger showcase · E3 3D pipeline (needs the Quaternius packs) · E4 cinematic map · E5 sound beds · E6–E7 3D rosters.

### Track F · Finish (old S20–S23)
F1 monuments and memorials in bulk · F2 forts, dams and infrastructure · F3 families and ancestry · F4 polish, tours, list mode, accessibility, performance · F5 independent accuracy audit.

**Scale (for planning):** ~17,600 SAHO dated events, ~17,200 dated births in the registers, ~10,800 SAHO biographies, 22,920 people and 9,218 topics in the registers, 1,600+ towns, ~250+ battles, 80+ articles on the owner's list. Records are added at roughly 60–90 per data session; index entries arrive by the thousand from the pipelines.

---

## 11. How each session runs (to save usage)

1. Read **only** this plan (§§1, 4–8, 10–12), `03-progress-log.md`, `04-owner-requests.md`, and the inventory section for that session.
2. Clone the repo. Open only the files the session changes.
3. Research: Wikipedia for orientation, then Tier-A sources, recording a source id for every fact.
4. Write the records **in English and Afrikaans**, then run the schema validation (which fails any record missing its Afrikaans text).
5. Run the figures-and-dates check (§7.4).
6. Commit, push, confirm Pages updated, update the progress log and the owner requests register.

**Kickoff prompt to paste:**
> SA Atlas, Session N. Read `sa-atlas/01-master-plan.md`, `sa-atlas/03-progress-log.md`, `sa-atlas/04-owner-requests.md` and the Session N part of `sa-atlas/02-content-inventory.md` in this project, then do Session N.

---

## 12. Presentation & game layer

**Target feel:** a premium historical exploration game in the browser. The map is the game world (a tilted, textured board, D17), people and monuments are clickable pieces, and every panel looks like a document from its own era.
**Realistic ceiling:** a polished, stylised low-poly look (Quaternius-style bases lifted by lighting, terrain and art direction). Photoreal AAA characters would need a professional 3D studio.

### 12.1 Era skins: the paper gets younger
The whole interface (panels, timeline, map tints, type, sounds) blends continuously between era keyframes as the slider moves. Paper textures are generated in code: yellowing, foxing, burnt edges and fold creases all **fade toward the present**. Since D17 the map styles below act as tints and paper effects over the board rather than separate map designs.

| Era | Look & materials | Type feel | Map style |
|-----|------------------|-----------|-----------|
| Deep past | ochre and charcoal on rock; rock-art motifs | carved, hand-made | earth pigments, no borders |
| 1488–1651 | Portuguese sea chart on vellum: rhumb lines, compass roses | early script-inspired | coastline known, interior blank |
| 1652–1795 | Dutch Golden Age atlas: hand-coloured copperplate, VOC cartouches | 17th–18th-c. printed roman | engraved hatching, cartouches |
| 1795–1870 | colonial survey sheets: ink on laid paper, wax seals | Victorian serif | survey lines, hand-tinted borders |
| 1870–1910 | Victorian broadsheet and telegram; sepia | wood type + newsprint | printed map, railway lines |
| 1910–1948 | Union government print, typed files, rubber stamps | typewriter + Art Deco | Surveyor-General sheet |
| 1948–1994 | official forms, carbon copies, newsprint; protest-poster graphics in the resistance layer | grotesque + typewriter | topo sheet, homeland boundaries |
| 1994–2023 | clean modern digital | modern sans | crisp, full colour |

The exact fonts are chosen in S2 from Google Fonts and self-hosted.

### 12.2 The Dossier (click a person, place or monument)
Clicking a bust or figure on the map (e.g. Paul Kruger during his presidency) slides in a scrollable codex, styled as a document of that person's time. Kruger's would be a ZAR state file with a Vierkleur ribbon and seal. Chapters:
1. **Portrait:** rotating 3D bust or figure (stylised reconstruction) or the owner's portrait file; names and aliases ("Oom Paul"), dates, one-line significance.
2. **Life timeline:** a mini-scrubber. Clicking an entry moves the main map and year.
3. **Movements:** animated life path on the map with a play button; places with dates.
4. **Offices & tenure:** terms, elections, predecessors and successors.
5. **Influence:** connection web of allies, rivals, family, events and laws.
6. **Family & ancestry:** tree back to the immigrant or founding ancestor where known.
7. **Field notes:** sidebar facts (e.g. the thumb story), each with a source chip.
8. **Perspectives & legacy:** how different communities remember them; links to the Claims layer.
9. **Sources.**

Dossiers can be **pinned** to compare two side by side. Everything is keyboard- and screen-reader-accessible, and the same content is available in plain List mode.

### 12.3 3D pipeline
- **Where 3D appears:** the Three.js viewer inside the dossier; a few 3D landmarks and figures on the map at high zoom (MapLibre custom layer). Elsewhere, 2D medallion tokens rendered from the same models keep phones fast.
- **Bases:** Quaternius CC0 packs (Universal Base Characters, Universal Animation Library, modular outfits and props). The owner downloads the chosen packs once and attaches them (chat or connected folder).
- **Likeness:** built in Blender (bpy) and glTF-Transform from **signature features researched like facts**: hair and beard style, period dress, regalia, props. Kruger, for example, gets his distinctive beard, top hat and presidential sash, checked against period sources. Every figure is labelled "artistic reconstruction". Every figure, from every community, gets the same level of care and detail; no caricature.
- **Monuments and places:** modelled in Blender from documented dimensions (e.g. the Vrouemonument's 36.5 m sandstone obelisk; the Paardekraal obelisk over its cairn; the Voortrekker Monument; the Castle's pentagon; the pentagonal ZAR forts; the classic three-storey masonry blockhouse; the Hartbeespoort arch dam wall), or supplied by the owner.
- **Optional:** Higgsfield 3D generation (connected to this account) for complex buildings. It uses Higgsfield credits, so it runs only with the owner's approval for each asset.
- **Budgets:** figure GLB ≤ 1.5 MB, monument ≤ 3 MB (Draco/meshopt compression), lazy-loaded. GitHub's per-file limit is 100 MB; keep the whole site well under ~1 GB.

### 12.4 Sound
- **UI:** page turns, paper rustle, quill scratch, wax-seal stamp, typewriter keys, telegraph clicks, all matched to the era. Synthesised in Web Audio where possible.
- **Ambience beds** by era and region: veld wind, ox-wagons, surf at the Cape, distant artillery in wartime, stamp batteries on the Rand, radio static in the 20th century.
- **Sources:** CC0 libraries the owner downloads, the owner's own files, or Higgsfield sound tools with approval. All credited.
- Sound stays silent until the first click (a browser rule). Master volume and mute; the choice is remembered.

### 12.5 Cinematic map
Relief and tilt are in place (D17). Still to come: era lighting and fog; camera moves **only when the viewer asks** (a "show me" or fly-to button, or a tour the viewer starts; never automatically on era changes, D19); animated wagon routes and, for major battles, unit movements (D20). **Cinematic** mode for desktops, **Lite** mode for phones and older PCs, auto-detected.

### 12.6 Type (D27)
Headings, HUD and labels: **Barlow Condensed** (SIL OFL), uppercase with light tracking. Text: **Barlow** (SIL OFL). Self-hosted from `@fontsource`. Era skins may add texture and colour, not ornate faces.

### 12.7 Owner assets: full flexibility
Attach files in chat (GLB/GLTF/FBX/OBJ/BLEND, PNG/JPG/SVG, WAV/MP3/OGG, fonts) or drop them into a connected folder. Claude converts, compresses, names, credits and wires them in. An owner file always overrides the default in its slot (e.g. `assets/3d/people/per-paul-kruger.glb`). Note the licence of anything you didn't make yourself.
