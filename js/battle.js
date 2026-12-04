// Strategic layout of a battle on the map: a war-table sheet over the battlefield with the river,
// gullies and hills, each side's positions, and the movements of each phase of the day.
// Geometry: geo/battles/<id>.geojson (scripts/build-battles.py). Everything here starts only when
// the viewer opens a battle or presses a button (D19).
import { t, trx, getLang } from './i18n.js';

let map, ctxCb, rec = null, phase = 0, geo = null, dashRaf = 0, hud;
const LAYERS = ['battle-canvas', 'battle-canvas-edge', 'battle-grid', 'battle-marsh', 'battle-reeds', 'battle-hill', 'battle-hill-edge', 'battle-water',
  'battle-donga-casing', 'battle-donga', 'battle-ridge', 'battle-force', 'battle-force-edge', 'battle-laager', 'battle-laager-edge', 'battle-wagons',
  'battle-fire', 'battle-move-casing', 'battle-move', 'battle-arrows', 'battle-guns', 'battle-fords', 'battle-labels', 'battle-line-labels'];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const DASHES = [[0, 4, 3], [0.5, 4, 2.5], [1, 4, 2], [1.5, 4, 1.5], [2, 4, 1], [2.5, 4, 0.5], [3, 4, 0], [0, 0.5, 3, 3.5], [0, 1, 3, 3], [0, 1.5, 3, 2.5], [0, 2, 3, 2], [0, 2.5, 3, 1.5], [0, 3, 3, 1], [0, 3.5, 3, 0.5]];

function sdfIcon(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = '#000'; draw(g, w, h);
  return { width: w, height: h, data: new Uint8Array(g.getImageData(0, 0, w, h).data.buffer) };
}

/** @param {object} callbacks { onPhase(n), sfx(name), battleMood(bool) } */
export function initBattle(m, stageEl, callbacks) {
  map = m; ctxCb = callbacks;
  map.addImage('battle-arrow', sdfIcon(32, 32, (g) => { g.beginPath(); g.moveTo(16, 2); g.lineTo(30, 28); g.lineTo(16, 21); g.lineTo(2, 28); g.closePath(); g.fill(); }), { sdf: true, pixelRatio: 2 });
  map.addImage('battle-gun', sdfIcon(32, 32, (g) => { g.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 6 : 15, a = (i / 16) * Math.PI * 2; g.lineTo(16 + r * Math.cos(a), 16 + r * Math.sin(a)); } g.closePath(); g.fill(); }), { sdf: true, pixelRatio: 2 });
  map.addImage('battle-ford', sdfIcon(32, 32, (g) => { g.lineWidth = 4; for (const y of [10, 16, 22]) { g.beginPath(); g.moveTo(4, y); g.bezierCurveTo(10, y - 5, 16, y + 5, 28, y); g.strokeStyle = '#000'; g.stroke(); } }), { sdf: true, pixelRatio: 2 });
  hud = document.createElement('div');
  hud.className = 'hud-battle'; hud.hidden = true;
  hud.innerHTML = `<button type="button" class="icon-btn" data-b="prev" aria-label="">‹</button>
    <div style="min-width:0"><div class="hb-title"></div><div class="hb-phase"></div><div class="hb-time"></div></div>
    <button type="button" class="icon-btn" data-b="next" aria-label="">›</button>
    <button type="button" class="btn" data-b="leave"></button>`;
  hud.addEventListener('click', (e) => {
    const b = e.target.closest('[data-b]')?.dataset.b;
    if (!b || !rec) return;
    if (b === 'prev') setPhase(Math.max(1, phase - 1));
    if (b === 'next') setPhase(Math.min(rec.battle.phases.length, phase + 1));
    if (b === 'leave') leave();
  });
  stageEl.append(hud);
}

export function activeId() { return rec?.id ?? null; }
export function currentPhase() { return phase; }

