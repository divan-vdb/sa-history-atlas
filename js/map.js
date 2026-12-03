// MapLibre setup: base geography from geo/base.topo.json, record markers from data/.
import * as maplibregl from '../vendor/maplibre-gl/maplibre-gl.mjs';
import { visualState } from './lifecycle.js';
import { CAT_COLOR, INK, PAPER } from './config.js';
import { tr, getLang, fmtRange } from './i18n.js';
import { makeBoardTexture, scatterTrees, addDecorIcons, addPinIcons } from './board.js';
import { initAnim, updateAnim } from './anim.js';

const SA_BOUNDS = [[16.2, -35.2], [33.2, -21.9]];
const MAX_BOUNDS = [[2, -44], [50, -8]];
const HIT_LAYERS = ['rec-pins', 'rec-people', 'rec-places']; // animated dams and routes are added on load
const TERRAIN_BOUNDS = [12.66, -37.71, 37.96, -19.32];
const WALL_STEPS = 10;

let map;
let ctx;              // { getRecord, onSelect, onCount }
let lastKey = '';
let pulseRaf = 0;
let hoverPopup;
let peopleById = new Map();

function baseUrl() { return location.origin + location.pathname.replace(/[^/]*$/, ''); }

// ---------------------------------------------------------------- style
function baseStyle(geo, texture) {
  const lang = getLang();
  const nameField = ['get', lang === 'af' ? 'name_af' : 'name_en'];
  const src = (fc) => ({ type: 'geojson', data: fc });
  const halo = { 'text-halo-color': 'rgba(250,244,228,0.85)', 'text-halo-width': 1.4 };
  // Earth walls under the raised board: copies of its outline shifted down the screen.
  const walls = [];
  for (let i = WALL_STEPS - 1; i >= 0; i--) {
    const k = (i + 1) / WALL_STEPS;
    const shade = Math.round(74 + 70 * (1 - k)) ;
    const stripe = i % 3 === 0 ? -10 : 0;
    walls.push({ id: `wall-${i}`, type: 'fill', source: 'board',
      paint: { 'fill-color': `rgb(${shade + 26 + stripe},${shade - 2 + stripe},${Math.round(shade * 0.55) + stripe})`, 'fill-antialias': true,
        'fill-translate-anchor': 'viewport',
        'fill-translate': ['interpolate', ['linear'], ['zoom'], 3, ['literal', [0, 5 * k]], 5, ['literal', [0, 14 * k]], 7, ['literal', [0, 22 * k]], 10, ['literal', [0, 30 * k]]] } });
  }
  return {
    version: 8,
    glyphs: `${baseUrl()}assets/glyphs/{fontstack}/{range}.pbf`,
    sources: {
      land: src(geo.land), lakes: src(geo.lakes), rivers: src(geo.rivers), board: src(geo.board),
      borders: src(geo.borders_modern), provinces: src(geo.provinces_modern), labels: src(geo.labels),
      province_labels: src(geo.province_labels), country_labels: src(geo.country_labels),
      texture: { type: 'image', url: texture.url, coordinates: texture.coordinates },
      dem: { type: 'raster-dem', tiles: [`${baseUrl()}geo/terrain/{z}/{x}/{y}.png`], tileSize: 256, encoding: 'terrarium', minzoom: 3, maxzoom: 8, bounds: TERRAIN_BOUNDS },
      trees: { type: 'geojson', data: texture.trees },
      records: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    },
    layers: [
      { id: 'sea', type: 'background', paint: { 'background-color': '#e4ecee' } },
      { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': '#eee8d9' } },
      { id: 'coast', type: 'line', source: 'land', paint: { 'line-color': '#b9c8cb', 'line-width': 1 } },
      { id: 'board-shadow', type: 'fill', source: 'board',
        paint: { 'fill-color': 'rgba(60,45,20,0.16)', 'fill-translate-anchor': 'viewport',
          'fill-translate': ['interpolate', ['linear'], ['zoom'], 3, ['literal', [4, 9]], 5, ['literal', [8, 22]], 10, ['literal', [14, 44]]] } },
      ...walls,
      { id: 'board-base', type: 'fill', source: 'board', paint: { 'fill-color': '#b8a668' } },
      { id: 'board-texture', type: 'raster', source: 'texture', paint: { 'raster-fade-duration': 0, 'raster-resampling': 'linear' } },
      { id: 'relief-colour', type: 'color-relief', source: 'dem',
        paint: { 'color-relief-opacity': 0.9, 'color-relief-color': ['interpolate', ['linear'], ['elevation'],
          0, 'rgba(0,0,0,0)', 1700, 'rgba(0,0,0,0)', 2200, 'rgba(124,104,74,0.28)', 2700, 'rgba(118,102,84,0.5)', 3200, 'rgba(205,198,186,0.55)', 3500, 'rgba(240,238,232,0.7)'] } },
      { id: 'hillshade', type: 'hillshade', source: 'dem',
        paint: { 'hillshade-method': 'multidirectional', 'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 4, 1, 7, 0.8, 10, 0.55],
          'hillshade-accent-color': '#5b4a2a',
          'hillshade-illumination-direction': [270, 315, 0, 360], 'hillshade-illumination-altitude': [30, 30, 30, 30],
          'hillshade-highlight-color': ['rgba(255,247,222,0.55)', 'rgba(255,247,222,0.6)', 'rgba(255,247,222,0.4)', 'rgba(255,247,222,0.3)'],
          'hillshade-shadow-color': ['rgba(58,42,18,0.6)', 'rgba(58,42,18,0.7)', 'rgba(58,42,18,0.45)', 'rgba(58,42,18,0.35)'] } },
      { id: 'board-rim', type: 'line', source: 'board', paint: { 'line-color': 'rgba(255,246,214,0.85)', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1, 9, 2] } },
      { id: 'lakes', type: 'fill', source: 'lakes', paint: { 'fill-color': '#7fb6cf', 'fill-outline-color': '#4f8fb0' } },
      { id: 'provinces-casing', type: 'line', source: 'provinces', paint: { 'line-color': 'rgba(70,52,24,0.35)', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 2.2, 9, 4] } },
      { id: 'provinces', type: 'line', source: 'provinces',
        paint: { 'line-color': 'rgba(255,248,226,0.9)', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1, 9, 1.8], 'line-dasharray': [3, 2] } },
      { id: 'borders', type: 'line', source: 'borders',
        paint: { 'line-color': '#5e4a2c', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.2, 9, 2.4], 'line-dasharray': [4, 2], 'line-opacity': 0.8 } },
      { id: 'rivers', type: 'line', source: 'rivers', filter: ['<=', ['get', 'rank'], 7],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#3f8fc0', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, ['-', 2.6, ['*', 0.22, ['get', 'rank']]], 9, ['-', 4.4, ['*', 0.3, ['get', 'rank']]]] } },
      { id: 'rivers-minor', type: 'line', source: 'rivers', minzoom: 5.5, filter: ['>', ['get', 'rank'], 7],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#3f8fc0', 'line-width': ['interpolate', ['linear'], ['zoom'], 5.5, 0.5, 9, 1.4] } },
      { id: 'river-labels', type: 'symbol', source: 'rivers', minzoom: 5.5, filter: ['<=', ['get', 'rank'], 8],
        layout: { 'symbol-placement': 'line', 'text-field': nameField, 'text-font': ['Open Sans Italic'], 'text-size': 11, 'symbol-spacing': 400 },
        paint: { 'text-color': '#2f6f95', ...halo } },
      { id: 'country-labels', type: 'symbol', source: 'country_labels',
        layout: { 'text-field': nameField, 'text-font': ['Open Sans Semibold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 8, 15],
          'text-transform': 'uppercase', 'text-letter-spacing': 0.2 },
        paint: { 'text-color': '#8f8572', 'text-halo-color': 'rgba(238,232,217,0.9)', 'text-halo-width': 1.2 } },
      { id: 'province-labels', type: 'symbol', source: 'province_labels',
        layout: { 'text-field': nameField, 'text-font': ['Open Sans Semibold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 4, 10, 8, 15],
          'text-transform': 'uppercase', 'text-letter-spacing': 0.18, 'text-max-width': 7, 'text-padding': 4 },
        paint: { 'text-color': 'rgba(70,52,24,0.78)', ...halo } },
      { id: 'physical-labels', type: 'symbol', source: 'labels', minzoom: 5,
        layout: { 'text-field': nameField, 'text-font': ['Open Sans Italic'],
          'text-size': ['match', ['get', 'kind'], 'water', 15, 'region', 12, 11],
          'text-letter-spacing': ['match', ['get', 'kind'], 'water', 0.25, 'region', 0.15, 0.05],
          'text-transform': ['match', ['get', 'kind'], 'region', 'uppercase', 'none'], 'text-max-width': 8 },
        paint: { 'text-color': ['match', ['get', 'kind'], 'water', '#5f8a9c', '#6e5f42'], ...halo } },
      { id: 'water-labels', type: 'symbol', source: 'labels', maxzoom: 5, filter: ['==', ['get', 'kind'], 'water'],
        layout: { 'text-field': nameField, 'text-font': ['Open Sans Italic'], 'text-size': 14, 'text-letter-spacing': 0.25, 'text-max-width': 8 },
        paint: { 'text-color': '#7d9ba6' } },
    ],
  };
}

function addRecordLayers() {
  const label = (id, tier, minzoom) => ({
    id, type: 'symbol', source: 'records', minzoom,
    filter: ['all', ['==', ['get', 'labelTier'], tier], ['!=', ['get', 'mk'], 'person']],
    layout: { 'text-field': ['get', 'label'], 'text-font': ['Open Sans Semibold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11.5, 8, 13.5],
      'text-anchor': 'top', 'text-offset': [0, 0.45], 'text-max-width': 11, 'text-optional': true, 'symbol-sort-key': ['-', 10, ['get', 'prom']] },
    paint: { 'text-color': INK, 'text-opacity': ['max', 0.6, ['get', 'op']], 'text-halo-color': 'rgba(250,244,228,0.95)', 'text-halo-width': 1.8 },
  });
  map.addLayer({ id: 'rec-pulse', type: 'circle', source: 'records', filter: ['==', ['get', 'pulse'], true],
    paint: { 'circle-radius': 10, 'circle-color': ['get', 'color'], 'circle-opacity': 0.4, 'circle-blur': 0.3, 'circle-pitch-alignment': 'map' } });
  map.addLayer({ id: 'rec-selected', type: 'circle', source: 'records', filter: ['==', ['get', 'id'], ''],
    paint: { 'circle-radius': 13, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': '#f3c14b', 'circle-stroke-width': 3.5, 'circle-pitch-alignment': 'map' } });
  map.addLayer({ id: 'rec-places', type: 'circle', source: 'records', filter: ['==', ['get', 'mk'], 'place'],
    paint: { 'circle-radius': 4.5, 'circle-color': PAPER, 'circle-stroke-color': INK, 'circle-stroke-width': 1.6 } });
  map.addLayer({ id: 'rec-pins', type: 'symbol', source: 'records', filter: ['in', ['get', 'mk'], ['literal', ['point', 'site']]],
    layout: { 'icon-image': ['get', 'icon'], 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'icon-ignore-placement': true,
      'icon-pitch-alignment': 'viewport', 'symbol-sort-key': ['get', 'prom'], 'symbol-z-order': 'source',
      'icon-size': ['interpolate', ['linear'], ['zoom'], 4, ['*', 0.85, ['get', 'sz']], 8, ['*', 1.05, ['get', 'sz']]] },
    paint: { 'icon-opacity': ['get', 'op'] } });
  map.addLayer(label('rec-labels-0', 0, 0));
  map.addLayer(label('rec-labels-1', 1, 5));
  map.addLayer(label('rec-labels-2', 2, 6.5));
  map.addLayer({ id: 'rec-people', type: 'symbol', source: 'records', filter: ['==', ['get', 'mk'], 'person'],
    layout: { 'icon-image': 'person', 'icon-size': ['interpolate', ['linear'], ['zoom'], 4, 0.8, 9, 1.1], 'icon-offset': [24, -22], 'icon-pitch-alignment': 'viewport',
      'icon-allow-overlap': true, 'icon-ignore-placement': true,
      'text-field': ['get', 'label'], 'text-font': ['Open Sans Semibold'], 'text-size': 12.5, 'text-anchor': 'left', 'text-offset': [3.3, -1.7], 'text-optional': true },
    paint: { 'text-color': '#5e3f0b', 'text-halo-color': 'rgba(250,244,228,0.95)', 'text-halo-width': 1.8 } });
}

// ---------------------------------------------------------------- data → features
const RADIUS = { 5: 8, 4: 6.5, 3: 5.5, 2: 4.5, 1: 4 };
const SIZE = { 5: 1, 4: 0.9, 3: 0.8, 2: 0.72, 1: 0.65 };
function featureFor(rec, v) {
  const cat = rec.cats?.[0];
  let mk = 'point';
  let icon = `pin-${cat ?? 'landmarks'}`;
  if (rec.kind === 'site') { mk = 'site'; icon = v.style === 'scaffold' ? 'pin-site-scaffold' : v.style === 'ruin' ? 'pin-site-ruin' : 'pin-site'; }
  else if (rec.kind === 'place') mk = 'place';
  else if (rec.kind === 'appearance') mk = 'person';
  let label = v.label ?? tr(rec, 'title');
  if (mk === 'person') { const p = peopleById.get(rec.person); label = p ? tr(p, 'title') : label; }
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [rec.loc.lng, rec.loc.lat] },
    properties: {
      id: rec.id, mk, icon, style: v.style, op: v.opacity, pulse: !!v.pulse, labelTier: v.labelTier,
      prom: rec.prominence ?? 3, r: (RADIUS[rec.prominence] ?? 5) * (v.style === 'active' ? 1.15 : v.style === 'ghost' || v.style === 'fading' ? 0.8 : 1),
      sz: (SIZE[rec.prominence] ?? 0.8) * (v.style === 'active' || v.pulse ? 1.18 : v.style === 'ghost' || v.style === 'fading' ? 0.8 : 1),
      color: CAT_COLOR[cat] ?? INK, cat: cat ?? '', label,
      when: rec.kind === 'site' || rec.kind === 'place' ? '' : fmtRange(rec.start, rec.end, rec.date_precision),
    },
  };
}

/**
 * Recompute markers for time t. Cheap enough to call on every month change.
 * @param {object[]} records  all records with loc
 * @param {object} s          { t, mode, cats:Set, showPeople, lang, selected }
 */
export function update(records, s) {
  if (!map?.getSource('records')) return;
  const key = `${s.t}|${s.mode}|${[...s.cats].join(',')}|${s.showPeople}|${s.lang}`;
  if (key !== lastKey) {
    lastKey = key;
    const features = [];
    const counts = {};
    for (const rec of records) {
      if (!rec.loc) continue;
      if (rec.kind === 'appearance' && !s.showPeople) continue;
      if (rec.kind !== 'appearance' && !rec.cats.some(c => s.cats.has(c))) continue;
      const v = visualState(rec, s.t, { mode: s.mode, lang: s.lang });
      if (!v) continue;
      features.push(featureFor(rec, v));
      counts.total = (counts.total ?? 0) + 1;
    }
    // draw order: faint first, active last
    features.sort((a, b) => (a.properties.op - b.properties.op) || (a.properties.prom - b.properties.prom));
    map.getSource('records').setData({ type: 'FeatureCollection', features });
    ctx.onCount?.(counts.total ?? 0);
    // A ceremony pulses a few times after the viewer arrives at it, then holds a still ring (D19: nothing loops on its own).
    const anyPulse = features.some(f => f.properties.pulse);
    if (anyPulse) {
      pulseUntil = performance.now() + (reduceMotion.matches ? 0 : PULSE_MS);
      if (!pulseRaf) pulseRaf = requestAnimationFrame(animatePulse);
    }
  }
  map.setFilter('rec-selected', ['==', ['get', 'id'], s.selected ?? '']);
  updateAnim(s, records);
}

const PULSE_MS = 4200;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let pulseUntil = 0;
function animatePulse(now) {
  if (!map.getLayer('rec-pulse')) { pulseRaf = 0; return; }
  if (now >= pulseUntil) {
    map.setPaintProperty('rec-pulse', 'circle-radius', ['+', ['get', 'r'], 7]);
    map.setPaintProperty('rec-pulse', 'circle-opacity', 0.35);
    pulseRaf = 0;
    return;
  }
  const phase = (now / 1400) % 1;
  map.setPaintProperty('rec-pulse', 'circle-radius', ['+', ['get', 'r'], 4 + phase * 20]);
  map.setPaintProperty('rec-pulse', 'circle-opacity', 0.55 * (1 - phase));
  pulseRaf = requestAnimationFrame(animatePulse);
}

export function setLanguage(lang) {
  const nameField = ['get', lang === 'af' ? 'name_af' : 'name_en'];
  for (const id of ['river-labels', 'physical-labels', 'water-labels', 'province-labels', 'country-labels']) if (map.getLayer(id)) map.setLayoutProperty(id, 'text-field', nameField);
  lastKey = '';
}

export function setReference({ borders, provinces, physical }) {
  if (!map) return;
  const vis = (on) => (on ? 'visible' : 'none');
  map.setLayoutProperty('borders', 'visibility', vis(borders));
  for (const id of ['provinces', 'provinces-casing', 'province-labels']) map.setLayoutProperty(id, 'visibility', vis(provinces));
  for (const id of ['physical-labels', 'river-labels', 'water-labels']) map.setLayoutProperty(id, 'visibility', vis(physical));
}

export function flyTo(rec) {
  if (!rec?.loc) return;
  const zoom = { exact: 7.5, town: 7, region: 6, approx: 6 }[rec.loc.precision] ?? 6.5;
  map.flyTo({ center: [rec.loc.lng, rec.loc.lat], zoom: Math.max(map.getZoom(), zoom), essential: true, speed: 1.2 });
}

export function resize() { map?.resize(); }

// ---------------------------------------------------------------- interaction
function idsAt(point, pad) {
  const box = [[point.x - pad, point.y - pad], [point.x + pad, point.y + pad]];
  const feats = map.queryRenderedFeatures(box, { layers: HIT_LAYERS });
  return [...new Set(feats.map(f => f.properties.id))];
}

function setupInteraction() {
  const coarse = matchMedia('(pointer: coarse)').matches;
  map.on('click', (e) => {
    const ids = idsAt(e.point, coarse ? 14 : 7);
    if (ids.length) ctx.onSelect(ids);
  });
  hoverPopup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 12, className: 'atlas-tip', maxWidth: '260px' });
  map.on('mousemove', (e) => {
    const ids = idsAt(e.point, 6);
    map.getCanvas().style.cursor = ids.length ? 'pointer' : '';
    if (!ids.length) { hoverPopup.remove(); return; }
    const recs = ids.map(ctx.getRecord).filter(Boolean);
    const html = recs.slice(0, 4).map(r => {
      const title = r.kind === 'appearance' ? `${tr(peopleById.get(r.person) ?? r, 'title')}: ${tr(r, 'activity')}` : tr(r, 'title');
      return `<div class="tip-row"><strong>${escapeHtml(title)}</strong><span>${escapeHtml(fmtRange(r.start, r.end, r.date_precision))}</span></div>`;
    }).join('') + (recs.length > 4 ? `<div class="tip-more">+${recs.length - 4}</div>` : '');
    hoverPopup.setLngLat(e.lngLat).setHTML(html).addTo(map);
  });
  map.on('mouseout', () => hoverPopup.remove());
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/**
 * @param {HTMLElement} container
 * @param {object} geo   GeoJSON FeatureCollections keyed by base layer name
 * @param {object} context { getRecord(id), onSelect(ids), onCount(n), people: Map }
 */
export async function initMap(container, geo, context) {
  ctx = context;
  peopleById = context.people;
  const texture = await makeBoardTexture(geo.board);
  texture.trees = scatterTrees(texture.sample);
  const narrow = container.clientWidth < 700;
  return new Promise((resolve, reject) => {
    map = new maplibregl.Map({
      container,
      style: baseStyle(geo, texture),
      bounds: SA_BOUNDS,
      fitBoundsOptions: { padding: narrow ? 10 : 30 },
      maxBounds: MAX_BOUNDS,
      minZoom: 3,
      maxZoom: 12,
      maxPitch: 60,
      attributionControl: false,
      renderWorldCopies: false,
    });
    map.keyboard.disable(); // arrow keys move the timeline instead (plan §6)
    map.addControl(new maplibregl.NavigationControl({ showCompass: true, visualizePitch: true }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
    map.addControl(new maplibregl.AttributionControl({ compact: true,
      customAttribution: 'Natural Earth · Terrain Tiles on AWS (Mapzen; SRTM, GMTED, ETOPO1) · MapLibre' }), 'bottom-right');
    map.on('error', (e) => console.warn('map:', e?.error?.message ?? e));
    map.once('load', () => {
      addDecorIcons(map);
      map.addLayer({ id: 'trees', type: 'symbol', source: 'trees',
        layout: { 'icon-image': ['get', 'kind'], 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'icon-ignore-placement': true,
          'icon-pitch-alignment': 'viewport', 'symbol-z-order': 'viewport-y',
          'icon-size': ['interpolate', ['linear'], ['zoom'], 4, ['*', 0.55, ['get', 's']], 7, ['*', 0.9, ['get', 's']], 10, ['*', 1.3, ['get', 's']]] } }, 'river-labels');
      addPinIcons(map, CAT_COLOR, INK, PAPER);
      addRecordLayers();
      HIT_LAYERS.push(...initAnim(map, geo.anim, context.animRecords ?? []));
      setupInteraction();
      container.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
      // tilt the board towards the viewer, like a diorama
      map.jumpTo({ pitch: narrow ? 38 : 48, zoom: map.getZoom() + (narrow ? 0.15 : 0.3), center: [map.getCenter().lng + 0.3, map.getCenter().lat - 1.1] });
      resolve(map);
    });
    setTimeout(() => { if (!map.loaded()) reject(new Error('Map did not finish loading')); }, 30000);
  });
}
