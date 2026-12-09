# SA History Atlas: Owner Requests Register
*Every topic, person and feature the owner has asked for, with its status. Newest requests first within each table. Update this at the end of every session; nothing is removed, only moved to ✅.*

**Status key:** ✅ on the map (sourced, EN+AF) · 🔎 being researched · 📋 listed, not started · ⚙ feature/engine work
**Standing instructions (3 Dec 2026):**
- "If I mean everything needs to be added I MEAN IT", from Sarah Baartman to J.G. Strijdom (D18).
- "Leave no stone unturned in researching South Africa." "All notable public figures in all categories; do not overlook anyone." → the people and topic registers (D18) are the safety net: every person or topic with a documented link to South Africa gets a register line with a status.
- "Order of completion not really important as long as all the info gets logged." → this register.
- The map never plays by itself; the viewer has full control (D19). Things may animate when the viewer moves time (D20).

---

## Features (engine and presentation)

| Request | Status | Where |
|---|---|---|
| A static full month calendar always showing in the corner, following the timeline's month and year, with the categories' pin-head colours on the days | ✅ lower-right corner of the map; one dot per category on each day with atlas records (follows the Categories filter); a line under days with SAHO/Wikidata entries; click a day for its events; ‹ › steps the timeline; the title opens the full calendar on that day; folds away (folded by default on phones and beside an open card on small screens) | `js/minical.js` |
| A "Go to this date" search so the timeline scroll is not the only way to jump between eras | ✅ in the mini calendar: "16 Dec 1838", "16 Desember 1838", "1838-12-16", "16/12/1838", "December 1838", "1652", "1000 BCE", "100 ka"; a year alone goes to its first month with events | `js/minical.js` |
| Ox-wagon laagers more detailed and visual | ✅ on the battlefield every wagon is a 3D bed and canvas tent with its draught pole, hurdles or thorn in the gaps and animals inside; "See the laager in 3D" opens a viewer with spoked wheels, tents, barriers or thorn, guns, the shelter, defenders, attackers and numbered features (Ncome, Vegkop) | `scripts/build-battles.py`, `js/battle.js`, `js/replicas.js`, `js/replica-viewer.js` |
| Other battles treated the same way: animated, explained, thorough | ◐ new full battle plans for Vegkop (1836), Majuba (1881) and Spioenkop (1900), joining Ncome, Blaauwberg, Rhenosterkop and Helvetia. 📋 Italeni, Boomplaats, Isandlwana, Rorke's Drift, Colenso, Magersfontein, Paardeberg, Elands River and the rest, one by one | `geo/battles/`, seeds 19 and 21 |
| Wikipedia-style links inside every card and point of interest (e.g. Tregardt's card → Great Trek) | ✅ every record, storyline, point of interest and town is linked by name, once per card; ambiguous names, common surnames and province names are left plain; topics without a record of their own go to a storyline or main record (`data/links/aliases.json`) | `js/autolink.js` |
| Back and Forward to return to the main article or point | ✅ a Back / Forward bar at the top of every card keeps the reading history | `js/main.js`, `js/panels.js` |
| AI labels smaller and shorter, not on or beside the photos | ✅ one small "AI image" line under the picture row | `js/panels.js` |
| Monuments and the Union Buildings visible without zooming right in, not to scale | ✅ replicas show from zoom 9.4 and are drawn up to 60 times life size when zoomed out (at least about 48 px across); the factor is shown; true scale close up | `js/replicas.js` |
| A proper, comprehensive introduction for every Boer figure (births, deaths, accidents, who left SA, fathers, sons, brothers, Kruger's exile) | ◐ family on 89 cards (251 relations, checked against the articles); full introductions for Kruger, Viljoen, De Wet, De la Rey, Cronjé, Joubert, Steyn, Burger, Deneys Reitz, Manie Maritz, Botha and Kritzinger, and (9 Dec) Retief, Andries Pretorius, Potgieter, Piet Uys, Tregardt, Cilliers, Scheepers, Piet de Wet and Jopie Fourie; 322 full Wikipedia articles fetched as research notes. 📋 the same for the Great Trek leaders and the remaining generals | `seed_s18`, branch `people-raw` |
| Story mode that shows a life in a magical way | ✅ "The life of …": every person with two or more places on the map gets a gold storyline from birth through every event that names them to death, moving the map and timeline step by step | `js/lifestory.js` |
| Missing places say "Place not recorded/no info" (not "…in the V12 database") | ✅ everywhere, EN and AF | seed builder |
| A People widget under Categories (top left) listing every person in order of first appearance on the timeline | ✅ with search, "alive at this date", "met so far", a "you are here" line and jump-to-year | `js/peoplewidget.js` |
| Accurate 3D replica of the Voortrekker Monument, opened by clicking it (owner's viewer files attached) | ✅ model built from Gerard Moerdijk's 1938 elevation and section (University of Pretoria), scaled to 40 m; "Explore the 3D model" on the card opens a full-screen viewer: turn, zoom, pan, front and aerial views, cut-away of the Hall of Heroes, dome, gallery and Cenotaph Hall, the 16 December sunbeam, grounds and labels, reset, full screen, 14 numbered features (EN/AF) with sources. The map replica uses the same model. 📋 the same viewer for the Union Buildings, Castle, Women's Monument and the monuments still to be added | `js/replicas.js`, `js/replica-viewer.js` |
| Rhenosterkop with the maps, advances, positions and photos of the MHJ article, in a visual way | ✅ battle plan with six phases, forces, losses, cause, terrain, weather; photos linked to the MHJ page (not copied) | `geo/battles/evt-1900-renosterkop.geojson` |
| Helvetia: motives, reasons, maps; where the name "Lady Roberts" came from | ✅ battle plan with four phases; the gun was named for Nora, Lady Roberts ("The Lady Roberts" chiselled on it); who chose the name is not recorded; the gun's later story | `evt-1900-helvetia`, storyline `story-lady-roberts` |
| Storylines and connections between battles, soldiers, generals and people | ✅ storyline "Viljoen in the eastern Transvaal" (9 steps) and "The Lady Roberts" (5); people linked to the events that name them. 📋 more storylines for each commando leader | `data/stories.json` |
| Birth and death dates and places for Boer generals and figures ("why are some still missing?") | ✅ 77 people filled from Wikidata, 12 disagreements kept as discrepancies; 168 more people added as short cards. 📋 hand-written biographies for the major ones | `people_fill.py`, `people_new.py` |
| The owner's Anglo-Boer War timeline (Oct 1899 – May 1902) | ✅ 380 events on the map; 53 existing battles linked to it | `data/events-06-anglo-boer-war.json` |
| AI headshots for Ben Viljoen, Piet Retief, Louis Botha, Manie Maritz, Koos de la Rey and Paul Kruger | ✅ on their profiles, labelled as AI images (not photographs) | `assets/portraits/*-ai.jpg`, `data/media.json` |
| afrikanergeskiedenis.co.za: missing info, heritage and monuments | ◐ all 1,675 articles read politely (1 page a second) for names, life years, dates and places only, not its text (it is copyright). Register in `docs/afrikanergeskiedenis-register.md`: 452 people (68 already on the atlas, the rest 📋), 115 heritage articles (monuments, churches, forts, memorials, houses) 📋, 9 life years that differ from the atlas. Used so far: Steyn's birth (2 Oct 1857) and Kritzinger's dates (1870–1935), where Wikidata was wrong. 📋 records for the missing people and heritage sites, each checked against a second source | `docs/afrikanergeskiedenis-register.md` |
| Import the owner's Conflict Atlas V12 (battles, wars, incidents, skirmishes, figures, biographies, headshots), keeping the atlas's look | ✅ 160 events and 101 people added, 35 merged; dossiers in English (Afrikaans to follow); portraits: artworks only, photographs of real people not shown | `data/`, `js/panels.js` (S1h) |
| Highlight the outline of the province or region of an incident when it is opened or scrolled past, and let it fade | ✅ strong for the open record, soft for incidents under way, fading as the timeline moves | `js/polities.js` |
| Consistent historical regions with prominent headings and dates (Cape VOC/British, Griqualands, Free State, Transvaal, Swazi, Zulu, Tongaland, Tswana, Bechuanaland, Portuguese SE Africa, Natal, Basotho) | ✅ 112 outlines, each shown only while it existed, headings with dates; modern names hidden before their dates | `geo/polities.geojson`, `scripts/build-polities.py` |
| Historical states list (Mapungubwe to the Republic, with the homelands) with markers, names and dates | ✅ all on the map with capital markers and popups; dates aligned with the list, differences noted | `js/polities.js` |
| All First Anglo-Boer War places (Rustenburg 27 Dec 1880 – 30 Mar 1881, Potchefstroom 16 Dec 1880 – 23 Mar 1881, and 46 towns) | ✅ seven sieges with their own dates (Potchefstroom capitulated 21 March, two days before the peace of 23 March), O'Neil's Cottage, the Pretoria Convention; every town checked, Marabastad added, Stanger as KwaDukuza's old name | `data/events-05-republics-minerals.json`, `scripts/data/place-fixes.json` |
| All water masses, dams and rivers, accurately; Hartbeespoort from about August 1916 and every dam at its date; catchments at the time the dams were built; dams that look authentic close up | ✅ OpenStreetMap shorelines, dam walls and rivers; 219 dated dams build, rise in 3D and fill from the wall; catchments while each dam is built; 📋 dates for the remaining reservoirs (the DWS register blocks automated download) | `geo/hydro/`, `js/hydro.js`, `scripts/build-hydro.py` |
| Storylines: forward and back options | ✅ Back/Forward bar on the map and in the panel; current step highlighted | `js/story.js`, `js/panels.js` |
| All storyline headings and boxes bright red | ✅ | `css/atlas.css` |
| A secondary insight box (like the Laingsburg gauge) on most major points | ✅ for opened records (battles, sites, people, laws, events with figures) and for towns and points with pictures or facts | `js/insight.js` |
| Main categories as a pop-up widget at the top left that appears and disappears | ✅ | `js/catwidget.js` |
| The map must not pixelate when zoomed in; keep its authentic textures and appearance | ✅ from zoom 7 the biomes are filled with seamless textures that stay sharp at any zoom; terrain shading softened close up (elevation data stops at zoom 8) | `js/board.js`, `js/map.js`, `geo/biomes-hi.geojson` |
| The actual Kimberley hole on the map, not just a marker | ✅ a 3D pit 175 m deep with layered walls and water, on its real outline from OpenStreetMap | `js/replicas.js`, `geo/footprints.geojson` |
| Actual 3D replicas of all the monuments | ✅ first set: Big Hole, Voortrekker Monument with laager, Union Buildings, Castle of Good Hope, Women's Monument, Paardekraal, Fort Harlech, built from cited measurements and labelled as illustrations. 📋 Taal Monument, 1820 Settlers Monument, Freedom Park, Rhodes Memorial, Hector Pieterson Memorial (outlines already fetched; records needed first) | `js/replicas.js` |
| Union Buildings replica | ✅ with a new site record; centred on its real OpenStreetMap footprint (283 m) and turned to its real axis; the Mandela and Botha statues at their real positions. The Castle replica also stands on its true outline now | `js/replicas.js`, `data/sites.json` |
| Battles: a simulation option that plays out events with fading animations, soldier figures, bigger and brighter markers | ✅ for battles with a battle plan (Ncome, Blaauwberg); 📋 battle plans for the other battles so they can be played; markers bigger and brighter everywhere | `js/battle.js` |
| Headshots of all people, credited to authors and photographers | ◐ since 8 Dec: public-domain artworks (paintings, drawings, engravings, caricatures) are shown framed and credited on person cards; the owner's own AI-made portraits (Viljoen, Retief, Botha, Maritz, De la Rey, Kruger) are shown with an "AI image, not a photograph" badge; photographs of real people are still not shown (copied or linked), and cards link to each person's page with its photos and credits | `js/panels.js`, `data/media.json` |
| Donate button that pays into the owner's bank account | ⚙ built, waiting for the owner's payment link: "Support the atlas" in the top bar and About panel, hidden until `DONATE_URL` is set. The site never shows bank details; the link comes from a provider such as PayFast (individual account) or GitHub Sponsors | `js/config.js`, `index.html` |
| Scan and verify lists of lesser-known milestones and "untold" stories | ✅ two lists checked item by item; 28 records, corrections on the cards, a verdict table in the progress log (S1e) | `docs/03-progress-log.md` |
| Re-plan the build (much bigger than anticipated) | ✅ master plan v3: six tracks, D27–D38 | `docs/01-master-plan.md` |
| Font less serif and ornate | ✅ D27: Barlow Condensed and Barlow | `css/atlas.css`, `assets/fonts/` |
| "1 jaar/s" wrong: 1 jaar, 2 jare | ✅ "1 jaar per sek.", "5 jare per sek.", "jare gelede" | `assets/i18n/af.json` |
| Months written out in full on the slider | ✅ | `js/i18n.js` |
| Month and year clickable: a pop-up of the days with clickable events (birthdays, battles, offices, movements formed, assassination attempts, letters, construction …) | ✅ D28 first version: calendar of days with 24,960 dated entries plus atlas records; 🔎 SAHO's ~17,600 dated events being fetched | `js/calendar.js`, `data/calendar/` |
| Show how people, events, wars, treaties, meetings connect: storylines, order of events, motives (e.g. Chris Hani: aftermath, retaliation, arrest, who supplied the gun, Clive Derby-Lewis's connections, motives) | ✅ D29 engine + 3 storylines: Chris Hani (14 steps), Retief → Ncome → Maqongqo (11 steps), Jameson Raid → Anglo-Boer War (9 steps). 📋 more in every era (Sharpeville, Soweto 1976, Maritz Rebellion …) | `js/story.js`, `data/stories.json` |
| Towns and cities outlined when zooming in | ✅ D32: built-up outlines 1975–2020 (GHSL), 343 more founding years, town cards. 📋 historic footprints before 1975; 845 towns still undated | `geo/urban.geojson`, `data/town-text.json` |
| Oceanic waters around South Africa | ✅ D30: depth, currents, ocean names, surf | `geo/sea.geojson`, `js/world.js` |
| Ships in the ocean (e.g. the Drommedaris, Reijger and Goede Hoop in 1652) | ✅ D30 first voyage. 📋 Dias, Da Gama, 1820 Settlers, Birkenhead, Mendi, shipwrecks | `js/world.js` |
| Dams' water stays visible once built | ✅ for animated dams (Gariep, Vaal). 📋 outlines for all dams (OpenStreetMap) | `js/anim.js` |
| Floods: temporary water where it stood, info on the map, a human beside a ruler at the recorded level (e.g. Laingsburg) | ✅ D31 Laingsburg 1981. 📋 2023 floods, 1987 Natal, 2022 KZN | `js/world.js`, `geo/water.geojson` |
| Trees less like lollipops, more like foliage | ✅ D34 | `js/board.js` |
| Prominent mountain areas | ✅ D33: 24 ranges, 31 peaks | `geo/mountains.geojson` |
| Famous cemeteries | 🔎 4 curated records (Heroes' Acre Pretoria, Braamfontein, Avalon, Tana Baru) + 5 points of interest; 📋 Thomas Nkobi, Westpark, Maitland, camp cemeteries, kramats | `data/sites.json`, `geo/poi.geojson` |
| Interesting facts for every province (e.g. Brits' cloned cow; the Hertzoggie on J.B.M. Hertzog) | ✅ D37 mechanism + first 2 facts; 1,593 town cards with their Wikipedia openings. 📋 many more | `data/facts.json` |
| All military battles listed and illustrated in detail (List of battles in South Africa) | 🔎 D38: 9 battle records added on 4 Dec (Italeni, Maqongqo, Boomplaats, Bronkhorstspruit, Majuba, Chieveley, Colenso, Spioenkop, Leliefontein); every battle article fetched (wiki-raw); 📋 the rest era by era, battle plans for the major ones | Track D |
| The owner's reading list (80+ Wikipedia articles: first contacts, Afrikaners, republics, Boer War commanders, Union politics, heritage) | 🔎 all fetched with references; 📋 records era by era | `docs/owner-links.md` |
| Scrape SAHO timelines, biographies, places, archives | ✅ first pass (D36): 3,517 timeline events in the calendar; 800 places as points of interest and 259 town links; 10,743 biographies (1,043 linked to the register, 9,700 added); archive addresses listed (28,302). 📋 the other ~14,000 dated-event pages. D36: through SAHO's documented API and JSON-LD, credited, CC BY-NC-SA; archives listed and linked only (mostly others' copyright). Owner notified SAHO by letter (4 Dec) | `scripts/fetch-saho.py` |
| Battle strategic layout (e.g. Blood River/Ncome): order of events, where each side stood and advanced from, incidents, day or night, casualties both sides, duration, weather, cause of the war, negotiations first, who was on which side of the river | ✅ D25 first two: Blood River/Ncome and Blaauwberg (battle plan in the dossier + tactical overlay on the map, five phases each). 📋 the other battles one by one (template ready) | `js/battle.js`, `scripts/build-battles.py`, `geo/battles/` |
| "Don't show contested, just show estimated" | ✅ D24/D25: disputed figures show "est." with a range; the source differences sit in the collapsed Sources & notes footer | `js/panels.js` |
| Every map marker needs intense, in-depth detail, on the map and in the side bar | 🔎 dossier now has a hero, stat tiles, people tokens, images, callout on the map; battle records have full plans. 📋 deepen the older records one by one; more battle plans | |
| Red, designed timeline marker that stands out | ✅ D24: red gem-and-needle handle | `js/timeline.js` |
| Colour-code categories and map markers | ✅ D24: distinct palette; each pin carries its category emblem; filter swatches match | `js/config.js`, `js/icons.js`, `js/board.js` |
| Cinematic, in-game side bar and overall look (owner's mockups); wider side bar | ✅ D24 first pass: war-table theme, wider dossier (460–640 px), HUD corners, era banner, callouts. Further polish continues in S2 (era skins) | `css/atlas.css`, `index.html` |
| Ambient sound effects | ✅ D24: synthesised wind, birds, drone, battle drums and UI clicks; off until the viewer turns it on | `js/sound.js` |
| Credit D. van den Berg; mention open-source data from multiple sources | ✅ About panel: "Created by D. van den Berg" with the credits text | `index.html`, `assets/i18n/` |
| Separate section on how to contribute factual edits via GitHub | ✅ Contribute dialog (top bar) + "Suggest a correction" on every card | `index.html`, `docs/CONTRIBUTING.md` |
| Citations and sources smaller, lower down, separate from the main information | ✅ D24: collapsible Sources & notes footer at the bottom of each card | `js/panels.js` |
| Multiple points of interest in each province (people, events, incidents, animals, first sightings, political and historical figures) | ✅ D26 places and events: 1,535 points in all nine provinces plus Lesotho and Eswatini, each with a Wikipedia summary and "not yet verified" badge. 📋 people, animals and first sightings as their own points (people are in the registers: 22,920) | `geo/poi.geojson`, `data/poi-text.json` |
| Historical images pulled in automatically from open, free-licence libraries | ✅ D26: Wikimedia Commons only (free licences, credited, linked not copied): 761 points, 12 records. No pictures of people. Britannica and Wêreldspektrum are copyrighted, so not used. 📋 more record images | `data/media.json`, `scripts/build-poi.py` |
| Pins placed correctly in relation to areas, regions and provinces | ✅ D22: all 72 pins checked against province and country polygons and the nearest towns; 3 fixed (Lodge De Goede Hoop, Blombos, coelacanth). Re-run `scripts/check-locations.py` after every data batch | `docs/location-check.md` |
| Whole South Africa visible first; zooming in (at the cursor or on a pin) shows provinces, then cities, then towns | ✅ D22: whole-country fit on any screen, ⌂ button, province names fade in, 1,614 towns and cities by zoom, each from its founding year under its name at the time; double-click a pin to zoom in on it | `js/map.js`, `geo/places.geojson`, `scripts/build-places.py` |
| Use SANBI vegetation and water-source maps | 🔎 Their terms forbid redistribution on a website without permission: owner to email Vegmap@sanbi.org.za (draft supplied). Meanwhile the board uses RESOLVE Ecoregions 2017 (CC BY 4.0), D23 | `geo/biomes.geojson` |
| GitHub Pages | ✅ live at https://divan-vdb.github.io/sa-history-atlas/ (owner, 4 Dec) | |
| No autoplay; viewer has full control | ✅ D19: opens paused; nothing plays, flies or loops on its own; ceremony pulses stop after ~4 s | `js/timeline.js`, `js/map.js` |
| Elements animate when triggered while scrubbing: dams fill with water, roads draw, etc. | ✅ D20 first version: Gariep and Vaal dams fill, the N1 draws across the 1970s, events flash as the viewer passes them (by category); respects reduced-motion | `js/anim.js`, `geo/anim.geojson`, `scripts/build-anim.py` |
| Categorised events: warfare, political, infrastructure | ✅ D21: categories relabelled and added (see plan §9) | `js/config.js`, `assets/i18n/` |
| Board look: extruded, textured, true shape, provinces | ✅ D17 (S1) | `js/board.js` |
| Textures true to South Africa, mountain ranges especially | ✅ real relief from elevation tiles; ✅ biome colours now follow real boundaries (RESOLVE Ecoregions 2017, D23); SANBI's own map if they give permission | `geo/terrain/` |
| More animations: railways laying track, battles with unit movements, trek routes moving, cities growing | 🔎 battles with unit movements ✅ for Blood River/Ncome and Blaauwberg (D25); towns appear in their founding year (D22). 📋 S12 (trek routes), S13–S14 (railways, more battles), S20b (all dams and passes) | |

## People named by the owner

| Person | Status | Notes |
|---|---|---|
| Jopie Fourie (what he did and said, where he lived, who inspired him, the terrain in his honour) | ✅ full card with four perspectives; his commando, court martial and execution, and the memorial at Wildebeesthoek as records. Born on the farm Wildebeesthoek (Pretoria district); no single mentor in the sources: he followed Beyers, and named Slagtersnek, the camp deaths and his faith; the memorial was unveiled at Nooitgedacht on 16 Dec 1934 and moved to his birthplace in 1964. The memorial record places it on the R513; Van der Hoff Road is the R514 | `per-jopie-fourie`, `evt-1914-fourie-commando`, `evt-1914-jopie-fourie-executed`, `site-jopie-fourie-memorial` |
| Ben Viljoen, Chris Muller, Arthur Paget, Herbert Plumer, Neville Lyttelton, Stapleton Lynch Cotton, F. W. Reitz (Rhenosterkop and Helvetia) | ✅ | Viljoen's capture (25 Jan 1902) added; the others are new cards |
| Sarah Baartman | ✅ | Person + taken from Cape Town (1810) + laid to rest at Hankey (9 Aug 2002) |
| Shaka kaSenzangakhona | ✅ | Person + killed at KwaDukuza (1828); Dingane added too |
| Sol Plaatje | ✅ | Person + SANNC founded (1912); John Dube added too |
| J.G. Strijdom | ✅ | Person + MP for Waterberg (1929–58) |
| Trevor Noah | ✅ | Person + born in Johannesburg (1984) |
| Joe Slovo | ✅ | Person + Kabwe conference (1985) |
| Chris Hani | ✅ | Person + assassination (10 Apr 1993) |
| William Anderson Soga, first Black doctor | ✅ | Person (qualified Glasgow 1883) + practice at Elliotdale (1885) |
| James Stevenson-Hamilton (who built the Kruger Park) | ✅ | Person + Sabi Game Reserve (1898) + Kruger National Park (1926) |
| Breyten Breytenbach and his exile | ✅ | Person + 1975 trial; exile in Paris in the record |
| Wolraad Woltemade (legend) | ✅ | Person + the 1773 rescue |
| Earliest South African figure famous overseas | ✅ (claim) | Coree the Saldanian, taken to London in 1613; marked as a claim. Sarah Baartman (1810s) already on the map |
| ANC members in exile in other African countries | ✅ (first part) | Kabwe conference (1985), raids on Matola (1981), Maseru (1982), Gaborone (1985). 📋 Morogoro (1969, off the map extent), Lusaka HQ site, camps in Angola and Tanzania, Ruth First (Maputo 1982) |
| Famous writers | 📋 | Olive Schreiner, Nadine Gordimer, J.M. Coetzee, Alan Paton, Athol Fugard, Eugène Marais, C.J. Langenhoven, Es'kia Mphahlele, Zakes Mda … (Breytenbach ✅) |
| Francois Pienaar | 📋 | With the 1995 Rugby World Cup (sport) |
| Dr Yusuf Dadoo | 📋 | SAIC, Communist Party, Congress Alliance; overlooked figures (in the people register, priority A) |
| Mark Shuttleworth | 📋 | Thawte; first African in space (2002) |
| Eugène Terre'Blanche | 📋 | AWB founder; with AWB rallies and clashes (below) |
| Riaan Cruywagen | 📋 | SABC TV news reader: first appearance and last broadcast (verify both dates) |
| All historic Black figures, from first contacts to now | 🔎 | People register: 22,920 people after pass 2 (`docs/registers.md`); Black figures are a named priority |
| Australian commanders and units in the Anglo-Boer War | 📋 | S14; e.g. Breaker Morant and Handcock, the Bushmen contingents, Elands River |
| Immigrants who played important parts | 📋 | Register query on birthplace outside SA + residence or citizenship in SA |
| Serial killers from South African history | 📋 | Crime & justice category; 26 already in the register; court records and convictions only, no graphic detail, victims treated with dignity |
| Every notable public figure, all categories | 🔎 | People register (D18): 32,620 people after adding SAHO's biographies (4 Dec); 22,920 after pass 2 (office-holders, party members, people educated in SA added); 9,218 topics |

## Topics named by the owner

| Topic | Status | Notes |
|---|---|---|
| Why the Voortrekkers took part in the Groot Trek (bored? oppressed? new homes or jobs? revolt against Dutch rule?) | ✅ answered on the card for the start of the trek, with short answers, the trekkers' own words, recent research and the view from the other side; they left British rule (the Cape was British from 1806), not Dutch | `evt-1835-great-trek-tregardt`, `evt-1837-retief-manifesto`, storyline step 1 |
| Why the other Maritz rebels were not tried for treason | ✅ they were: over 4,000 jailed by Dec 1914; rank and file amnestied; the leaders tried in civilian courts (De Wet: six years and £2,000, June 1915; others up to seven years) and freed within about two years. Only Fourie, a serving officer, went before a court martial | `evt-1915-de-wet-treason-trial`, `evt-1914-maritz-rebellion` |
| Fort Mistake (Fort One Tree Hill), Mkupe Pass | ✅ built March 1881; renamed by a mapmaker's move about 1910; Grade II; ruin on private land; photo credited and linked (Battlefields Route) | `site-fort-mistake` |
| Battle of Helvetia; the Lady Roberts gun | ✅ see Features | `evt-1900-helvetia` |
| VOC era and its key figures (owner: "underwhelming and lacking") | ✅ deepened: 21 records (free burghers, slave ships, both Khoikhoi–Dutch wars, Stellenbosch, Huguenots, Adam Tas's protest, Biebouw, Swellendam, Graaff-Reinet, the 1795 republics, Muizenberg) and 9 people (Van Riebeeck, Krotoa, Autshumao, Doman, Wagenaer, both Van der Stels, Tas, Tulbagh); storyline "The Company's Cape". 📋 Goske, Swellengrebel, Van Plettenberg, the Slave Lodge, Tuan Guru, the 1713 smallpox | `data/events-02-voc-cape.json`, `data/people.json` |
| Boer era, the kommandos | ✅ the commando system; frontier wars; Slagtersnek; conventions recognising the Transvaal and Free State. 📋 the Boer republics' governments, presidents and wars of the 1850s–60s | `data/events-0[2-5]-*.json` |
| Settlers | ✅ 1820 Settlers; Huguenots; free burghers. 📋 German settlers (1857–58), the 1820 Settlers Monument replica | |
| Groot Trek | ✅ 9 events and 11 people, storyline "The Great Trek, 1835–1854" (12 steps) joined to the existing Retief → Ncome storyline | `data/stories.json` |
| Voortrekker Monument | ✅ 3D replica with laager and statues; height discrepancy (40 vs 62 m) shown; position corrected by 173 m from OpenStreetMap | `data/sites.json`, `js/replicas.js` |
| Project Coast (UNIDIR study linked by the owner) | ✅ | `evt-1981-project-coast`, `evt-2002-basson-acquitted`; race-specific weapons: testimony about intent, no product |
| Vela incident (1979) | ✅ contested | attribution unproven |
| Uranium enrichment (Y-Plant, Helikon process) | ✅ | not SAFARI-1 |
| Vlakplaas and the askaris | ✅ | commanders 1979–93 |
| Gandhi's Indian Ambulance Corps | ✅ | Colenso, Spioenkop |
| Anglo-Boer War on film | ✅ | staged fakes near Blackburn |
| Blockhouse lines | ✅ | about 8,000 |
| Inventions: Q20, Pratley Putty, Kreepy Krauly, speed gun | ✅ | Pratley's Moon story marked as a claim |
| Hamilton Naki | ✅ | retracted transplant story corrected |
| Just Nuisance | ✅ | |
| Television arrives (1976) | ✅ | radio-drama crime story not confirmed |
| Huberta the hippo | ✅ | |
| Wonderboom Stone Age site | ✅ fact | |
| First Cape wine (1659); Sheikh Yusuf (1694); Jack the baboon; Kimberley street lights; ostrich-feather crash; Mafeking Cadet Corps; nuclear disclosure (1993); Allan Cormack; Sasol (1955); Civil Union Act (2006); first Comrades (1921); Desulforudis audaxviator | ✅ | from the 11:50 list; corrections on the cards |
| Swartland name; Vilakazi Street | ✅ facts | |
| Space Shuttle claims (Faget, Baharav); pool noodle | ✗ not mapped | not supported by sources |
| 2024 election and Government of National Unity | 📋 | after the atlas's 2023 end; owner to decide whether to extend |
| Biggest diamond discovery | ✅ | Cullinan (26 Jan 1905); also Eureka (1867), Star of South Africa (1869), the Big Hole (1871–1914) |
| Gold rush | ✅ | Witwatersrand (1886), from S1 |
| Pounds and shillings to the rand | ✅ | Sterling replaces the rixdollar (1825) and Decimal Day (14 Feb 1961). 📋 still to add: VOC paper rixdollars (1782), ZAR coinage and the Staatsmunt (1892), SA Reserve Bank and first notes (1921–22), Veldpond (1902) |
| Building of dams (animated water) | ✅ | Gariep, Vaal. 📋 Hartbeespoort, Vanderkloof, Sterkfontein Dam, Katse and the Lesotho Highlands scheme, Sophia Dam (S20b) |
| When the N1 was built | ✅ (single-source) | Draws across the 1970s; needs SANRAL / Department of Transport records for real section dates |
| Discovery sites: Mrs Ples, Sterkfontein Caves, etc. | ✅ | Taung Child, Mrs Ples, Cradle of Humankind WHS, Homo naledi, the coelacanth, first heart transplant. 📋 Little Foot, Australopithecus sediba (Malapa), Border Cave, Klasies River, Pinnacle Point, Lydenburg Heads |
| Sharpeville | ✅ | From S1 (three perspectives); cross-check with the pass-law story below |
| Fauna and flora | 📋 | New category *Fauna, flora & conservation*: quagga extinction, Kruger National Park (Sabi Game Reserve 1898; national park 1926), Cape Floral Region WHS, iSimangaliso, rhino conservation and poaching, the coelacanth (✅), national symbols (springbok, protea, yellowwood, blue crane, galjoen) |
| Black Sash movement | 📋 | Founded 1955; advice offices; resistance category |
| AWB rallies and clashes (locations) | 📋 | AWB founded (1973, Heidelberg), Battle of Ventersdorp (9 Aug 1991), World Trade Centre, Kempton Park (25 Jun 1993), Bophuthatswana (Mar 1994), Terre'Blanche's death (2010) |
| Unique South African inventions and their inventors | 🔎 | ✅ Pratley Putty, the Kreepy Krauly, Allan Cormack (CT maths), Sasol, Q20, the cricket speed gun (S1e). 📋 the dolos, Pinotage, Computicket, the tellurometer, the flame ionisation detector |
| Innovation forced by apartheid and sanctions | 🔎 | ✅ Sasol (1955), the Casspir, the Y-Plant and the nuclear disclosure (1993), Project Coast. 📋 Buffel, G5/G6 artillery, perspectives |
| Pass books: first mention and last use | ✅ | First pass rules for enslaved people at the Cape (1760; SAHO says 1709, contested), the Caledon Code (1809), the 1952 Act and the reference book ("dompas"), the pass laws scrapped (April 1986). 📋 still to add: 1797 Macartney proclamation, 1827 rule, Natives (Urban Areas) Act 1923, the women's anti-pass campaigns (1913, 1956) |
| Capital punishment: first, last, abolished | ✅ (first still open) | Last execution, Pretoria Central (14 Nov 1989), moratorium (Feb 1990, in the record), S v Makwanyane (6 Jun 1995). 📋 earliest recorded execution at the Cape (VOC records) |
| Voortrekker Monument: who built it, why, budget, years, granite source | ✅ | Architect Gerard Moerdijk (sculptor Anton van Wouw); why: to honour the Voortrekkers and Blood River/Ncome, idea from 1888; built 13 Jul 1937 – 16 Dec 1949 (cornerstone 16 Dec 1938); cost about £360,000, mostly government (early estimate £130,000; final figure still needs Tier A); granite from farms beyond the Soutpansberg, about 30 miles from Messina (Musina), per 1930s press clippings in Moerdijk's archive at the University of Pretoria; two perspectives |
| Castle of Good Hope: who built it, why, budget, years, stone source | ✅ (cost still open) | Why: rumours of Anglo-Dutch war in the 1660s; built 2 Jan 1666 – 26 Apr 1679 by soldiers and sailors, with enslaved people fetching materials; engineer Pieter Dombaer and others; stone from the Signal Hill granite outcrop, slate and shell lime from Robben Island, timber from Hout Bay. 📋 no reliable cost figure found yet |
| Springboks: first mention, first match, world champions | 📋 | Sport category: first test 1891, the 1906 tour and the name, World Cups 1995, 2007, 2019, 2023 |
| First official police force | ✅ | Cape Town's fiscal's men (1652) and night watch (1686), single-source; South African Police (1 Apr 1913) |
| First freemasons in South Africa | ✅ | Lodge De Goede Hoop (1772) |
| Creation of the Rooivalk | ✅ | First flight 11 Feb 1990 (gov.za says April 1990) |
| The Casspir ("casper car") | ✅ | Mine-protected vehicle (1980), two perspectives |
| Bombings | ✅ (first) | Church Street, Pretoria (1983). 📋 Amanzimtoti (1985), Magoo's Bar (1986), 1994 pre-election bombings, Koeberg (1982), Sasolburg (1980), Boeremag (2002) |
| Flooding incidents and natural disasters | ✅ (first) | Laingsburg flood (1981). 📋 Tulbagh–Ceres earthquake (1969), Natal floods (1987), KZN floods (2022), Knysna fires (2017), Day Zero drought |
| Ponte Tower | ✅ | Completed 1975, 173 m, designers named |
| Who built the Kruger National Park | ✅ | Kruger's 1898 proclamation, Stevenson-Hamilton, Piet Grobler's 1926 Act; dispossession perspective |
| Heart transplant, Groote Schuur | ✅ | 3 Dec 1967 (from batch 1) |
| Uniqueness of rooibos tea | ✅ | Grows only in the Cederberg; Ginsberg (1904), Nortier (c. 1930); EU protected designation (28 May 2021) |
| Earliest recorded treason case and murder case | 🔎 | Not yet found in a reliable source. Searched VOC Council of Justice literature; the case first found (Gerrit Coetzee, 1733) turned out to be a different offence, so it was not added |
| Famous legends and myths | ✅ (first) | Woltemade. 📋 the Flying Dutchman, Van Hunks and the Devil (Table Mountain's 'tablecloth'), the Uniondale ghost, the Kruger millions, Adamastor |
| Meetings and pacts | 📋 | Conventions (Sand River 1852, Bloemfontein 1854, Pretoria 1881, London 1884), Vereeniging (✅), Mahlabatini Declaration (1974), Nkomati Accord (1984), Dakar meeting (1987), Groote Schuur and Pretoria Minutes (1990), National Peace Accord (1991), CODESA (1991–92), Record of Understanding (1992) |
| Oldest Afrikaans surname in South Africa | 📋 | S21 families; treat as a claim until sourced (first free burghers 1657 and earliest settler families) |

## Session log of requests (3 Dec 2026)
1. Session 1 brief.
2. Board look like the sample image; then "textures true to South Africa, mountain ranges especially".
3. "Everything needs to be added … from Sarah Baartman to J.G. Strijdom."
4. Continue with the next phase; log everything; no autoplay; all historic Black figures (Sol Plaatje, Shaka, Trevor Noah); first contacts to now; pounds and shillings to the rand; biggest diamond discovery; gold rush.
5. 16:46 · Animate when the viewer scrolls (dams filling, etc.); categories for warfare, politics, infrastructure; when the N1 was built; discovery sites (Mrs Ples, Sterkfontein).
6. 16:52 · Fauna and flora; the Black Sash; Yusuf Dadoo; Mark Shuttleworth; immigrants; Eugène Terre'Blanche; AWB rally locations.
7. 16:54 · Inventions and inventors; apartheid-forced innovation; Sharpeville; pass books (first and last); capital punishment (first, last, abolished).
8. 16:56 · Voortrekker Monument and Castle: who built them, why, budget, years, where the stone came from.
9. 16:59 · Serial killers; Australian commanders in the Boer War; the Springboks (first mention, first match, world titles, Francois Pienaar); all notable public figures.
10. 17:01 · Meetings and pacts; the oldest Afrikaans surname; leave no stone unturned; Riaan Cruywagen (first appearance, last broadcast).
11. 4 Dec, 05:26 · First official police force; first Black doctor; the Rooivalk; the Casspir; first freemasons; Joe Slovo; Chris Hani; ANC members in exile in other African countries; earliest recorded treason and murder cases; floods and natural disasters; bombings; Ponte Tower; who built the Kruger National Park; earliest South African figure famous overseas; famous writers; Breyten Breytenbach and his exile; legends and myths (Wolraad Woltemade); the Groote Schuur heart transplant; the uniqueness of rooibos.
12. 4 Dec, 06:10 · Pins placed correctly in relation to areas, regions and provinces; whole South Africa visible; zooming in on the cursor or a pin shows provinces, towns and cities.
13. 4 Dec, 06:27 · GitHub Pages: settings showed Verified Domains (account settings, not the repo's); step-by-step instructions given; Pages now live.
14. 4 Dec, 06:35 · Can SANBI's vegetation, map collection and water-source viewers be used? (Not without SANBI's permission; open alternative used for now.)
15. 4 Dec, 06:57 · Full redesign: battle strategic layouts (Blood River/Ncome as the example: order of events, positions, incidents, day or night, casualties, duration, weather, cause, negotiations, sides of the river; estimates, not "contested"); in-depth detail on every marker; red timeline marker; colour-coded categories and pins; cinematic in-game side bar, wider; credit D. van den Berg and open-source data; a Contribute section via GitHub; multiple points of interest per province; ambient sound, HUD, callouts; sources smaller and lower; historical images from open libraries automatically (Britannica, Wêreldspektrum named; only Wikimedia Commons is free to use).
16. 4 Dec, 10:31 · Less ornate font; "1 jaar / 2 jare"; foliage not lollipops; prominent mountains; famous cemeteries; months in full; clickable month and year with a calendar of days; storylines and connections (Chris Hani in depth); re-plan the build; towns and cities outlined; the ocean; ships of 1652; dams stay full; floods with temporary water and a depth gauge (Laingsburg); a long reading list of Wikipedia articles; all battles; province facts (Brits, Hertzoggie); scrape SAHO timelines, biographies, places and archives.
17. 4 Dec, 11:50 · SAHO letter sent (owner). Continue scouring Wikipedia. Scan and verify a list of lesser-known milestones (wine 1659 to the 2024 GNU).
18. 4 Dec, 11:51 · A second list: Boer War on film, Gandhi's corps, blockhouses, Project Coast, Vela, enrichment, Vlakplaas, inventions, Hamilton Naki, Just Nuisance, radio and TV, Huberta, Wonderboom.
19. 4 Dec, 11:53 · A donate button paying into the owner's bank account; add interesting information from the UNIDIR Project Coast study.
20. 4 Dec, 15:38 · Storylines with forward and back; storyline headings and boxes bright red; an insight box like Laingsburg's on most major points; a categories pop-up at the top left; battle simulation with fading animations, soldier figures, bigger and brighter markers; headshots of all people with credits (declined: no photos of real people).
21. 4 Dec, 22:12 · The VOC era and key figures, the Boer era, the kommandos, settlers, the Groot Trek and the Voortrekker Monument feel underwhelming; the actual Kimberley hole on the map, not just a marker; actual 3D replicas of all the monuments; the map must not pixelate when zoomed in and must keep its authentic textures; a Union Buildings replica.
22. 8 Dec, 06:39 · Import the V12 Conflict Atlas (data, page, source zip): all battles, wars, incidents, skirmishes, figures, biographies, headshots, in the existing look; region outlines that light up for incidents and fade; consistent historical regions with prominent headings and dates (list given); every First Anglo-Boer War place, with Rustenburg's and Potchefstroom's dates, and 46 towns; "ask questions if you are unsure or before making drastic changes". Answers: Afrikaans titles and summaries now; cleared portraits only; merge duplicates; only names valid at the date.
23. 8 Dec, 06:41 · The World History Encyclopedia map of the First Boer War as a reference for borders, regions and old names (used for names and dates only, not traced).
24. 8 Dec, 06:53 · All water masses, dams and rivers accurately; Hartbeespoort from about August 1916 and other dams likewise; catchments at the time the dams were made; authentic dams when zooming in.
25. 8 Dec, 07:45 · Historical states within their periods, with markers, names and dates (list from Mapungubwe to the Republic of South Africa, with the four homelands).
26. 8 Dec, 11:41 · "Place not recorded/no info" wording; a People widget under Categories in order of first appearance; accurate 3D replicas of monuments, starting with the Voortrekker Monument (viewer files attached); Fort Mistake (One Tree Hill) with the Heritage Portal article and a credited Battlefields Route image.
27. 8 Dec, 11:49 · Rhenosterkop has too little next to the MHJ article (maps, advances, positions, photos); storylines and connections between battles, soldiers, generals and people; Helvetia's motives, reasons and maps (bunkeratlas, SAHO, Wikipedia, Streams and Forests, DBNL); where the name "Lady Roberts" came from; why Boer generals' birth and death dates are missing; the owner's war timeline attached.
28. 8 Dec, 11:54 · AI headshots of Ben Viljoen and Piet Retief for their profiles.
29. 8 Dec, 12:12 · Scan afrikanergeskiedenis.co.za for missing info, heritage and monuments.
30. 8 Dec, 12:13 and 20:56 · AI headshots of Louis Botha, Manie Maritz, Koos de la Rey and Paul Kruger.
31. 8 Dec, 21:47 · Smaller, shorter AI labels away from the photos; Wikipedia-style links in every card and point of interest with Back and Forward; monuments and the Union Buildings visible from further out, not to scale.
32. 8 Dec, 21:51 · Comprehensive introductions for all Boer, Great Trek and Anglo-Boer War figures from Wikipedia: births, deaths, accidents, who left SA (e.g. Ben Viljoen), fathers, sons and brothers, why Kruger was exiled; show it in story mode "in a magical way".
33. 9 Dec, 05:30 · Continue the still-to-do list; the Blood River/Ncome animation and explanations are good; ox-wagon laagers more detailed and visual; treat the other battles the same way, animated, explained and thorough, from all allowed and whitelisted sites.
34. 9 Dec, 06:02 · The month and year widget is still a bit hidden: a static full month calendar always in the corner that follows the timeline, with category pin-head colours on the days, and a "Go to this date" search; clear reasons why the Voortrekkers took part in the Groot Trek (bored, oppressed, new homes or jobs, revolt against Dutch rule?); Jopie Fourie in depth: what he did and said, where he lived, who inspired him, why there is a Jopie Fourie terrain near Hartbeespoort on Van der Hoff Road; why the other Maritz rebels were not tried for treason.
