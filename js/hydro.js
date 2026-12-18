// Water (owner, 8 Dec 2026): every lake, pan, lagoon and reservoir, the dam walls and the rivers, from
// OpenStreetMap, with each man-made dam on the timeline from the day its building started:
//   b ≤ t < f0   the wall rises (3D close up), the river still runs through the valley
//   f0 ≤ t < f1  the wall is finished and the lake spreads up the valley from it, stage by stage
//   t ≥ f1       the lake is full
// Natural water is there at every date. Reservoirs no source dates yet appear only at the end of the timeline.
// Data: geo/hydro/ (scripts/build-hydro.py). Detail is loaded in 1-degree cells as the viewer zooms in.

const WATER = '#5a9fc8', SHORE = '#a9d4e8', EDGE = '#3c7ca6', RIVER = '#3f8fc0';
const CELL_MINZOOM = 8.5;      // full-detail shorelines, walls and small rivers from here
const RIVER_MINZOOM = 7.5;

let map = null, base = '', lang = 'en';
let T = 2023;
let cellIndex = new Set(), loaded = new Map(), pending = new Set();
const cellFeatures = { type: 'FeatureCollection', features: [] };
let fillLoaded = false, fillLoading = null;
let damPoints = [];
let catchOn = false, catchLoaded = false, catchLoading = null;

