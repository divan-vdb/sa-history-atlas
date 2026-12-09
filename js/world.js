// The world around and on the board:
//   the sea with depth, currents and ocean names (D30)    ships on their voyages (D30)
//   mountain ranges and peaks (D33)                       town outlines through time (D32)
//   temporary flood water with a depth gauge (D31)
// Nothing moves on its own (D19): everything here follows the date the viewer has chosen.
import { t, getLang } from './i18n.js';
import { dateStartT } from './time.js';

let map, ctx = {}, lastState = null, voyages = [], floods = [], urbanLoaded = false, urbanLoading = false, lastKey = '';
const SEA = { 200: '#3d8ea3', 1000: '#317b94', 2000: '#296a84', 3000: '#235b74', 4000: '#1d4d65', 5000: '#173f55' };

/** Add every world layer. Call once the map has loaded. */
export function initWorld(m, geo, context = {}) {
  map = m; ctx = context;
  addSea(geo.sea);
  addMountains(geo.mountains);
  addShipsAndWater(geo.water);
  const recs = context.records ?? [];
  voyages = recs.filter(r => r.voyage).map(r => ({ rec: r, track: r.voyage.track.map(p => ({ ...p, t: dateStartT(p.date) })) }));
  floods = recs.filter(r => r.water).map(r => ({ rec: r, from: dateStartT(r.water.from), to: dateStartT(r.water.to) }));
  map.on('click', 'ships', (e) => { const id = e.features?.[0]?.properties?.rec; if (id) ctx.onSelect?.([id]); });
  map.on('zoomend', () => { if (lastState) updateUrban(lastState); });
  relabelWorld();
  map.on('mouseenter', 'ships', () => { map.getCanvas().style.cursor = 'pointer'; });
  map.on('mouseleave', 'ships', () => { map.getCanvas().style.cursor = ''; });
  return ['ships'];
}

// ---------------------------------------------------------------- the sea
function addSea(sea) {
  if (!sea) return;
  map.setPaintProperty('sea', 'background-color', '#4c9cb0');
  map.addSource('sea', { type: 'geojson', data: sea });
  for (const d of [200, 1000, 2000, 3000, 4000, 5000]) {
    map.addLayer({ id: `sea-${d}`, type: 'fill', source: 'sea', filter: ['all', ['==', ['get', 'kind'], 'depth'], ['==', ['get', 'd'], d]],
      paint: { 'fill-color': SEA[d], 'fill-antialias': false } }, 'land');
  }
  // surf along the coast: a soft light band under the land fill, so it shows only on the sea side
  map.addLayer({ id: 'coast-surf', type: 'line', source: 'land',
    paint: { 'line-color': 'rgba(232,248,250,0.55)', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 5, 8, 12, 11, 22], 'line-blur': ['interpolate', ['linear'], ['zoom'], 4, 4, 8, 9, 11, 16] } }, 'land');
  map.addLayer({ id: 'coast-surf-inner', type: 'line', source: 'land',
    paint: { 'line-color': 'rgba(245,252,252,0.75)', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.2, 8, 2.5, 11, 4], 'line-blur': 1 } }, 'land');
  map.addLayer({ id: 'currents', type: 'line', source: 'sea', filter: ['==', ['get', 'kind'], 'current'], maxzoom: 7.5,
    layout: { 'line-cap': 'round' },
    paint: { 'line-color': ['case', ['get', 'warm'], 'rgba(255,170,110,0.75)', 'rgba(170,225,255,0.8)'], 'line-width': 2.2, 'line-dasharray': [3, 2.5] } });
  map.addLayer({ id: 'current-arrows', type: 'symbol', source: 'sea', filter: ['==', ['get', 'kind'], 'current'], maxzoom: 7.5,
    layout: { 'symbol-placement': 'line', 'symbol-spacing': 110, 'text-field': '›', 'text-font': ['Open Sans Semibold'], 'text-size': 22, 'text-keep-upright': false, 'text-rotation-alignment': 'map', 'text-allow-overlap': true },
    paint: { 'text-color': ['case', ['get', 'warm'], 'rgba(255,190,140,0.95)', 'rgba(200,236,255,0.95)'] } });
  map.addLayer({ id: 'current-labels', type: 'symbol', source: 'sea', filter: ['==', ['get', 'kind'], 'current'], minzoom: 4, maxzoom: 7.5,
    layout: { 'symbol-placement': 'line-center', 'text-field': ['get', 'name_en'], 'text-font': ['Open Sans Italic'], 'text-size': 12, 'text-offset': [0, -1], 'text-letter-spacing': 0.08 },
    paint: { 'text-color': 'rgba(235,248,252,0.92)', 'text-halo-color': 'rgba(20,60,80,0.55)', 'text-halo-width': 1.2 } });
  map.addLayer({ id: 'ocean-labels', type: 'symbol', source: 'sea', filter: ['==', ['get', 'kind'], 'ocean'], maxzoom: 7,
    layout: { 'text-field': ['get', 'name_en'], 'text-font': ['Open Sans Italic'], 'text-size': ['interpolate', ['linear'], ['zoom'], 3, 13, 6, 19], 'text-letter-spacing': 0.45, 'text-max-width': 30, 'text-allow-overlap': true },
    paint: { 'text-color': 'rgba(225,244,250,0.85)', 'text-halo-color': 'rgba(18,55,75,0.4)', 'text-halo-width': 1 } });
}

