// Strategic layout of a battle on the map: a war-table sheet over the battlefield with the river,
// gullies and hills, each side's positions, and the movements of each phase of the day.
// Geometry: geo/battles/<id>.geojson (scripts/build-battles.py). Everything here starts only when
// the viewer opens a battle or presses a button (D19).
import { t, trx, getLang } from './i18n.js';
import { battleSideColours } from './sides.js';

let map, ctxCb, rec = null, phase = 0, geo = null, dashRaf = 0, hud;
// simulation (owner, 4 Dec 2026): plays the phases in order only after the viewer presses Play (D19)
let playing = false, playTimer = 0, fadeRaf = 0, marchRaf = 0, fadeK = 1;
const PHASE_MS = 7600, FADE_MS = 1100, MARCH_MS = 5200;
const LAYERS = ['battle-canvas', 'battle-canvas-edge', 'battle-grid', 'battle-marsh', 'battle-reeds', 'battle-hill', 'battle-hill-edge', 'battle-water',
  'battle-donga-casing', 'battle-donga', 'battle-ridge', 'battle-force', 'battle-force-edge', 'battle-laager', 'battle-laager-edge', 'battle-wagons', 'battle-thorn', 'battle-dissel', 'battle-cattle', 'battle-wagon-body', 'battle-wagon-hood',
  'battle-fire', 'battle-move-casing', 'battle-move', 'battle-arrows', 'battle-troops', 'battle-guns', 'battle-fords', 'battle-labels', 'battle-line-labels', 'battle-march', 'battle-flash'];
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
  // a soldier figure: head, body, legs in stride and a slung rifle (drawn, not a likeness of anyone)
  map.addImage('battle-soldier', sdfIcon(48, 48, (g) => {
    g.beginPath(); g.arc(24, 9, 5.5, 0, Math.PI * 2); g.fill();                       // head
    g.fillRect(19, 6, 10, 3);                                                         // hat brim
    g.beginPath(); g.moveTo(18, 16); g.lineTo(30, 16); g.lineTo(31, 31); g.lineTo(17, 31); g.closePath(); g.fill(); // body
    g.lineWidth = 4.5; g.lineCap = 'round'; g.strokeStyle = '#000';
    g.beginPath(); g.moveTo(21, 30); g.lineTo(16, 44); g.moveTo(27, 30); g.lineTo(32, 44); g.stroke(); // legs
    g.beginPath(); g.moveTo(30, 19); g.lineTo(36, 27); g.stroke();                    // arm
    g.lineWidth = 2.6; g.beginPath(); g.moveTo(33, 33); g.lineTo(42, 6); g.stroke();  // rifle
  }), { sdf: true, pixelRatio: 2 });
  map.addImage('battle-ford', sdfIcon(32, 32, (g) => { g.lineWidth = 4; for (const y of [10, 16, 22]) { g.beginPath(); g.moveTo(4, y); g.bezierCurveTo(10, y - 5, 16, y + 5, 28, y); g.strokeStyle = '#000'; g.stroke(); } }), { sdf: true, pixelRatio: 2 });
  hud = document.createElement('div');
  hud.className = 'hud-battle'; hud.hidden = true;
  // Previous and Next spelled out, in gold (owner, 9 Dec 2026)
  hud.innerHTML = `<button type="button" class="hb-step" data-b="prev" aria-label=""><span aria-hidden="true">‹</span> <span class="hb-step-l" data-l="prev"></span></button>
    <button type="button" class="hb-play" data-b="play" aria-pressed="false"><span class="hb-play-i" aria-hidden="true">▶</span><span class="hb-play-l"></span></button>
    <div style="min-width:0"><div class="hb-title"></div><div class="hb-phase"></div><div class="hb-time"></div><div class="hb-bar"><i></i></div></div>
    <button type="button" class="hb-step" data-b="next" aria-label=""><span class="hb-step-l" data-l="next"></span> <span aria-hidden="true">›</span></button>
    <button type="button" class="btn" data-b="leave"></button>`;
  hud.addEventListener('click', (e) => {
    const b = e.target.closest('[data-b]')?.dataset.b;
    if (!b || !rec) return;
    if (b === 'prev') { stop(); setPhase(Math.max(1, phase - 1)); }
    if (b === 'next') { stop(); setPhase(Math.min(rec.battle.phases.length, phase + 1)); }
    if (b === 'play') { playing ? stop() : play(rec); }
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
  addArrowheads(geo); addTroops(geo);
  map.addSource('battle', { type: 'geojson', data: geo });
  map.addSource('battle-march', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  addLayers(r);
  applyPhase();
}

export function hideBattle() {
  stop(); cancelAnimationFrame(dashRaf); cancelAnimationFrame(marchRaf); cancelAnimationFrame(fadeRaf);
  if (map.getSource('battle-march')) { for (const id of ['battle-march', 'battle-flash']) if (map.getLayer(id)) map.removeLayer(id); map.removeSource('battle-march'); }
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
  stop(); clearMarch();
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
  fadeIn();
  march(n);
  const ph = rec.battle.phases[n - 1];
  if (ph) {
    hud.hidden = false;
    hud.querySelector('.hb-title').textContent = `${t('battle.tactical')} · ${t('battle.phase_of', { n, m: rec.battle.phases.length })}`;
    hud.querySelector('.hb-phase').textContent = trx(ph, 'title');
    hud.querySelector('.hb-time').textContent = trx(ph, 'time');
    hud.querySelector('[data-b="prev"]').setAttribute('aria-label', t('battle.prev'));
    hud.querySelector('[data-b="next"]').setAttribute('aria-label', t('battle.next'));
    hud.querySelector('[data-l="prev"]').textContent = t('battle.prev_short');
    hud.querySelector('[data-l="next"]').textContent = t('battle.next_short');
    hud.querySelector('[data-b="leave"]').textContent = t('battle.leave');
    syncPlay();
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
  // each side in its side colour: Boers blue, British #e10000, African peoples orange (owner, 9 Dec 2026)
  // two sides of the same people-group (two African kingdoms) are told apart by the second side's own colour
  const [colA, colB] = battleSideColours(r.battle.sides);
  const sideColour = ['match', ['get', 'side'], 'a', colA ?? '#6b5a40', 'b', colB ?? '#b5462f', '#6b5a40'];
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
    // campaign-scale plans (zoom 8-10) keep their rivers readable on the relief
    paint: { 'line-color': '#3a7db0', 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 8, 3.5, 11, 2.2, 14, 7, 16, 22] } });
  add({ id: 'battle-donga-casing', type: 'line', filter: role('donga'), layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#4a2f16', 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 11, 2, 14, 7, 16, 20] } });
  add({ id: 'battle-donga', type: 'line', filter: role('donga'), layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#9c7646', 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 11, 0.8, 14, 3, 16, 9], 'line-dasharray': [1.5, 1] } });
  add({ id: 'battle-ridge', type: 'line', filter: role('ridge'), paint: { 'line-color': '#6e5434', 'line-width': 2.5, 'line-dasharray': [3, 2] } });
  add({ id: 'battle-force', type: 'fill', filter: role('force'), paint: { 'fill-color': sideColour, 'fill-opacity': 0.5 } });
  add({ id: 'battle-force-edge', type: 'line', filter: role('force'), paint: { 'line-color': sideColour, 'line-width': 3, 'line-dasharray': [1, 1] } });
  add({ id: 'battle-laager', type: 'fill', filter: role('laager'), paint: { 'fill-color': sideColour, 'fill-opacity': 0.35 } });
  add({ id: 'battle-laager-edge', type: 'line', filter: role('laager'), paint: { 'line-color': '#1f3e6e', 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 1.5, 16, 4] } });
  // ox-wagons in 3D close up: chained bed and canvas tent, thorn hurdles in the gaps, draught poles, animals inside
  add({ id: 'battle-thorn', type: 'line', filter: role('thorn'), minzoom: 15, layout: { 'line-cap': 'round' }, paint: { 'line-color': '#4f5a2a', 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 15, 1.5, 18, 6], 'line-dasharray': [0.5, 0.6] } });
  add({ id: 'battle-dissel', type: 'line', filter: role('dissel'), minzoom: 15.5, paint: { 'line-color': '#3b2612', 'line-width': ['interpolate', ['exponential', 2], ['zoom'], 15.5, 0.6, 18, 2.5] } });
  add({ id: 'battle-cattle', type: 'circle', filter: role('cattle'), minzoom: 15.3, paint: { 'circle-color': ['match', ['get', 'tone'], 0, '#3a2a1a', 1, '#7a5434', '#a8865a'], 'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 15.3, 1, 18, 4], 'circle-stroke-color': '#e9dcbd', 'circle-stroke-width': 0.4 } });
  add({ id: 'battle-wagon-body', type: 'fill-extrusion', filter: role('wagon-body'), minzoom: 14.8, paint: { 'fill-extrusion-color': '#6b4423', 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': ['get', 'b'], 'fill-extrusion-opacity': 0.95 } });
  add({ id: 'battle-wagon-hood', type: 'fill-extrusion', filter: role('wagon-hood'), minzoom: 14.8, paint: { 'fill-extrusion-color': '#efe3c6', 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': ['get', 'b'], 'fill-extrusion-opacity': 0.95 } });
  add({ id: 'battle-wagons', type: 'circle', filter: role('wagon'), minzoom: 14.5, maxzoom: 15, paint: { 'circle-color': '#5b3d1e', 'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 14.5, 1.5, 16, 4], 'circle-stroke-color': '#e9dcbd', 'circle-stroke-width': 0.8 } });
  add({ id: 'battle-fire', type: 'line', filter: role('fire'), layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ff6a1f', 'line-width': 2.5, 'line-dasharray': [0.6, 1.6] } });
  add({ id: 'battle-move-casing', type: 'line', filter: role('move'), layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#1a1209', 'line-opacity': 0.55, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 4, 16, 11] } });
  add({ id: 'battle-move', type: 'line', filter: role('move'), layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': sideColour, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 3.5, 16, 9], 'line-dasharray': [3, 1.2] } });
  add({ id: 'battle-arrows', type: 'symbol', filter: role('arrow', 'fire-head'),
    layout: { 'icon-image': 'battle-arrow', 'icon-rotate': ['get', 'bearing'], 'icon-rotation-alignment': 'map', 'icon-pitch-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true,
      'icon-size': ['interpolate', ['linear'], ['zoom'], 12, 0.85, 16, 1.9] },
    paint: { 'icon-color': ['case', ['==', ['get', 'role'], 'fire-head'], '#ff7a1f', sideColour], 'icon-halo-color': '#fff7e6', 'icon-halo-width': 1.6 } });
  // soldier figures standing in each force's position, coloured by side
  add({ id: 'battle-troops', type: 'symbol', filter: role('troop'), minzoom: 12.5,
    layout: { 'icon-image': 'battle-soldier', 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'icon-pitch-alignment': 'viewport',
      'icon-size': ['interpolate', ['linear'], ['zoom'], 12.5, 0.32, 14, 0.55, 16, 0.95] },
    paint: { 'icon-color': sideColour, 'icon-halo-color': '#fff7e6', 'icon-halo-width': 1.6 } });
  add({ id: 'battle-guns', type: 'symbol', filter: role('gun'), minzoom: 13.5,
    layout: { 'icon-image': 'battle-gun', 'icon-allow-overlap': true, 'icon-size': ['interpolate', ['linear'], ['zoom'], 13.5, 0.75, 16, 1.4] },
    paint: { 'icon-color': '#ffd84d', 'icon-halo-color': '#1a1209', 'icon-halo-width': 2 } });
  // marching figures and muzzle flashes of the simulation (separate source, drawn on top)
  map.addLayer({ id: 'battle-flash', type: 'circle', source: 'battle-march', filter: ['==', ['get', 'k'], 'flash'],
    paint: { 'circle-color': '#ffcf4d', 'circle-radius': ['get', 'r'], 'circle-opacity': ['get', 'o'], 'circle-blur': 0.6 } });
  map.addLayer({ id: 'battle-march', type: 'symbol', source: 'battle-march', filter: ['==', ['get', 'k'], 'man'],
    layout: { 'icon-image': 'battle-soldier', 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'icon-pitch-alignment': 'viewport',
      'icon-size': ['interpolate', ['linear'], ['zoom'], 12, 0.45, 14, 0.7, 16, 1.15] },
    paint: { 'icon-color': sideColour, 'icon-halo-color': '#fff7e6', 'icon-halo-width': 2 } });
  add({ id: 'battle-fords', type: 'symbol', filter: role('ford'),
    layout: { 'icon-image': 'battle-ford', 'icon-allow-overlap': true, 'icon-size': 0.8, 'text-field': ['get', getLangField()], 'text-font': ['Open Sans Italic'], 'text-size': 12, 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-optional': true },
    paint: { 'icon-color': '#1f5f8f', 'text-color': '#1f4f78', 'text-halo-color': '#f2e8cf', 'text-halo-width': 1.4 } });
  add({ id: 'battle-labels', type: 'symbol', filter: ['all', role('label', 'area-label'), ['!=', ['get', 'name'], '']],
    layout: { 'text-field': ['get', getLangField()], 'text-font': ['case', ['in', ['get', 'labelFor'], ['literal', ['force', 'laager']]], ['literal', ['Open Sans Semibold']], ['literal', ['Open Sans Italic']]],
      'text-size': ['interpolate', ['linear'], ['zoom'], 12, 12.5, 16, 18], 'text-max-width': 10, 'text-padding': 2 },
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
function applyPhase(k = 1) {
  if (!map.getSource('battle')) return;
  const P = phase;
  const visible = P ? ['<=', ['get', 'phase'], P] : true;
  // the current phase fades in from nothing (k: 0 → 1) while earlier phases stay faint
  const op = (strong, faint, overview) => P
    ? ['case', ['==', ['get', 'phase'], 0], strong, ['==', ['get', 'phase'], P], strong * k, faint]
    : ['case', ['==', ['get', 'phase'], 0], strong, overview];
  const filt = (id, base) => map.getLayer(id) && map.setFilter(id, P ? ['all', base, visible] : base);
  const roleF = (...roles) => ['in', ['get', 'role'], ['literal', roles]];
  filt('battle-force', roleF('force')); filt('battle-force-edge', roleF('force'));
  filt('battle-move', roleF('move')); filt('battle-move-casing', roleF('move')); filt('battle-fire', roleF('fire'));
  filt('battle-arrows', roleF('arrow', 'fire-head'));
  filt('battle-troops', roleF('troop'));
  if (map.getLayer('battle-troops')) map.setPaintProperty('battle-troops', 'icon-opacity', op(1, 0.35, 0.8));
  filt('battle-labels', ['all', roleF('label', 'area-label'), ['!=', ['get', 'name'], '']]);
  filt('battle-line-labels', ['all', roleF('water', 'donga', 'ridge', 'move', 'fire'), ['!=', ['get', 'name'], '']]);
  map.setPaintProperty('battle-move', 'line-opacity', op(1, 0.3, 0.75));
  map.setPaintProperty('battle-move-casing', 'line-opacity', op(0.55, 0.15, 0.4));
  map.setPaintProperty('battle-arrows', 'icon-opacity', op(1, 0.3, 0.75));
  map.setPaintProperty('battle-force', 'fill-opacity', op(0.58, 0.18, 0.34));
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

// ---------------------------------------------------------------- simulation
/** Soldier figures inside each force and laager polygon: a small formation, more for bigger areas. */
function addTroops(fc) {
  const out = [];
  for (const f of fc.features) {
    if (!['force', 'laager'].includes(f.properties.role) || f.geometry.type !== 'Polygon') continue;
    const ring = f.geometry.coordinates[0];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const inside = (x, y) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
    const n = f.properties.role === 'laager' ? 6 : 5;
    const pts = [];
    for (let gy = 1; gy <= 3 && pts.length < n; gy++) for (let gx = 1; gx <= 4 && pts.length < n; gx++) {
      const x = x0 + ((gx - 0.5 + (gy % 2) * 0.4) / 4) * (x1 - x0), y = y0 + ((gy - 0.5) / 3) * (y1 - y0);
      if (inside(x, y)) pts.push([x, y]);
    }
    for (const c of pts) out.push({ type: 'Feature', geometry: { type: 'Point', coordinates: c }, properties: { role: 'troop', side: f.properties.side, phase: f.properties.phase ?? 0, name: '' } });
  }
  fc.features.push(...out);
}

function fadeIn() {
  cancelAnimationFrame(fadeRaf);
  if (reduceMotion.matches) { fadeK = 1; applyPhase(1); return; }
  const t0 = performance.now();
  const step = (now) => {
    fadeK = Math.min(1, (now - t0) / FADE_MS);
    applyPhase(0.08 + 0.92 * fadeK);
    if (fadeK < 1) fadeRaf = requestAnimationFrame(step);
  };
  fadeRaf = requestAnimationFrame(step);
}

function clearMarch() {
  cancelAnimationFrame(marchRaf);
  map?.getSource('battle-march')?.setData({ type: 'FeatureCollection', features: [] });
}

/** Figures march along this phase's movement arrows; guns and fire lines flash. Ends still (D19). */
function march(n) {
  clearMarch();
  if (!geo || !n) return;
  const lines = geo.features.filter(f => f.properties.phase === n && f.properties.role === 'move' && f.geometry.type === 'LineString');
  const fires = geo.features.filter(f => f.properties.phase === n && (f.properties.role === 'fire' || f.properties.role === 'gun'));
  const paths = lines.map(f => {
    const c = f.geometry.coordinates, k = Math.cos((c[0][1] * Math.PI) / 180), seg = [0];
    for (let i = 1; i < c.length; i++) seg.push(seg[i - 1] + Math.hypot((c[i][0] - c[i - 1][0]) * k, c[i][1] - c[i - 1][1]));
    return { c, seg, len: seg[seg.length - 1], side: f.properties.side };
  });
  const at = (p, d) => { let i = 1; while (i < p.seg.length - 1 && p.seg[i] < d) i++; const a = p.c[i - 1], b = p.c[i], u = (d - p.seg[i - 1]) / ((p.seg[i] - p.seg[i - 1]) || 1); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; };
  const firePts = fires.map(f => f.geometry.type === 'Point' ? f.geometry.coordinates : f.geometry.coordinates[f.geometry.coordinates.length - 1]);
  const frame = (prog, now) => {
    const feats = [];
    for (const p of paths) for (let i = 0; i < 5; i++) {
      const q = Math.max(0, Math.min(1, prog - i * 0.07));
      feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: at(p, q * p.len) }, properties: { k: 'man', side: p.side } });
    }
    if (prog < 1) firePts.forEach((c, i) => {
      const w = Math.max(0, Math.sin(now / 160 + i * 1.7));
      feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: c }, properties: { k: 'flash', r: 6 + 10 * w, o: 0.15 + 0.6 * w } });
    });
    map.getSource('battle-march')?.setData({ type: 'FeatureCollection', features: feats });
  };
  if (reduceMotion.matches) { frame(1, 0); return; }
  const t0 = performance.now();
  const step = (now) => {
    const prog = Math.min(1, (now - t0) / MARCH_MS);
    frame(prog, now);
    if (prog < 1) marchRaf = requestAnimationFrame(step);
  };
  marchRaf = requestAnimationFrame(step);
}

/** Play the battle from the current phase (or the first) to the last, then stop. Only on the viewer's press. */
export function play(r) {
  if (!r?.battle) return;
  const total = r.battle.phases.length;
  const start = () => {
    playing = true; syncPlay();
    if (!phase || phase >= total) setPhase(1); else setPhase(phase);
    const tick = () => {
      if (!playing || !rec) return;
      if (phase >= total) { stop(); return; }
      setPhase(phase + 1);
      playTimer = setTimeout(tick, PHASE_MS);
    };
    clearTimeout(playTimer); playTimer = setTimeout(tick, PHASE_MS);
  };
  if (rec?.id === r.id && phase) start();
  else { enter(r); setTimeout(start, 400); }
}

export function stop() {
  playing = false; clearTimeout(playTimer); syncPlay();
}

export function isPlaying() { return playing; }

function syncPlay() {
  if (!hud) return;
  const b = hud.querySelector('[data-b="play"]'); if (!b) return;
  b.setAttribute('aria-pressed', String(playing));
  b.querySelector('.hb-play-i').textContent = playing ? '❚❚' : '▶';
  b.querySelector('.hb-play-l').textContent = playing ? t('battle.pause') : t('battle.play');
  hud.classList.toggle('playing', playing);
  const bar = hud.querySelector('.hb-bar i');
  if (bar && rec?.battle) bar.style.width = `${(phase / rec.battle.phases.length) * 100}%`;
  document.body.classList.toggle('battle-sim', playing);
}