export function initHydro(m, opts = {}) {
  map = m; base = opts.baseUrl ?? ''; lang = opts.lang ?? 'en';
  const empty = { type: 'FeatureCollection', features: [] };
  map.addSource('hydro-ov', { type: 'geojson', data: empty, tolerance: 0.25 });
  map.addSource('hydro-cells', { type: 'geojson', data: empty, tolerance: 0.2 });
  map.addSource('hydro-fill', { type: 'geojson', data: empty, tolerance: 0.3 });
  const before = map.getLayer('rivers') ? 'rivers' : undefined;
  const none = ['==', ['get', 'id'], '__none__'];
  // rivers and canals in full detail
  map.addLayer({ id: 'hydro-rivers', type: 'line', source: 'hydro-cells', minzoom: RIVER_MINZOOM, filter: none,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': RIVER, 'line-opacity': ['interpolate', ['linear'], ['zoom'], RIVER_MINZOOM, 0, RIVER_MINZOOM + 0.6, 0.95],
      'line-width': ['interpolate', ['linear'], ['zoom'], 8, ['match', ['get', 'w'], 'canal', 0.8, 1.2], 12, ['match', ['get', 'w'], 'canal', 1.6, 2.6], 16, ['match', ['get', 'w'], 'canal', 3, 6]] } }, before);   // under the lakes, so a new lake covers its river
  // shorelines first (a soft light band each side of the edge, like shallows and a beach), then the water over the inner half
  for (const [src, suffix, extra] of [['hydro-ov', 'ov-small', { maxzoom: CELL_MINZOOM + 0.6 }], ['hydro-ov', 'ov-big', {}], ['hydro-cells', 'cells', { minzoom: CELL_MINZOOM }]]) {
    map.addLayer({ id: `hydro-shore-${suffix}`, type: 'line', source: src, filter: none, ...extra,
      paint: { 'line-color': SHORE, 'line-blur': ['interpolate', ['linear'], ['zoom'], 6, 0.5, 14, 3], 'line-opacity': ['interpolate', ['linear'], ['zoom'], 6, 0.35, 10, 0.8],
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, 1, 10, 3, 14, 7, 17, 14] } }, before);
    map.addLayer({ id: `hydro-water-${suffix}`, type: 'fill', source: src, filter: none, ...extra,
      paint: { 'fill-color': ['match', ['get', 'k'], 'pan', '#8fbfcf', 'lagoon', '#5f9fbf', WATER], 'fill-antialias': true } }, before);
    map.addLayer({ id: `hydro-edge-${suffix}`, type: 'line', source: src, filter: none, ...extra,
      paint: { 'line-color': EDGE, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 6, 0.35, 12, 0.7], 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.4, 14, 1.2] } }, before);
  }
  // the lake rising behind a new wall
  map.addLayer({ id: 'hydro-fill-water', type: 'fill', source: 'hydro-fill', filter: none, paint: { 'fill-color': WATER, 'fill-opacity': 0.92 } }, before);
  map.addLayer({ id: 'hydro-fill-edge', type: 'line', source: 'hydro-fill', filter: none,
    paint: { 'line-color': '#e3f2fa', 'line-width': ['interpolate', ['linear'], ['zoom'], 7, 1, 13, 2.5], 'line-dasharray': ['literal', [2, 1.5]] } }, before);
  map.addLayer({ id: 'hydro-river-labels', type: 'symbol', source: 'hydro-cells', minzoom: 9.5, filter: none,
    layout: { 'symbol-placement': 'line', 'text-field': ['coalesce', ['get', lang === 'af' ? 'na' : 'n'], ['get', 'n']], 'text-font': ['Open Sans Italic'], 'text-size': 11.5, 'symbol-spacing': 350 },
    paint: { 'text-color': '#2f6f95', 'text-halo-color': 'rgba(250,244,228,0.85)', 'text-halo-width': 1.4 } });
  // dam walls: concrete when finished, a dashed line while building; a solid wall close up
  map.addLayer({ id: 'hydro-wall-casing', type: 'line', source: 'hydro-cells', minzoom: 10, filter: none,
    layout: { 'line-cap': 'butt' }, paint: { 'line-color': '#4b4537', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3, 14, 8, 17, 18] } });
  map.addLayer({ id: 'hydro-wall', type: 'line', source: 'hydro-cells', minzoom: 10, filter: none,
    layout: { 'line-cap': 'butt' }, paint: { 'line-color': '#e2ddcf', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.6, 14, 5, 17, 13] } });
  map.addLayer({ id: 'hydro-wall-building', type: 'line', source: 'hydro-cells', minzoom: 9, filter: none,
    paint: { 'line-color': '#c0702c', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 3, 14, 9, 17, 16], 'line-dasharray': ['literal', [1, 0.6]] } });
  map.addLayer({ id: 'hydro-wall-3d', type: 'fill-extrusion', source: 'hydro-cells', minzoom: 12.5, filter: none,
    paint: { 'fill-extrusion-color': '#d9d3c3', 'fill-extrusion-base': 0, 'fill-extrusion-height': 0,
      'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], 12.5, 0, 13.2, 0.95], 'fill-extrusion-vertical-gradient': true } });
  // names: lakes and dams, and a dam whose wall is still going up
  map.addSource('hydro-names', { type: 'geojson', data: empty });
  map.addLayer({ id: 'hydro-names', type: 'symbol', source: 'hydro-names', minzoom: 6.5,
    layout: { 'text-field': ['get', 'label'], 'text-font': ['Open Sans Italic'], 'text-max-width': 8, 'text-padding': 3,
      'text-anchor': ['case', ['get', 'building'], 'top', 'center'], 'text-offset': ['case', ['get', 'building'], ['literal', [0, 1.1]], ['literal', [0, 0]]],
      'text-size': ['interpolate', ['linear'], ['zoom'], 6.5, ['case', ['>', ['get', 'a'], 20], 11.5, 10.5], 11, 14], 'symbol-sort-key': ['-', ['get', 'a']] },
    paint: { 'text-color': ['case', ['get', 'building'], '#8a4a17', '#1f5a80'], 'text-halo-color': 'rgba(240,248,252,0.9)', 'text-halo-width': 1.5,
      'text-opacity': ['step', ['zoom'], ['case', ['>', ['get', 'a'], 8], 1, 0], 8, ['case', ['>', ['get', 'a'], 1], 1, 0], 9.5, 1] } });
  // catchments: a dam's catchment shows while the dam is being built and filled, and for a year after; with the
  // Layers switch on, every catchment of a dam that exists, and the major river basins
  map.addSource('hydro-catch', { type: 'geojson', data: empty, tolerance: 0.5 });
  map.addSource('hydro-basins', { type: 'geojson', data: empty, tolerance: 0.5 });
  map.addLayer({ id: 'hydro-basins', type: 'line', source: 'hydro-basins', layout: { visibility: 'none' },
    paint: { 'line-color': '#2f6f95', 'line-opacity': 0.45, 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1, 9, 2.2], 'line-dasharray': ['literal', [5, 2, 1, 2]] } }, before);
  map.addLayer({ id: 'hydro-catch-fill', type: 'fill', source: 'hydro-catch', filter: none,
    paint: { 'fill-color': '#3f8fc0', 'fill-opacity': ['case', ['get', 'active'], 0.12, 0.04] } }, before);
  map.addLayer({ id: 'hydro-catch-line', type: 'line', source: 'hydro-catch', filter: none,
    paint: { 'line-color': '#1f5a80', 'line-opacity': ['case', ['get', 'active'], 0.9, 0.4], 'line-width': ['case', ['get', 'active'], 2.2, 1], 'line-dasharray': ['literal', [3, 1.5]] } }, before);
  map.addLayer({ id: 'hydro-catch-label', type: 'symbol', source: 'hydro-catch', filter: none, minzoom: 5,
    layout: { 'symbol-placement': 'line', 'symbol-spacing': 420, 'text-font': ['Open Sans Italic'], 'text-size': 11.5, 'text-max-angle': 30,
      'text-field': ['get', 'label'] },
    paint: { 'text-color': '#1f5a80', 'text-halo-color': 'rgba(240,248,252,0.9)', 'text-halo-width': 1.5 } });
  // the base map's generalised rivers make way for the detailed ones close up
  for (const id of ['rivers', 'rivers-minor']) if (map.getLayer(id)) map.setLayerZoomRange(id, 0, CELL_MINZOOM + 0.2);
  load();
  map.on('moveend', () => { loadDetail(); loadCells(); });
}

async function load() {
  try {
    const [ov, idx] = await Promise.all([fetch(`${base}geo/hydro/overview.geojson`).then(r => r.json()), fetch(`${base}geo/hydro/cells/index.json`).then(r => r.json())]);
    cellIndex = new Set(idx);
    ovWater = ov.features.filter(f => !f.properties.label && !f.properties.dampt);
    damPoints = ov.features.filter(f => f.properties.dampt || f.properties.label);
    map.getSource('hydro-ov').setData({ type: 'FeatureCollection', features: ovWater });
    apply(true);
    loadDetail();
    loadCells();
  } catch (e) { console.warn('water layer:', e); }
}

/** The pans and dams under 5 km2 are smaller than a pixel at the opening zoom, so they come in a second file that is
 *  fetched only once the map is zoomed in to DETAIL_MINZOOM (lighter first visit, owner's go-ahead 18 Dec 2026;
 *  scripts/slim-hydro-overview.py makes the split). */
const DETAIL_MINZOOM = 6;
let ovWater = [], detailState = null;   // null → not asked, 'loading', 'done'
function loadDetail() {
  if (detailState || !map || map.getZoom() < DETAIL_MINZOOM - 0.3) return;
  detailState = 'loading';
  fetch(`${base}geo/hydro/overview-detail.geojson`).then(r => r.json()).then(fc => {
    ovWater = ovWater.concat(fc.features);
    map.getSource('hydro-ov').setData({ type: 'FeatureCollection', features: ovWater });
    detailState = 'done'; apply(true);
  }).catch(e => { detailState = null; console.warn('water detail:', e); });
}

function loadFill() {
  if (fillLoaded || fillLoading) return;
  fillLoading = fetch(`${base}geo/hydro/fill.geojson`).then(r => r.json()).then(fc => {
    map.getSource('hydro-fill').setData(fc); fillLoaded = true; apply(true);
  }).catch(e => console.warn('water fill:', e));
}

function loadCells() {
  if (!map || map.getZoom() < RIVER_MINZOOM - 0.3) return;
  const b = map.getBounds();
  const x0 = Math.floor(b.getWest() - 0.3), x1 = Math.floor(b.getEast() + 0.3), y0 = Math.floor(b.getSouth() - 0.3), y1 = Math.floor(b.getNorth() + 0.3);
  if ((x1 - x0 + 1) * (y1 - y0 + 1) > 30) return;   // too far out for detail
  const want = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
    const k = `${x}_${y}`;
    if (cellIndex.has(k) && !loaded.has(k) && !pending.has(k)) want.push(k);
  }
  if (!want.length) return;
  for (const k of want) pending.add(k);
  Promise.all(want.map(k => fetch(`${base}geo/hydro/cells/${k}.json`).then(r => r.json()).then(fc => { loaded.set(k, fc.features); }).catch(() => loaded.set(k, [])).finally(() => pending.delete(k))))
    .then(() => {
      // keep memory bounded: at most 40 cells, dropping the ones farthest from the view
      if (loaded.size > 40) {
        const c = map.getCenter();
        const far = [...loaded.keys()].map(k => { const [x, y] = k.split('_').map(Number); return [Math.hypot(x + 0.5 - c.lng, y + 0.5 - c.lat), k]; }).sort((a, b) => b[0] - a[0]);
        for (const [, k] of far.slice(0, loaded.size - 40)) loaded.delete(k);
      }
      cellFeatures.features = [].concat(...loaded.values());
      map.getSource('hydro-cells').setData(cellFeatures);
    });
}