// ---------------------------------------------------------------- mountains
function addMountains(mtn) {
  if (!mtn) return;
  map.addSource('mountains', { type: 'geojson', data: mtn });
  const c = document.createElement('canvas'); c.width = 28; c.height = 24;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(40,25,5,0.25)'; g.beginPath(); g.ellipse(14, 21, 11, 2.5, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#7a5a34'; g.beginPath(); g.moveTo(3, 20); g.lineTo(14, 3); g.lineTo(25, 20); g.closePath(); g.fill();
  g.fillStyle = '#f4efe2'; g.beginPath(); g.moveTo(10, 9.5); g.lineTo(14, 3); g.lineTo(18, 9.5); g.lineTo(15.5, 8.5); g.lineTo(14, 10); g.lineTo(12.3, 8.6); g.closePath(); g.fill();
  g.strokeStyle = '#3e2a12'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(3, 20); g.lineTo(14, 3); g.lineTo(25, 20); g.stroke();
  map.addImage('peak', { width: 28, height: 24, data: new Uint8Array(g.getImageData(0, 0, 28, 24).data.buffer) }, { pixelRatio: 2 });
  const before = map.getLayer('river-labels') ? 'river-labels' : undefined;
  map.addLayer({ id: 'range-labels', type: 'symbol', source: 'mountains', filter: ['==', ['get', 'kind'], 'range'], minzoom: 4.6, maxzoom: 11,
    layout: { 'symbol-placement': 'line', 'symbol-spacing': 420, 'text-field': ['upcase', ['get', 'name_en']], 'text-font': ['Open Sans Italic'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 4.6, 10.5, 7, 13.5, 10, 16], 'text-letter-spacing': 0.32, 'text-max-angle': 28, 'text-keep-upright': true },
    paint: { 'text-color': '#5a3a16', 'text-halo-color': 'rgba(255,241,206,0.8)', 'text-halo-width': 1.4,
      'text-opacity': ['interpolate', ['linear'], ['zoom'], 4.6, 0, 5.1, 0.95] } }, before);
  map.addLayer({ id: 'peaks', type: 'symbol', source: 'mountains', filter: ['==', ['get', 'kind'], 'peak'], minzoom: 6.3,
    layout: { 'icon-image': 'peak', 'icon-size': 1.04, 'icon-anchor': 'bottom', 'text-field': ['case', ['has', 'h'], ['concat', ['get', 'name_en'], '\n', ['to-string', ['get', 'h']], ' m'], ['get', 'name_en']],
      'text-font': ['Open Sans Semibold'], 'text-size': 11, 'text-anchor': 'top', 'text-offset': [0, 0.2], 'text-optional': true,
      'symbol-sort-key': ['-', 0, ['coalesce', ['get', 'h'], 0]] },
    paint: { 'text-color': '#4a2f12', 'text-halo-color': 'rgba(255,244,214,0.9)', 'text-halo-width': 1.3 } }, before);
}