/** Show the overview of a battle (all phases, faint) while its dossier is open. */
export async function showBattle(r) {
  if (!r?.battle) { hideBattle(); return; }
  if (rec?.id === r.id) return;
  hideBattle();
  rec = r; phase = 0;
  try { geo = await (await fetch(`geo/battles/${r.battle.geom}.geojson`)).json(); }
  catch { rec = null; return; }
  if (rec !== r) return; // another record was opened meanwhile
  addArrowheads(geo);
  map.addSource('battle', { type: 'geojson', data: geo });
  addLayers(r);
  applyPhase();
}

export function hideBattle() {
  cancelAnimationFrame(dashRaf);
  for (const id of LAYERS) if (map.getLayer(id)) map.removeLayer(id);
  if (map.getSource('battle')) map.removeSource('battle');
  if (rec && phase) { ctxCb.battleMood?.(false); }
  rec = null; phase = 0; geo = null;
  hidePin(null);
  if (hud) hud.hidden = true;
  document.body.classList.remove('battle-mode');
}

/** Fly into the battlefield (viewer pressed "View the battlefield") and start at phase 1. */
export function enter(r) {
  if (!r?.battle) return;
  const go = () => {
    document.body.classList.add('battle-mode');
    ctxCb.battleMood?.(true);
    hidePin(r.id);
    requestAnimationFrame(() => setPhase(1)); // after the layout has settled (the sheet shrinks on phones)
  };
  if (rec?.id === r.id) go(); else showBattle(r).then(go);
}

export function leave() {
  if (!rec) return;
  const r = rec;
  phase = 0; applyPhase(); ctxCb.onPhase?.(0);
  hud.hidden = true;
  document.body.classList.remove('battle-mode');
  ctxCb.battleMood?.(false);
  hidePin(null);
  map.flyTo({ center: [r.loc.lng, r.loc.lat], zoom: 8.5, pitch: 48, bearing: 0, duration: reduceMotion.matches ? 0 : 1800, essential: true });
}

export function setPhase(n, opts = {}) {
  if (!rec) return;
  phase = n;
  applyPhase();
  const ph = rec.battle.phases[n - 1];
  if (ph) {
    hud.hidden = false;
    hud.querySelector('.hb-title').textContent = `${t('battle.tactical')} · ${t('battle.phase_of', { n, m: rec.battle.phases.length })}`;
    hud.querySelector('.hb-phase').textContent = trx(ph, 'title');
    hud.querySelector('.hb-time').textContent = trx(ph, 'time');
    hud.querySelector('[data-b="prev"]').setAttribute('aria-label', t('battle.prev'));
    hud.querySelector('[data-b="next"]').setAttribute('aria-label', t('battle.next'));
    hud.querySelector('[data-b="leave"]').textContent = t('battle.leave');
  }
  ctxCb.onPhase?.(n);
  ctxCb.sfx?.('phase');
  animateDashes();
  if (opts.camera !== false) focusPhase(n);
}

/** Move the camera to frame the features of phase n (with the laager), keeping the war-table tilt. */
function focusPhase(n) {
  if (!geo || !rec) return;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const walk = (c) => { if (typeof c[0] === 'number') { x0 = Math.min(x0, c[0]); x1 = Math.max(x1, c[0]); y0 = Math.min(y0, c[1]); y1 = Math.max(y1, c[1]); } else c.forEach(walk); };
  for (const f of geo.features) if (f.properties.phase === n || f.properties.role === 'laager') walk(f.geometry.coordinates);
  if (!isFinite(x0)) return;
  const pad = { top: 90, bottom: 150, left: 70, right: 70 };
  const panel = document.getElementById('panel'), box = map.getContainer().getBoundingClientRect();
  if (panel && !panel.hidden) {
    const r = panel.getBoundingClientRect();
    if (r.width < box.width * 0.9) pad.right += Math.max(0, box.right - r.left); else pad.bottom += Math.max(0, box.bottom - r.top);
  }
  if (box.width < 760) { pad.top = 86; pad.bottom = 20; pad.left = pad.right = 24; } // phase bar on top; the sheet shrinks
  const panelNow = document.getElementById('panel');
  if (box.width < 760 && panelNow && !panelNow.hidden) pad.bottom += Math.max(0, box.bottom - panelNow.getBoundingClientRect().top);
  const maxV = box.height * 0.85;
  if (pad.top + pad.bottom > maxV) { const k = maxV / (pad.top + pad.bottom); pad.top *= k; pad.bottom *= k; }
  const cam = map.cameraForBounds([[x0, y0], [x1, y1]], { padding: pad });
  if (!cam) return;
  const v = rec.battle.view ?? {};
  map.flyTo({ center: cam.center, zoom: Math.min(15.6, cam.zoom - 0.15), pitch: v.pitch ?? 50, bearing: v.bearing ?? 0, duration: reduceMotion.matches ? 0 : 1600, essential: true });
}