/** The time filters, rebuilt when the viewer's month changes. */
function apply(force = false) {
  if (!map?.getLayer('hydro-water-cells')) return;
  const t = T;
  // a water body is there if it is natural, or its lake is full (or simply finished, when it has no filling stages)
  const present = ['any', ['!', ['has', 'f0']], ['>=', t, ['case', ['==', ['get', 'st'], 1], ['get', 'f1'], ['get', 'f0']]]];
  const isWater = ['all', ['!', ['has', 'river']], ['!', ['has', 'wall']], ['!', ['has', 'wallp']]];
  map.setFilter('hydro-water-ov-small', ['all', ['==', ['get', 'big'], 0], present]);
  map.setFilter('hydro-water-ov-big', ['all', ['==', ['get', 'big'], 1], present]);
  map.setFilter('hydro-water-cells', ['all', isWater, present]);
  for (const s of ['shore', 'edge']) {
    map.setFilter(`hydro-${s}-ov-small`, ['all', ['==', ['get', 'big'], 0], present]);
    map.setFilter(`hydro-${s}-ov-big`, ['all', ['==', ['get', 'big'], 1], present]);
    map.setFilter(`hydro-${s}-cells`, ['all', isWater, present]);
  }
  // filling: one stage at a time, stage k of n-1 between f0 + (k-1)/(n-1)·(f1-f0) and f0 + k/(n-1)·(f1-f0)
  const span = ['-', ['get', 'f1'], ['get', 'f0']];
  const stageStart = ['+', ['get', 'f0'], ['*', span, ['/', ['-', ['get', 'lv'], 1], ['-', ['get', 'n'], 1]]]];
  const stageEnd = ['+', ['get', 'f0'], ['*', span, ['/', ['get', 'lv'], ['-', ['get', 'n'], 1]]]];
  const filling = ['all', ['<=', stageStart, t], ['<', t, stageEnd]];
  map.setFilter('hydro-fill-water', filling);
  map.setFilter('hydro-fill-edge', filling);
  // load the stages once any dam is filling in the viewer's time
  if (!fillLoaded && damPoints.some(f => f.properties.dampt && f.properties.f0 <= t && t < (f.properties.f1 ?? f.properties.f0))) loadFill();
  map.setFilter('hydro-rivers', ['all', ['has', 'river'], ['any', ['!=', ['get', 'w'], 'canal'], t >= 2023]]);
  map.setFilter('hydro-river-labels', ['all', ['has', 'river'], ['has', 'n']]);
  const wallUp = ['all', ['has', 'wall'], ['>=', t, ['get', 'f0']]];
  map.setFilter('hydro-wall-casing', wallUp);
  map.setFilter('hydro-wall', wallUp);
  map.setFilter('hydro-wall-building', ['all', ['has', 'wall'], ['<=', ['get', 'b'], t], ['<', t, ['get', 'f0']]]);
  map.setFilter('hydro-wall-3d', ['all', ['has', 'wallp'], ['<=', ['get', 'b'], t]]);
  // the wall grows while it is being built
  const prog = ['min', 1, ['max', 0.08, ['/', ['-', t, ['get', 'b']], ['max', 0.01, ['-', ['get', 'f0'], ['get', 'b']]]]]];
  map.setPaintProperty('hydro-wall-3d', 'fill-extrusion-height', ['*', ['coalesce', ['get', 'h'], 20], prog]);
  // names
  const af = lang === 'af';
  const names = [];
  for (const f of damPoints) {
    const p = f.properties;
    const nm = (af && p.na) || p.n;
    if (!nm) continue;
    if (p.dampt) {   // a dam's own point: only while its wall is being built (the lake carries the name afterwards)
      if (p.b != null && p.b <= t && t < p.f0) names.push({ type: 'Feature', geometry: f.geometry, properties: { label: `${nm}\n(${af ? 'in aanbou' : 'under construction'})`, a: 50, building: true } });
      continue;
    }
    const shown = p.f0 == null || t >= (p.f1 ?? p.f0) || (t >= p.f0);
    if (shown) names.push({ type: 'Feature', geometry: f.geometry, properties: { label: nm, a: p.a ?? 0, building: false } });
  }
  map.getSource('hydro-names').setData({ type: 'FeatureCollection', features: names });
  applyCatchments();
  void force;
}