// ---------------------------------------------------------------- ships and water
function shipIcon() {
  // a 17th-century Dutch jacht: dark hull with a gilded stern, three masts, square sails, the Prinsenvlag
  const W = 64, H = 56, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(10,30,45,0.35)'; g.beginPath(); g.ellipse(32, 50, 26, 4, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(4, 49); g.quadraticCurveTo(14, 45, 24, 48); g.stroke();
  g.fillStyle = '#4a2c14'; g.beginPath(); g.moveTo(6, 38); g.lineTo(58, 36); g.lineTo(54, 47); g.quadraticCurveTo(30, 51, 12, 46); g.closePath(); g.fill();
  g.fillStyle = '#c99a3a'; g.fillRect(48, 33, 9, 5); g.fillStyle = '#2b190b'; g.fillRect(8, 41, 46, 1.4);
  g.strokeStyle = '#2b190b'; g.lineWidth = 1.6;
  for (const x of [18, 32, 46]) { g.beginPath(); g.moveTo(x, 38); g.lineTo(x, x === 32 ? 6 : 10); g.stroke(); }
  g.beginPath(); g.moveTo(6, 38); g.lineTo(0, 30); g.stroke(); // bowsprit
  const sail = (x, y, w, h) => { const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#fbf6e8'); gr.addColorStop(1, '#d9ccad');
    g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y + 3, x + w, y); g.lineTo(x + w - 1, y + h); g.quadraticCurveTo(x + w / 2, y + h + 3, x + 1, y + h); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(80,60,30,0.6)'; g.lineWidth = 0.8; g.stroke(); };
  sail(11, 13, 14, 10); sail(11, 25, 14, 10); sail(24, 9, 16, 12); sail(24, 23, 16, 11); sail(39, 14, 14, 10); sail(39, 26, 14, 9);
  // Prinsenvlag (orange, white, blue) on the main mast
  g.fillStyle = '#e8792b'; g.fillRect(32, 4, 9, 2); g.fillStyle = '#ffffff'; g.fillRect(32, 6, 9, 2); g.fillStyle = '#2a4ea0'; g.fillRect(32, 8, 9, 2);
  return { width: W, height: H, data: new Uint8Array(g.getImageData(0, 0, W, H).data.buffer) };
}

function addShipsAndWater(water) {
  map.addImage('ship-jacht', shipIcon(), { pixelRatio: 2 });
  map.addSource('voyage-route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addSource('ships', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addSource('flood', { type: 'geojson', data: water ?? { type: 'FeatureCollection', features: [] } });
  const before = map.getLayer('rec-pulse') ? 'rec-pulse' : undefined;
  map.addLayer({ id: 'flood-water', type: 'fill', source: 'flood', filter: ['in', ['get', 'id'], ['literal', []]],
    paint: { 'fill-color': '#3f86b8', 'fill-opacity': 0.62 } }, before);
  map.addLayer({ id: 'flood-edge', type: 'line', source: 'flood', filter: ['in', ['get', 'id'], ['literal', []]],
    paint: { 'line-color': '#d7ecf7', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1, 14, 2.5], 'line-dasharray': [2, 1.5] } }, before);
  map.addLayer({ id: 'voyage-route', type: 'line', source: 'voyage-route',
    paint: { 'line-color': 'rgba(255,250,235,0.85)', 'line-width': 1.6, 'line-dasharray': ['literal', [2, 2]] } });
  map.addLayer({ id: 'ships', type: 'symbol', source: 'ships',
    layout: { 'icon-image': 'ship-jacht', 'icon-size': ['interpolate', ['linear'], ['zoom'], 4, 0.8, 9, 1.27, 13, 1.72], 'icon-allow-overlap': true, 'icon-anchor': 'bottom',
      'icon-offset': ['get', 'off'], 'text-offset': ['get', 'toff'], 'text-allow-overlap': true,
      'text-field': ['get', 'name'], 'text-font': ['Open Sans Italic'], 'text-size': 12, 'text-anchor': 'top' },
    paint: { 'text-color': '#fdf6e3', 'text-halo-color': 'rgba(15,45,65,0.85)', 'text-halo-width': 1.4 } });
}

