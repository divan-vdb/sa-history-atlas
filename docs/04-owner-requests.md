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
| No autoplay; viewer has full control | ✅ D19: opens paused; nothing plays, flies or loops on its own; ceremony pulses stop after ~4 s | `js/timeline.js`, `js/map.js` |
| Elements animate when triggered while scrubbing: dams fill with water, roads draw, etc. | ✅ D20 first version: Gariep and Vaal dams fill, the N1 draws across the 1970s, events flash as the viewer passes them (by category); respects reduced-motion | `js/anim.js`, `geo/anim.geojson`, `scripts/build-anim.py` |
| Categorised events: warfare, political, infrastructure | ✅ D21: categories relabelled and added (see plan §9) | `js/config.js`, `assets/i18n/` |
| Board look: extruded, textured, true shape, provinces | ✅ D17 (S1) | `js/board.js` |
| Textures true to South Africa, mountain ranges especially | ✅ real relief from elevation tiles; ⏳ biome colours still approximate until the SANBI layer is supplied (owner) | `geo/terrain/` |
| More animations: railways laying track, battles with unit movements, trek routes moving, cities growing | 📋 S12 (trek routes), S13–S14 (railways, battles), S20b (all dams and passes) | |

## People named by the owner

| Person | Status | Notes |
|---|---|---|
| Sarah Baartman | ✅ | Person + taken from Cape Town (1810) + laid to rest at Hankey (9 Aug 2002) |
| Shaka kaSenzangakhona | ✅ | Person + killed at KwaDukuza (1828); Dingane added too |
| Sol Plaatje | ✅ | Person + SANNC founded (1912); John Dube added too |
| J.G. Strijdom | ✅ | Person + MP for Waterberg (1929–58) |
| Trevor Noah | ✅ | Person + born in Johannesburg (1984) |
| Francois Pienaar | 📋 | With the 1995 Rugby World Cup (sport) |
| Dr Yusuf Dadoo | 📋 | SAIC, Communist Party, Congress Alliance; overlooked figures |
| Mark Shuttleworth | 📋 | Thawte; first African in space (2002) |
| Eugène Terre'Blanche | 📋 | AWB founder; with AWB rallies and clashes (below) |
| Riaan Cruywagen | 📋 | SABC TV news reader: first appearance and last broadcast (verify both dates) |
| All historic Black figures, from first contacts to now | 🔎 | People register (D18) is being built; Black figures are a named priority |
| Australian commanders and units in the Anglo-Boer War | 📋 | S14; e.g. Breaker Morant and Handcock, the Bushmen contingents, Elands River |
| Immigrants who played important parts | 📋 | Register query on birthplace outside SA + residence or citizenship in SA |
| Serial killers from South African history | 📋 | Crime & justice category; court records and convictions only, no graphic detail, victims treated with dignity |
| Every notable public figure, all categories | 🔎 | People register (D18) |

## Topics named by the owner

| Topic | Status | Notes |
|---|---|---|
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
| Unique South African inventions and their inventors | 📋 | New category *Discoveries, science & inventions*; e.g. the dolos, Pratley Putty, the Kreepy Krauly, CAT scan (Allan Cormack), Pinotage, oil from coal (Sasol): each to be verified |
| Innovation forced by apartheid and sanctions | 📋 | Sasol oil-from-coal, mine-protected vehicles (Buffel, Casspir), G5/G6 artillery, the nuclear programme and its dismantling; with perspectives |
| Pass books: first mention and last use | ✅ | First pass rules for enslaved people at the Cape (1760; SAHO says 1709, contested), the Caledon Code (1809), the 1952 Act and the reference book ("dompas"), the pass laws scrapped (April 1986). 📋 still to add: 1797 Macartney proclamation, 1827 rule, Natives (Urban Areas) Act 1923, the women's anti-pass campaigns (1913, 1956) |
| Capital punishment: first, last, abolished | ✅ (first still open) | Last execution, Pretoria Central (14 Nov 1989), moratorium (Feb 1990, in the record), S v Makwanyane (6 Jun 1995). 📋 earliest recorded execution at the Cape (VOC records) |
| Voortrekker Monument: who built it, why, budget, years, granite source | ✅ | Architect Gerard Moerdijk (sculptor Anton van Wouw); why: to honour the Voortrekkers and Blood River/Ncome, idea from 1888; built 13 Jul 1937 – 16 Dec 1949 (cornerstone 16 Dec 1938); cost about £360,000, mostly government (early estimate £130,000; final figure still needs Tier A); granite from farms beyond the Soutpansberg, about 30 miles from Messina (Musina), per 1930s press clippings in Moerdijk's archive at the University of Pretoria; two perspectives |
| Castle of Good Hope: who built it, why, budget, years, stone source | ✅ (cost still open) | Why: rumours of Anglo-Dutch war in the 1660s; built 2 Jan 1666 – 26 Apr 1679 by soldiers and sailors, with enslaved people fetching materials; engineer Pieter Dombaer and others; stone from the Signal Hill granite outcrop, slate and shell lime from Robben Island, timber from Hout Bay. 📋 no reliable cost figure found yet |
| Springboks: first mention, first match, world champions | 📋 | Sport category: first test 1891, the 1906 tour and the name, World Cups 1995, 2007, 2019, 2023 |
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