/** While on the battlefield, the battle's own pin would cover the laager: hide it. */
function hidePin(id) {
  if (!map.getLayer('rec-pins')) return;
  const base = ['in', ['get', 'mk'], ['literal', ['point', 'site']]];
  map.setFilter('rec-pins', id ? ['all', base, ['!=', ['get', 'id'], id]] : base);
}

// ---------------------------------------------------------------- drawing
function addArrowheads(fc) {
  const heads = [];
  for (const f of fc.features) {
    if (f.properties.role !== 'move' && f.properties.role !== 'fire') continue;
    const c = f.geometry.coordinates, [a, b] = [c[c.length - 2], c[c.length - 1]];
    const k = Math.cos((b[1] * Math.PI) / 180);
    const bearing = (Math.atan2((b[0] - a[0]) * k, b[1] - a[1]) * 180) / Math.PI;
    heads.push({ type: 'Feature', geometry: { type: 'Point', coordinates: b }, properties: { ...f.properties, role: f.properties.role === 'fire' ? 'fire-head' : 'arrow', bearing, name: '' } });
  }
  // one label point per named area (polygon labels would repeat across tile edges)
  for (const f of fc.features) {
    if (f.geometry.type !== 'Polygon' || !f.properties.name) continue;
    const ring = f.geometry.coordinates[0];
    const c = ring.reduce((a, p) => [a[0] + p[0] / ring.length, a[1] + p[1] / ring.length], [0, 0]);
    heads.push({ type: 'Feature', geometry: { type: 'Point', coordinates: c }, properties: { ...f.properties, labelFor: f.properties.role, role: 'area-label' } });
  }
  fc.features.push(...heads);
}