/** Ships where they were in the viewer's month (the middle of it), floods while they lasted or when chosen. */
export function updateWorld(s, selected) {
  if (!map?.getSource('ships')) return;
  lastState = s;
  const key = `${s.t}|${selected?.id ?? ''}|${s.lang}`;
  if (key === lastKey) { updateUrban(s); return; }
  lastKey = key;
  const tm = s.t + 0.5 / 12;
  const ships = [], routes = [];
  for (const v of voyages) {
    const tr = v.track, first = tr[0].t, last = tr[tr.length - 1].t;
    v.rec.voyage.vessels.forEach((vs, i) => {
      const leave = vs.left ? dateStartT(vs.left) : last + 2 / 12;
      if (tm < first || tm > leave) return;
      let at;
      if (tm >= last) at = tr[tr.length - 1].at;
      else {
        const j = tr.findIndex(p => p.t > tm);
        const a = tr[j - 1], b = tr[j], f = (tm - a.t) / (b.t - a.t);
        at = [a.at[0] + (b.at[0] - a.at[0]) * f, a.at[1] + (b.at[1] - a.at[1]) * f];
      }
      const k = i - (v.rec.voyage.vessels.length - 1) / 2; // side by side, a ship's length apart on screen
      ships.push({ type: 'Feature', properties: { name: vs.name, rec: v.rec.id, off: [k * 34, Math.abs(k) * 6], toff: [k * 2.9, 0.2 + Math.abs(k) * 0.5] }, geometry: { type: 'Point', coordinates: at } });
    });
    if (tm >= first && tm <= last + 2 / 12) routes.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: tr.map(p => p.at) } });
  }
  map.getSource('ships').setData({ type: 'FeatureCollection', features: ships });
  map.getSource('voyage-route').setData({ type: 'FeatureCollection', features: routes });
  // floods: during their dates (the month that holds them), and whenever their card is open
  const month = (x) => Math.floor(x * 12 + 1e-6);
  const on = floods.filter(f => selected?.id === f.rec.id || (month(s.t) >= month(f.from) && month(s.t) <= month(f.to))).map(f => f.rec.water.geom);
  const filt = ['in', ['get', 'id'], ['literal', on]];
  map.setFilter('flood-water', filt); map.setFilter('flood-edge', filt);
  renderGauge(selected?.water ? selected : null);
  updateUrban(s);
}

// ---------------------------------------------------------------- the depth gauge (D31)
function renderGauge(rec) {
  let el = document.getElementById('flood-gauge');
  if (!rec) { if (el) el.hidden = true; return; }
  if (!el) {
    el = document.createElement('aside'); el.id = 'flood-gauge'; el.className = 'flood-gauge';
    (document.querySelector('.stage') ?? document.body).appendChild(el);
  }
  const w = rec.water, af = getLang() === 'af';
  const top = Math.max(12, Math.ceil((w.peak_m ?? 6) + 2));
  const H = 230, y = (m) => 12 + (H - 24) * (1 - m / top);   // metres → px
  const ticks = [];
  for (let m = 0; m <= top; m++) ticks.push(`<line x1="40" x2="${m % 5 === 0 ? 54 : 48}" y1="${y(m)}" y2="${y(m)}"/>${m % 2 === 0 ? `<text x="36" y="${y(m) + 4}" text-anchor="end">${m} m</text>` : ''}`);
  const marks = (w.marks ?? []).map(k => `<line class="mark" x1="56" x2="150" y1="${y(k.m)}" y2="${y(k.m)}"/><text class="mark-t" x="152" y="${y(k.m) + 4}">${af ? k.label_af : k.label}</text>`).join('');
  const peak = w.peak_m != null ? `<rect class="water" x="56" y="${y(w.peak_m)}" width="94" height="${y(0) - y(w.peak_m)}"/><line class="peak" x1="56" x2="150" y1="${y(w.peak_m)}" y2="${y(w.peak_m)}"/><text class="peak-t" x="152" y="${y(w.peak_m) + 4}">${t('water.peak')} ≈ ${w.peak_m} m</text>` : '';
  // a person of 1.7 m, to scale with the ruler
  const p0 = y(0), ph = y(0) - y(1.7), cx = 96;
  const person = `<g class="person"><circle cx="${cx}" cy="${p0 - ph + ph * 0.07}" r="${ph * 0.07}"/><rect x="${cx - ph * 0.08}" y="${p0 - ph * 0.86}" width="${ph * 0.16}" height="${ph * 0.42}" rx="2"/>
    <rect x="${cx - ph * 0.07}" y="${p0 - ph * 0.45}" width="${ph * 0.055}" height="${ph * 0.45}"/><rect x="${cx + ph * 0.015}" y="${p0 - ph * 0.45}" width="${ph * 0.055}" height="${ph * 0.45}"/>
    <text x="${cx + 12}" y="${p0 - ph / 2}">${af ? "1,7 m" : "1.7 m"}</text></g>`;
  const steps = (w.timeline ?? []).map(s => `<li><b>${s.time}</b> ${af ? s.text_af : s.text}</li>`).join('');
  el.innerHTML = `<header><span class="hud-k">${t('water.gauge_title')}</span><b>${af ? (rec.i18n?.af?.title ?? rec.title) : rec.title}</b></header>
    <svg viewBox="0 0 300 ${H}" class="gauge-svg" role="img" aria-label="${t('water.gauge_title')}">
      <line class="ground" x1="40" x2="300" y1="${y(0)}" y2="${y(0)}"/>${peak}${person}<g class="ruler"><line x1="40" x2="40" y1="${y(0)}" y2="${y(top)}"/>${ticks.join('')}</g>${marks}
    </svg>
    <p class="gauge-peak">${af ? w.peak_label_af : w.peak_label}</p>
    ${steps ? `<ol class="gauge-steps">${steps}</ol>` : ''}
    <p class="gauge-note">${af ? w.note_af : w.note}</p>`;
  el.hidden = false;
}