function loadCatchments() {
  if (catchLoaded || catchLoading) return catchLoading;
  catchLoading = Promise.all([fetch(`${base}geo/hydro/catchments.geojson`).then(r => r.json()), fetch(`${base}geo/hydro/basins.geojson`).then(r => r.json())])
    .then(([c, b]) => { catchFeatures = c.features; map.getSource('hydro-basins').setData(b); catchLoaded = true; applyCatchments(); })
    .catch(e => console.warn('catchments:', e));
  return catchLoading;
}
let catchFeatures = [];
function applyCatchments() {
  if (!map?.getSource('hydro-catch')) return;
  const t = T, af = lang === 'af';
  const active = (p) => p.b <= t && t < p.f1 + 1;
  // load the catchments as soon as a dam is being built or filled in the viewer's time
  if (!catchLoaded) { if (catchOn || damPoints.some(f => f.properties.dampt && (f.properties.b ?? f.properties.f0) <= t && t < (f.properties.f1 ?? f.properties.f0) + 1)) loadCatchments(); return; }
  const feats = [];
  for (const f of catchFeatures) {
    const p = f.properties;
    const on = active(p);
    if (!on && !(catchOn && t >= p.f0)) continue;
    const name = (af && p.na) || p.n;
    const area = p.km2.toLocaleString(af ? 'af-ZA' : 'en-ZA');
    feats.push({ type: 'Feature', geometry: f.geometry, properties: { dam: p.dam, active: on,
      label: af ? `Opvanggebied van ${name} · ${area} km²` : `Catchment of ${name} · ${area} km²` } });
  }
  map.getSource('hydro-catch').setData({ type: 'FeatureCollection', features: feats });
  const all = ['has', 'dam'];
  for (const id of ['hydro-catch-fill', 'hydro-catch-line']) map.setFilter(id, all);
  map.setFilter('hydro-catch-label', ['==', ['get', 'active'], true]);
}

export function setCatchmentsVisible(on) {
  catchOn = !!on;
  if (!map?.getLayer('hydro-basins')) return;
  map.setLayoutProperty('hydro-basins', 'visibility', catchOn ? 'visible' : 'none');
  if (catchOn) loadCatchments();
  applyCatchments();
}

let lastKey = '';
/** @param {number} t decimal year of the timeline */
export function updateHydro(t, language = lang) {
  if (!map) return;
  const key = `${Math.round(t * 12)}|${language}`;
  if (key === lastKey) return;
  lastKey = key;
  T = t; lang = language;
  if (map.getLayer('hydro-river-labels')) map.setLayoutProperty('hydro-river-labels', 'text-field', ['coalesce', ['get', lang === 'af' ? 'na' : 'n'], ['get', 'n']]);
  apply();
}
