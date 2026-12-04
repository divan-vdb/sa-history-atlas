# Vendored libraries (pinned)

Copied from the npm registry on 3 December 2026. Nothing is installed or built at run time.
To upgrade: download the new version, replace the files, update this table, and test.

| Library | Version | Files | Licence |
|---|---|---|---|
| MapLibre GL JS | 6.20.0 | `maplibre-gl/maplibre-gl.mjs`, `maplibre-gl-worker.mjs`, `maplibre-gl.css` | BSD-3-Clause (`maplibre-gl/LICENSE.txt`) |
| D3 | 7.9.0 | `d3/d3.min.js` (UMD, global `d3`) | ISC (`d3/LICENSE`) |
| three.js | 0.187.0 | `three/three.min.mjs` (ES module, bundled and minified from `build/three.module.js` + `three.core.js` with esbuild on 4 Dec 2026; loaded only when a 3D replica comes into view) | MIT (`three/LICENSE`) |
| topojson-client | 3.1.0 | `topojson-client/topojson-client.min.js` (UMD, global `topojson`) | ISC (`topojson-client/LICENSE`) |

MapLibre 6 ships as ES modules only. The worker file must stay next to `maplibre-gl.mjs`, because
the library loads it with `new URL('./maplibre-gl-worker.mjs', import.meta.url)`.

Map glyphs (`assets/glyphs/`) are the Latin ranges (0–255, 256–511, 8192–8447) of Open Sans
Regular, Semibold and Italic from `openmaptiles/fonts` (gh-pages branch). Fonts will be
chosen properly in Session 2 and their glyphs regenerated.