// ---------------------------------------------------------------- town outlines (D32)
function epochFor(year) { return year < 1975 ? null : Math.min(2020, Math.floor(year / 5) * 5); }
async function updateUrban(s) {
  const ep = epochFor(Math.floor(s.t));
  if (!urbanLoaded) {
    if (ep == null || urbanLoading || map.getZoom() < 4.8) return;
    urbanLoading = true;
    try {
      const data = await (await fetch(ctx.baseUrl + 'geo/urban.geojson')).json();
      map.addSource('urban', { type: 'geojson', data });
      const before = map.getLayer('lakes') ? 'lakes' : undefined;
      map.addLayer({ id: 'urban-fill', type: 'fill', source: 'urban', minzoom: 4.8,
        paint: { 'fill-color': '#8a6a4a', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 4.8, 0, 5.6, 0.32, 9, 0.38, 12, 0.22] } }, before);
      map.addLayer({ id: 'urban-line', type: 'line', source: 'urban', minzoom: 5.2,
        paint: { 'line-color': '#5a3e24', 'line-width': ['interpolate', ['linear'], ['zoom'], 5.2, 0.5, 9, 1.4, 12, 2], 'line-opacity': 0.75 } }, before);
      urbanLoaded = true;
    } catch (e) { console.warn('urban outlines:', e); }
    urbanLoading = false;
  }
  if (!urbanLoaded) return;
  const f = ['==', ['get', 'ep'], ep ?? -1];
  map.setFilter('urban-fill', f); map.setFilter('urban-line', f);
}
export function urbanEpoch(year) { return epochFor(year); }

/** Names in the chosen language (ranges, peaks, oceans, currents). */
export function relabelWorld() {
  if (!map) return;
  const f = getLang() === 'af' ? 'name_af' : 'name_en';
  if (map.getLayer('range-labels')) map.setLayoutProperty('range-labels', 'text-field', ['upcase', ['get', f]]);
  if (map.getLayer('peaks')) map.setLayoutProperty('peaks', 'text-field', ['case', ['has', 'h'], ['concat', ['get', f], '\n', ['to-string', ['get', 'h']], ' m'], ['get', f]]);
  if (map.getLayer('ocean-labels')) map.setLayoutProperty('ocean-labels', 'text-field', ['get', f]);
  if (map.getLayer('current-labels')) map.setLayoutProperty('current-labels', 'text-field', ['get', f]);
  lastKey = '';
}
