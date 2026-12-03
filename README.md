# SA History Atlas · SA Geskiedenisatlas

An interactive, bilingual (English / Afrikaans) map of South African history, from the deep past to 2023.
Scrub the timeline and the map shows what happened, what was built, who was where, and how it is remembered.
Every fact carries its sources and how sure we are of it; where sources disagree, the card says so.

**Live site:** https://divan-vdb.github.io/sa-history-atlas/

## Status

Session 1 (foundation) is done: map, timeline, lifecycle engine, detail panel, filters, EN/AF toggle,
schema and validation, and 27 seed records across all ten eras. See `docs/03-progress-log.md` for the roadmap status.

## Run it locally

There is no build step. Any static web server works:

```sh
python3 -m http.server 8000     # then open http://localhost:8000
```

Check the data and the engine before you push:

```sh
npm install                     # installs Ajv, used only by the validator
npm run validate                # schema, sources, references, Afrikaans completeness, accuracy rules
npm test                        # time model and lifecycle rules
```

The same checks run on every push (`.github/workflows/validate-data.yml`).

## Layout

| Path | What it holds |
|---|---|
| `index.html`, `css/`, `js/` | The app: plain HTML, CSS and ES modules |
| `js/time.js` | Time model: non-linear track, month snapping from 1488, date parsing |
| `js/lifecycle.js` | Which markers show at a given date, and how (plan §6) |
| `js/map.js`, `js/timeline.js`, `js/panels.js`, `js/filters.js`, `js/i18n.js` | Map, scrubber, detail drawer, layers, languages |
| `data/` | One JSON array per file, one record per line; `index.json` lists the files |
| `data/sources.json` | Bibliography; records cite source ids |
| `schema/record.schema.json` | JSON Schema for every record and source |
| `geo/base.topo.json` | Natural Earth base geography clipped to southern Africa |
| `assets/i18n/` | Interface text in English and Afrikaans |
| `vendor/` | Pinned copies of MapLibre GL JS, D3 and topojson-client (see `vendor/VERSIONS.md`) |
| `scripts/` | Validator and engine tests |

URLs are shareable: `#y1891-12/site-paardekraal-monument/af` opens December 1891 with the Paardekraal Monument card in Afrikaans.

## Accuracy

Each date and figure needs two independent sources, at least one of them Tier A (primary, official or
academic); otherwise it is marked *single source*. Conflicting values are stored side by side and shown under
"Sources differ". Grokipedia is not used as a source; Wikipedia is used for orientation and cited only as Tier B.
Every card has a **Report an error** link that opens a pre-filled GitHub issue.

## Licences

Code: MIT (`LICENSE`). Text and data: CC BY 4.0 (`CONTENT-LICENSE`). Base geography: Natural Earth, public domain.
Third-party libraries keep their own licences (`vendor/VERSIONS.md`, `assets/CREDITS.json`).
