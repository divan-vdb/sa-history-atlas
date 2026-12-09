// Viewer-driven animation (decision D20). Nothing here runs on its own: every change is a response
// to the viewer moving the timeline (dragging, stepping, or playback the viewer started).
//   fill  – a dam's reservoir spreads up the valley between anim.from and anim.to
//   draw  – a route draws itself along its course between anim.from and anim.to
//   burst – a short flash when the viewer's time movement crosses an event, styled by category
import { dateStartT } from './time.js';
import { CAT_COLOR, INK } from './config.js';

const LEVELS = 12;
const HYDRO_FILLS = true;
const BURST_MS = 1300;
const MAX_BURSTS = 6;
const MAX_JUMP_YEARS = 25;   // a bigger jump (era chip, link) is a teleport, not a journey: no bursts
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

let map, animated = [], routeLines = new Map(), bursts = [], burstRaf = 0, lastT = null, lastKey = '';

/** Records that carry an `anim` block, with their timing pre-parsed. */
function prepare(records) {
  return records.filter(r => r.anim).map(r => ({
    rec: r, type: r.anim.type, geom: r.anim.geom,
    from: dateStartT(r.anim.from), to: dateStartT(r.anim.to),
  }));
}

/** Cumulative distances along a LineString, for slicing by fraction. */
function measure(coords) {
  const cum = [0];
  for (let i = 1; i < coords.length; i++) {
    const [x0, y0] = coords[i - 1], [x1, y1] = coords[i];
    const k = Math.cos(((y0 + y1) / 2) * Math.PI / 180);
    cum.push(cum[i - 1] + Math.hypot((x1 - x0) * k, y1 - y0));
  }
  return cum;
}
function slice(line, frac) {
  const { coords, cum } = line;
  const target = cum[cum.length - 1] * frac;
  const out = [coords[0]];
  for (let i = 1; i < coords.length; i++) {
    if (cum[i] <= target) { out.push(coords[i]); continue; }
    const f = (target - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    out.push([coords[i - 1][0] + (coords[i][0] - coords[i - 1][0]) * f, coords[i - 1][1] + (coords[i][1] - coords[i - 1][1]) * f]);
    break;
  }
  return out;
}

const empty = () => ({ type: 'FeatureCollection', features: [] });

/**
 * @param {maplibregl.Map} m
 * @param {object} geo       FeatureCollection from geo/anim.geojson
 * @param {object[]} records all records
 * @returns {string[]}       layer ids that can be clicked to open a record
 */
export function initAnim(m, geo, records) {
  map = m;
  animated = prepare(records);
  const owner = new Map(animated.map(a => [a.geom, a.rec.id]));
  const water = [], routes = [];
  for (const f of geo?.features ?? []) {
    const id = owner.get(f.properties.geom);
    if (!id) continue;
    f.properties.id = id;
    if (f.properties.kind === 'fill') water.push(f);
    else if (f.properties.kind === 'draw') {
      routes.push(f);
      routeLines.set(f.properties.geom, { id, coords: f.geometry.coordinates, cum: measure(f.geometry.coordinates) });
    }
  }
  map.addSource('anim-water', { type: 'geojson', data: { type: 'FeatureCollection', features: water } });
  map.addSource('anim-route', { type: 'geojson', data: empty() });
  map.addSource('anim-head', { type: 'geojson', data: empty() });
  map.addSource('bursts', { type: 'geojson', data: empty() });
  const none = ['==', ['get', 'geom'], ''];
  map.addLayer({ id: 'anim-water', type: 'fill', source: 'anim-water', filter: none,
    paint: { 'fill-color': '#7fb6cf', 'fill-outline-color': '#4f8fb0' } }, 'lakes');
  map.addLayer({ id: 'anim-water-edge', type: 'line', source: 'anim-water', filter: none,
    paint: { 'line-color': '#e3f2f7', 'line-width': 1.4, 'line-opacity': 0.9 } }, 'lakes');
  map.addLayer({ id: 'anim-route-casing', type: 'line', source: 'anim-route', layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': 'rgba(253,248,234,0.9)', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 3.5, 9, 7] } }, 'rec-pulse');
  map.addLayer({ id: 'anim-route', type: 'line', source: 'anim-route', layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#4a4a4a', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.8, 9, 4] } }, 'rec-pulse');
  map.addLayer({ id: 'anim-route-centre', type: 'line', source: 'anim-route', minzoom: 6,
    paint: { 'line-color': '#f2c14e', 'line-width': 0.9, 'line-dasharray': [2, 2] } }, 'rec-pulse');
  map.addLayer({ id: 'anim-head', type: 'circle', source: 'anim-head',
    paint: { 'circle-radius': 5.75, 'circle-color': '#f2c14e', 'circle-stroke-color': '#4a4a4a', 'circle-stroke-width': 1.6, 'circle-pitch-alignment': 'map' } }, 'rec-pulse');
  map.addLayer({ id: 'bursts', type: 'circle', source: 'bursts',
    paint: { 'circle-radius': ['get', 'r'], 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': ['get', 'color'],
      'circle-stroke-width': ['get', 'w'], 'circle-stroke-opacity': ['get', 'o'], 'circle-pitch-alignment': 'map' } });
  map.addLayer({ id: 'bursts-core', type: 'circle', source: 'bursts', filter: ['>', ['get', 'core'], 0],
    paint: { 'circle-radius': ['*', 9, ['get', 'core']], 'circle-color': ['get', 'color'], 'circle-opacity': ['*', 0.55, ['get', 'core']],
      'circle-blur': 0.6, 'circle-pitch-alignment': 'map' } });
  return ['anim-water', 'anim-route'];
}

const progress = (a, t) => (t <= a.from ? 0 : t >= a.to ? 1 : (t - a.from) / (a.to - a.from || 1));

/**
 * Bring the animated features to time t.
 * @param {object} s   { t, cats:Set }
 */
export function updateAnim(s, records) {
  if (!map?.getSource('anim-water')) return;
  const visible = a => a.rec.cats.some(c => s.cats.has(c));
  const key = `${s.t}|${[...s.cats].join(',')}`;
  if (key !== lastKey) {
    lastKey = key;
    const levels = [], edges = [], lines = [], heads = [];
    for (const a of animated) {
      if (!visible(a)) continue;
      const p = progress(a, s.t);
      if (p <= 0) continue;
      if (a.type === 'fill') {
        if (HYDRO_FILLS) continue;   // the water layer (hydro.js) now fills every dam from OpenStreetMap shorelines, using these records' dates
        const lvl = Math.max(1, Math.ceil(p * LEVELS));
        levels.push(['all', ['==', ['get', 'geom'], a.geom], ['==', ['get', 'level'], lvl]]);
        if (p < 1) edges.push(['all', ['==', ['get', 'geom'], a.geom], ['==', ['get', 'level'], lvl]]);
      } else if (a.type === 'draw') {
        const line = routeLines.get(a.geom);
        if (!line) continue;
        const coords = p >= 1 ? line.coords : slice(line, p);
        lines.push({ type: 'Feature', properties: { id: a.rec.id }, geometry: { type: 'LineString', coordinates: coords } });
        if (p < 1) heads.push({ type: 'Feature', properties: { id: a.rec.id }, geometry: { type: 'Point', coordinates: coords[coords.length - 1] } });
      }
    }
    const none = ['==', ['get', 'geom'], ''];
    map.setFilter('anim-water', levels.length ? ['any', ...levels] : none);
    map.setFilter('anim-water-edge', edges.length ? ['any', ...edges] : none);
    map.getSource('anim-route').setData({ type: 'FeatureCollection', features: lines });
    map.getSource('anim-head').setData({ type: 'FeatureCollection', features: heads });
  }
  if (lastT !== null && s.t !== lastT) crossings(records, lastT, s);
  lastT = s.t;
}

/** Flash the events the viewer has just travelled past (forwards only). */
function crossings(records, from, s) {
  const to = s.t;
  if (reduceMotion.matches || to <= from || to - from > MAX_JUMP_YEARS) return;
  const hits = [];
  for (const r of records) {
    if (!r.loc || r.kind === 'appearance' || r.kind === 'person' || (r.prominence ?? 3) < 3) continue;
    if (!r.cats.some(c => s.cats.has(c))) continue;
    const st = dateStartT(r.start);
    if (st > from && st <= to) hits.push(r);
    else for (const ph of r.phases ?? []) {
      const pt = dateStartT(ph.date);
      if (pt > from && pt <= to) { hits.push(r); break; }
    }
  }
  if (!hits.length) return;
  hits.sort((a, b) => (b.prominence ?? 3) - (a.prominence ?? 3));
  const now = performance.now();
  for (const r of hits.slice(0, MAX_BURSTS)) {
    const cat = r.cats[0];
    bursts.push({ at: now, lng: r.loc.lng, lat: r.loc.lat, cat, color: CAT_COLOR[cat] ?? INK, big: (r.prominence ?? 3) >= 5 });
  }
  if (!burstRaf) burstRaf = requestAnimationFrame(tick);
}

/** One frame of the burst effects; stops itself once the last burst has faded. */
function tick(now) {
  bursts = bursts.filter(b => now - b.at < BURST_MS);
  const features = [];
  for (const b of bursts) {
    const p = (now - b.at) / BURST_MS;
    const ease = 1 - (1 - p) ** 3;
    const scale = b.big ? 1.35 : 1;
    const rings = b.cat === 'wars' ? [0, 0.18] : b.cat === 'discoveries' ? [0, 0.12, 0.24] : [0];
    for (const delay of rings) {
      const q = Math.max(0, (p - delay) / (1 - delay));
      if (q <= 0) continue;
      const e = 1 - (1 - q) ** 3;
      features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [b.lng, b.lat] },
        properties: { r: (6 + e * 44) * scale, w: 3.5 * (1 - q) + 0.8, o: 0.95 * (1 - q), color: b.color,
          core: delay === 0 ? Math.max(0, 1 - ease * 1.6) : 0 } });
    }
  }
  map.getSource('bursts')?.setData({ type: 'FeatureCollection', features });
  burstRaf = bursts.length ? requestAnimationFrame(tick) : 0;
}