function addLayers(r) {
  const sideColour = ['match', ['get', 'side'], 'a', r.battle.sides[0].colour, 'b', r.battle.sides[1]?.colour ?? '#b5462f', '#6b5a40'];
  const role = (...roles) => ['in', ['get', 'role'], ['literal', roles]];
  const before = map.getLayer('rec-pulse') ? 'rec-pulse' : undefined;
  const add = (l) => map.addLayer({ source: 'battle', ...l }, before);
  add({ id: 'battle-canvas', type: 'fill', filter: role('canvas'), paint: { 'fill-color': '#e9dcbd', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 10, 0, 11.5, 0.93] } });
  add({ id: 'battle-canvas-edge', type: 'line', filter: role('canvas'), paint: { 'line-color': '#8a6a26', 'line-width': 3, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 10, 0, 11.5, 0.9] } });
  add({ id: 'battle-grid', type: 'line', filter: role('grid'), minzoom: 12, paint: { 'line-color': '#7a6040', 'line-opacity': 0.18, 'line-width': 0.8 } });
  add({ id: 'battle-marsh', type: 'fill', filter: role('marsh'), paint: { 'fill-color': '#7fb0c4', 'fill-opacity': 0.75, 'fill-outline-color': '#3d7fb0' } });
  add({ id: 'battle-reeds', type: 'fill', filter: role('reeds'), paint: { 'fill-color': '#9fb36b', 'fill-opacity': 0.55, 'fill-outline-color': '#6d8a3a' } });
  add({ id: 'battle-hill', type: 'fill', filter: role('hill'), paint: { 'fill-color': '#b39466', 'fill-opacity': 0.5 } });
  add({ id: 'battle-hill-edge', type: 'line', filter: role('hill'), paint: { 'line-color': '#7a5c32', 'line-width': 1.5, 'line-dasharray': [2, 1.5] } });
  add({ id: 'battle-water', type: 'line', filter: role('water'), layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#3a7db0', 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 11, 2, 14, 7, 16, 22] } });
  add({ id: 'battle-donga-casing', type: 'line', filter: role('donga'), layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#4a2f16', 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 11, 2, 14, 7, 16, 20] } });
  add({ id: 'battle-donga', type: 'line', filter: role('donga'), layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#9c7646', 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 11, 0.8, 14, 3, 16, 9], 'line-dasharray': [1.5, 1] } });
  add({ id: 'battle-ridge', type: 'line', filter: role('ridge'), paint: { 'line-color': '#6e5434', 'line-width': 2.5, 'line-dasharray': [3, 2] } });
  add({ id: 'battle-force', type: 'fill', filter: role('force'), paint: { 'fill-color': sideColour, 'fill-opacity': 0.42 } });
  add({ id: 'battle-force-edge', type: 'line', filter: role('force'), paint: { 'line-color': sideColour, 'line-width': 2, 'line-dasharray': [1, 1] } });
  add({ id: 'battle-laager', type: 'fill', filter: role('laager'), paint: { 'fill-color': sideColour, 'fill-opacity': 0.35 } });
  add({ id: 'battle-laager-edge', type: 'line', filter: role('laager'), paint: { 'line-color': '#1f3e6e', 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 1.5, 16, 4] } });
  add({ id: 'battle-wagons', type: 'circle', filter: role('wagon'), minzoom: 14.5, paint: { 'circle-color': '#5b3d1e', 'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 14.5, 1.5, 16, 4], 'circle-stroke-color': '#e9dcbd', 'circle-stroke-width': 0.8 } });
  add({ id: 'battle-fire', type: 'line', filter: role('fire'), layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ff6a1f', 'line-width': 2.5, 'line-dasharray': [0.6, 1.6] } });
  add({ id: 'battle-move-casing', type: 'line', filter: role('move'), layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#1a1209', 'line-opacity': 0.55, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 4, 16, 11] } });
  add({ id: 'battle-move', type: 'line', filter: role('move'), layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': sideColour, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 2.5, 16, 7], 'line-dasharray': [3, 1.2] } });
  add({ id: 'battle-arrows', type: 'symbol', filter: role('arrow', 'fire-head'),
    layout: { 'icon-image': 'battle-arrow', 'icon-rotate': ['get', 'bearing'], 'icon-rotation-alignment': 'map', 'icon-pitch-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true,
      'icon-size': ['interpolate', ['linear'], ['zoom'], 12, 0.6, 16, 1.4] },
    paint: { 'icon-color': ['case', ['==', ['get', 'role'], 'fire-head'], '#ff6a1f', sideColour], 'icon-halo-color': '#1a1209', 'icon-halo-width': 1.2 } });
  add({ id: 'battle-guns', type: 'symbol', filter: role('gun'), minzoom: 13.5,
    layout: { 'icon-image': 'battle-gun', 'icon-allow-overlap': true, 'icon-size': ['interpolate', ['linear'], ['zoom'], 13.5, 0.5, 16, 1] },
    paint: { 'icon-color': '#ffcf4d', 'icon-halo-color': '#1a1209', 'icon-halo-width': 1.5 } });
  add({ id: 'battle-fords', type: 'symbol', filter: role('ford'),
    layout: { 'icon-image': 'battle-ford', 'icon-allow-overlap': true, 'icon-size': 0.8, 'text-field': ['get', getLangField()], 'text-font': ['Open Sans Italic'], 'text-size': 12, 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-optional': true },
    paint: { 'icon-color': '#1f5f8f', 'text-color': '#1f4f78', 'text-halo-color': '#f2e8cf', 'text-halo-width': 1.4 } });
  add({ id: 'battle-labels', type: 'symbol', filter: ['all', role('label', 'area-label'), ['!=', ['get', 'name'], '']],
    layout: { 'text-field': ['get', getLangField()], 'text-font': ['case', ['in', ['get', 'labelFor'], ['literal', ['force', 'laager']]], ['literal', ['Open Sans Semibold']], ['literal', ['Open Sans Italic']]],
      'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 16, 16], 'text-max-width': 10, 'text-padding': 2 },
    paint: { 'text-color': ['case', ['in', ['get', 'labelFor'], ['literal', ['force', 'laager']]], ['match', ['get', 'side'], 'a', '#173a6b', 'b', '#7a2214', '#3d2f1e'], '#4a3a22'],
      'text-halo-color': '#f2e8cf', 'text-halo-width': 1.8 } });
  add({ id: 'battle-line-labels', type: 'symbol', filter: ['all', role('water', 'donga', 'ridge', 'move', 'fire'), ['!=', ['get', 'name'], '']],
    layout: { 'symbol-placement': 'line-center', 'text-field': ['get', getLangField()], 'text-font': ['Open Sans Semibold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 16, 15], 'text-offset': [0, -0.9], 'text-keep-upright': true },
    paint: { 'text-color': ['match', ['get', 'role'], 'water', '#1f4f78', 'donga', '#5a3a1a', 'ridge', '#5a4428', 'fire', '#a53e0a', ['match', ['get', 'side'], 'a', '#173a6b', 'b', '#7a2214', '#3d2f1e']],
      'text-halo-color': '#f2e8cf', 'text-halo-width': 1.8 } });
}

function getLangField() { return getLang() === 'af' ? 'name_af' : 'name'; }

/** Language switch: relabel the overlay. */
export function relabel() {
  for (const id of ['battle-fords', 'battle-labels', 'battle-line-labels']) if (map?.getLayer(id)) map.setLayoutProperty(id, 'text-field', ['get', getLangField()]);
  if (rec && phase) setPhase(phase);
}

/** Phase 0: the whole battle at once, faint. Phase n: earlier phases faint, phase n strong, later ones hidden. */
function applyPhase() {
  if (!map.getSource('battle')) return;
  const P = phase;
  const visible = P ? ['<=', ['get', 'phase'], P] : true;
  const op = (strong, faint, overview) => P
    ? ['case', ['==', ['get', 'phase'], 0], strong, ['==', ['get', 'phase'], P], strong, faint]
    : ['case', ['==', ['get', 'phase'], 0], strong, overview];
  const filt = (id, base) => map.getLayer(id) && map.setFilter(id, P ? ['all', base, visible] : base);
  const roleF = (...roles) => ['in', ['get', 'role'], ['literal', roles]];
  filt('battle-force', roleF('force')); filt('battle-force-edge', roleF('force'));
  filt('battle-move', roleF('move')); filt('battle-move-casing', roleF('move')); filt('battle-fire', roleF('fire'));
  filt('battle-arrows', roleF('arrow', 'fire-head'));
  filt('battle-labels', ['all', roleF('label', 'area-label'), ['!=', ['get', 'name'], '']]);
  filt('battle-line-labels', ['all', roleF('water', 'donga', 'ridge', 'move', 'fire'), ['!=', ['get', 'name'], '']]);
  map.setPaintProperty('battle-move', 'line-opacity', op(1, 0.3, 0.75));
  map.setPaintProperty('battle-move-casing', 'line-opacity', op(0.55, 0.15, 0.4));
  map.setPaintProperty('battle-arrows', 'icon-opacity', op(1, 0.3, 0.75));
  map.setPaintProperty('battle-force', 'fill-opacity', op(0.48, 0.16, 0.3));
  map.setPaintProperty('battle-labels', 'text-opacity', op(1, 0.45, 0.85));
  map.setPaintProperty('battle-line-labels', 'text-opacity', op(1, 0.4, 0.8));
}

function animateDashes() {
  cancelAnimationFrame(dashRaf);
  if (reduceMotion.matches || !map.getLayer('battle-move')) return;
  const t0 = performance.now();
  const step = (now) => {
    if (!map.getLayer('battle-move')) return;
    const i = Math.floor((now - t0) / 70) % DASHES.length;
    map.setPaintProperty('battle-move', 'line-dasharray', DASHES[i]);
    if (now - t0 < 7000) dashRaf = requestAnimationFrame(step);
    else map.setPaintProperty('battle-move', 'line-dasharray', [3, 1.2]); // hold still afterwards (D19)
  };
  dashRaf = requestAnimationFrame(step);
}
