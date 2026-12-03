// MapLibre setup: base geography from geo/base.topo.json, record markers from data/.
import * as maplibregl from '../vendor/maplibre-gl/maplibre-gl.mjs';
import { visualState } from './lifecycle.js';
import { CAT_COLOR, INK, PAPER } from './config.js';
import { tr, getLang, fmtRange } from './i18n.js';

const SA_BOUNDS = [[16.2, -35.2], [33.2, -21.9]];
const MAX_BOUNDS = [[2, -44], [50, -8]];
const HIT_LAYERS = ['rec-points', 'rec-sites', 'rec-people', 'rec-places'];

let map;
let ctx;              // { getRecord, onSelect, onCount }
let lastKey = '';
let pulseRaf = 0;
let hoverPopup;
let peopleById = new Map();

function baseUrl() { return location.origin + location.pathname.replace(/[^/]*$/, ''); }

// ---------------------------------------------------------------- icons (drawn in code, plan D11)
function makeIcon(draw, size = 44) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const img = g.getImageData(0, 0, size, size);
  return { width: size, height: size, data: new Uint8Array(img.data.buffer) };
}
function disc(g, s, fill, stroke, dash) {
  g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 3, 0, Math.PI * 2);
  g.fillStyle = fill; g.fill();
  g.lineWidth = 2.5; g.strokeStyle = stroke; g.setLineDash(dash ?? []); g.stroke(); g.setLineDash([]);
}
function monument(g, s, color, broken) {
  const cx = s / 2;
  g.fillStyle = color;
  g.beginPath(); // obelisk
  g.moveTo(cx, s * 0.2); g.lineTo(cx + 4, s * 0.3); g.lineTo(cx + 5, s * 0.66); g.lineTo(cx - 5, s * 0.66); g.lineTo(cx - 4, s * 0.3); g.closePath();
  g.fill();
  g.fillRect(cx - 10, s * 0.66, 20, 5); // plinth
  if (broken) { g.clearRect(cx - 6, s * 0.36, 12, 3); g.clearRect(cx + 1, s * 0.2, 6, 8); }
}
function addIcons() {
  map.addImage('site', makeIcon((g, s) => { disc(g, s, PAPER, INK); monument(g, s, INK); }), { pixelRatio: 2 });
  map.addImage('site-scaffold', makeIcon((g, s) => {
    disc(g, s, '#efe6cf', INK, [4, 3]);
    g.strokeStyle = INK; g.lineWidth = 1.5;
    for (let x = s * 0.32; x <= s * 0.68; x += s * 0.12) { g.beginPath(); g.moveTo(x, s * 0.28); g.lineTo(x, s * 0.72); g.stroke(); }
    for (let y = s * 0.34; y <= s * 0.7; y += s * 0.12) { g.beginPath(); g.moveTo(s * 0.28, y); g.lineTo(s * 0.72, y); g.stroke(); }
  }), { pixelRatio: 2 });
  map.addImage('site-ruin', makeIcon((g, s) => { disc(g, s, '#e8e2d6', '#8a8172', [2, 3]); monument(g, s, '#8a8172', true); }), { pixelRatio: 2 });
  map.addImage('person', makeIcon((g, s) => {
    disc(g, s, PAPER, '#a87a1f');
    g.fillStyle = INK;
    g.beginPath(); g.arc(s / 2, s * 0.38, s * 0.12, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(s / 2, s * 0.74, s * 0.22, s * 0.16, 0, Math.PI, 0); g.fill();
  }), { pixelRatio: 2 });
}

// ---------------------------------------------------------------- style
function baseStyle(geo) {
  const lang = getLang();
  const nameField = ['get', lang === 'af' ? 'name_af' : 'name_en'];
  const src = (fc) => ({ type: 'geojson', data: fc });
  return {
    version: 8,
    glyphs: `${baseUrl()}assets/glyphs/{fontstack}/{range}.pbf`,
    sources: {
      land: src(geo.land), lakes: src(geo.lakes), rivers: src(geo.rivers),
      borders: src(geo.borders_modern), provinces: src(geo.provinces_modern), labels: src(geo.labels),
      records: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    },
    layers: [
      { id: 'sea', type: 'background', paint: { 'background-color': '#c9d8d8' } },
      { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': '#efe6cf' } },
      { id: 'coast', type: 'line', source: 'land', paint: { 'line-color': '#6f8a8c', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.8, 9, 1.6] } },
      { id: 'lakes', type: 'fill', source: 'lakes', paint: { 'fill-color': '#c9d8d8', 'fill-outline-color': '#6f8a8c' } },
      { id: 'rivers', type: 'line', source: 'rivers', filter: ['<=', ['get', 'rank'], 7],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#7c9fa8', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, ['-', 2.2, ['*', 0.2, ['get', 'rank']]], 9, ['-', 4, ['*', 0.3, ['get', 'rank']]]] } },
      { id: 'rivers-minor', type: 'line', source: 'rivers', minzoom: 5.5, filter: ['>', ['get', 'rank'], 7],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#7c9fa8', 'line-width': ['interpolate', ['linear'], ['zoom'], 5.5, 0.4, 9, 1.2] } },
      { id: 'provinces', type: 'line', source: 'provinces', layout: { visibility: 'none' },
        paint: { 'line-color': '#9b8f78', 'line-width': 0.8, 'line-dasharray': [1, 2] } },
      { id: 'borders', type: 'line', source: 'borders',
        paint: { 'line-color': '#8a7c63', 'line-width': 1, 'line-dasharray': [4, 3], 'line-opacity': 0.55 } },
      { id: 'river-labels', type: 'symbol', source: 'rivers', minzoom: 5.5,
        filter: ['<=', ['get', 'rank'], 8],
        layout: { 'symbol-placement': 'line', 'text-field': nameField, 'text-font': ['Open Sans Italic'], 'text-size': 11, 'symbol-spacing': 400 },
        paint: { 'text-color': '#4c6f7a', 'text-halo-color': '#efe6cf', 'text-halo-width': 1.2 } },
      { id: 'physical-labels', type: 'symbol', source: 'labels',
        layout: { 'text-field': nameField, 'text-font': ['Open Sans Italic'],
          'text-size': ['match', ['get', 'kind'], 'water', 15, 'region', 12, 11],
          'text-letter-spacing': ['match', ['get', 'kind'], 'water', 0.25, 'region', 0.15, 0.05],
          'text-transform': ['match', ['get', 'kind'], 'region', 'uppercase', 'none'], 'text-max-width': 8 },
        paint: { 'text-color': ['match', ['get', 'kind'], 'water', '#4c6f7a', '#857659'], 'text-halo-color': 'rgba(239,230,207,0.8)', 'text-halo-width': 1 } },
    ],
  };
}

function addRecordLayers() {
  const label = (id, tier, minzoom) => ({
    id, type: 'symbol', source: 'records', minzoom,
    filter: ['all', ['==', ['get', 'labelTier'], tier], ['!=', ['get', 'mk'], 'person']],
    layout: { 'text-field': ['get', 'label'], 'text-font': ['Open Sans Semibold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 8, 13],
      'text-anchor': 'top', 'text-offset': [0, 1.0], 'text-max-width': 11, 'text-optional': true, 'symbol-sort-key': ['-', 10, ['get', 'prom']] },
    paint: { 'text-color': INK, 'text-opacity': ['max', 0.55, ['get', 'op']], 'text-halo-color': PAPER, 'text-halo-width': 1.6 },
  });
  map.addLayer({ id: 'rec-pulse', type: 'circle', source: 'records', filter: ['==', ['get', 'pulse'], true],
    paint: { 'circle-radius': 10, 'circle-color': ['get', 'color'], 'circle-opacity': 0.4, 'circle-blur': 0.3 } });
  map.addLayer({ id: 'rec-places', type: 'circle', source: 'records', filter: ['==', ['get', 'mk'], 'place'],
    paint: { 'circle-radius': 4, 'circle-color': PAPER, 'circle-stroke-color': INK, 'circle-stroke-width': 1.5 } });
  map.addLayer({ id: 'rec-points', type: 'circle', source: 'records', filter: ['==', ['get', 'mk'], 'point'],
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, ['get', 'r'], 9, ['*', 1.5, ['get', 'r']]],
      'circle-color': ['get', 'color'], 'circle-opacity': ['get', 'op'],
      'circle-stroke-color': ['case', ['==', ['get', 'style'], 'active'], INK, PAPER],
      'circle-stroke-width': ['case', ['==', ['get', 'style'], 'active'], 2, 1.2], 'circle-stroke-opacity': ['get', 'op'] } });
  map.addLayer({ id: 'rec-sites', type: 'symbol', source: 'records', filter: ['==', ['get', 'mk'], 'site'],
    layout: { 'icon-image': ['get', 'icon'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 4, 0.85, 9, 1.2], 'icon-allow-overlap': true, 'icon-ignore-placement': true },
    paint: { 'icon-opacity': ['get', 'op'] } });
  map.addLayer({ id: 'rec-selected', type: 'circle', source: 'records', filter: ['==', ['get', 'id'], ''],
    paint: { 'circle-radius': 16, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': '#a87a1f', 'circle-stroke-width': 3 } });
  map.addLayer(label('rec-labels-0', 0, 0));
  map.addLayer(label('rec-labels-1', 1, 5));
  map.addLayer(label('rec-labels-2', 2, 6.5));
  map.addLayer({ id: 'rec-people', type: 'symbol', source: 'records', filter: ['==', ['get', 'mk'], 'person'],
    layout: { 'icon-image': 'person', 'icon-size': ['interpolate', ['linear'], ['zoom'], 4, 0.9, 9, 1.25], 'icon-offset': [18, -16],
      'icon-allow-overlap': true, 'icon-ignore-placement': true,
      'text-field': ['get', 'label'], 'text-font': ['Open Sans Semibold'], 'text-size': 12, 'text-anchor': 'left', 'text-offset': [2.6, -1.3], 'text-optional': true },
    paint: { 'text-color': '#6b4a10', 'text-halo-color': PAPER, 'text-halo-width': 1.6 } });
}

// ---------------------------------------------------------------- data → features
const RADIUS = { 5: 8, 4: 6.5, 3: 5.5, 2: 4.5, 1: 4 };
function featureFor(rec, v) {
  const cat = rec.cats?.[0];
  let mk = 'point';
  let icon;
  if (rec.kind === 'site') { mk = 'site'; icon = v.style === 'scaffold' ? 'site-scaffold' : v.style === 'ruin' ? 'site-ruin' : 'site'; }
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
    const anyPulse = features.some(f => f.properties.pulse);
    if (anyPulse && !pulseRaf) pulseRaf = requestAnimationFrame(animatePulse);
  }
  map.setFilter('rec-selected', ['==', ['get', 'id'], s.selected ?? '']);
}

function animatePulse(now) {
  const phase = (now / 1400) % 1;
  if (map.getLayer('rec-pulse')) {
    map.setPaintProperty('rec-pulse', 'circle-radius', ['+', ['get', 'r'], 4 + phase * 20]);
    map.setPaintProperty('rec-pulse', 'circle-opacity', 0.55 * (1 - phase));
  }
  const features = map.querySourceFeatures('records', { filter: ['==', ['get', 'pulse'], true] });
  pulseRaf = features.length ? requestAnimationFrame(animatePulse) : 0;
}

export function setLanguage(lang) {
  const nameField = ['get', lang === 'af' ? 'name_af' : 'name_en'];
  for (const id of ['river-labels', 'physical-labels']) if (map.getLayer(id)) map.setLayoutProperty(id, 'text-field', nameField);
  lastKey = '';
}

export function setReference({ borders, provinces, physical }) {
  if (!map) return;
  const vis = (on) => (on ? 'visible' : 'none');
  map.setLayoutProperty('borders', 'visibility', vis(borders));
  map.setLayoutProperty('provinces', 'visibility', vis(provinces));
  map.setLayoutProperty('physical-labels', 'visibility', vis(physical));
  map.setLayoutProperty('river-labels', 'visibility', vis(physical));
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
export function initMap(container, geo, context) {
  ctx = context;
  peopleById = context.people;
  return new Promise((resolve, reject) => {
    map = new maplibregl.Map({
      container,
      style: baseStyle(geo),
      bounds: SA_BOUNDS,
      fitBoundsOptions: { padding: 24 },
      maxBounds: MAX_BOUNDS,
      minZoom: 3,
      maxZoom: 13,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      attributionControl: false,
      renderWorldCopies: false,
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
    map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: 'Natural Earth (public domain) · MapLibre' }), 'bottom-right');
    map.on('error', (e) => console.warn('map:', e?.error?.message ?? e));
    map.once('load', () => {
      addIcons();
      addRecordLayers();
      setupInteraction();
      resolve(map);
    });
    setTimeout(() => { if (!map.loaded()) reject(new Error('Map did not finish loading')); }, 20000);
  });
}
