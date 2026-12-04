// Storylines on the map (plan D29): numbered steps where they happened, joined by arrows in order.
// The viewer moves through a story with the Back and Forward buttons on the map, or by choosing steps in the
// panel; nothing plays by itself (D19).
import { t, getLang } from './i18n.js';
let map, hud, cur = null, curN = 0, onGo = null;

/** @param {(n:number)=>void} go called when the viewer asks for step n (0 = the story's start) */
export function initStory(m, stageEl, go) {
  map = m; onGo = go;
  hud = document.createElement('div');
  hud.className = 'hud-story'; hud.hidden = true;
  hud.innerHTML = `<button type="button" class="hs-btn" data-s="prev"><span aria-hidden="true">◀</span> <span class="hs-lab" data-l="prev"></span></button>
    <div class="hs-mid"><div class="hs-kicker"></div><div class="hs-title"></div></div>
    <button type="button" class="hs-btn hs-next" data-s="next"><span class="hs-lab" data-l="next"></span> <span aria-hidden="true">▶</span></button>
    <button type="button" class="hs-close" data-s="close" aria-label="">×</button>`;
  hud.addEventListener('click', (e) => {
    const b = e.target.closest('[data-s]')?.dataset.s; if (!b || !cur) return;
    if (b === 'prev' && curN > 1) onGo?.(curN - 1);
    if (b === 'next' && curN < cur.steps.length) onGo?.(curN + 1);
    if (b === 'close') onGo?.(-1);
  });
  stageEl.append(hud);
  map.addSource('story-path', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addSource('story-steps', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'story-path', type: 'line', source: 'story-path', layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#e0352b', 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 2, 10, 3.5], 'line-opacity': 0.85, 'line-dasharray': [1.5, 1.2] } });
  map.addLayer({ id: 'story-arrows', type: 'symbol', source: 'story-path',
    layout: { 'symbol-placement': 'line', 'symbol-spacing': 70, 'text-field': '›', 'text-font': ['Open Sans Semibold'], 'text-size': 22, 'text-rotation-alignment': 'map', 'text-keep-upright': false, 'text-allow-overlap': true },
    paint: { 'text-color': '#ffd9c9', 'text-halo-color': '#7a130d', 'text-halo-width': 1 } });
  map.addLayer({ id: 'story-steps', type: 'circle', source: 'story-steps',
    paint: { 'circle-radius': ['case', ['get', 'active'], 14, 11], 'circle-color': ['case', ['get', 'active'], '#e0352b', '#7a130d'],
      'circle-stroke-color': '#ffe7b0', 'circle-stroke-width': 2 } });
  map.addLayer({ id: 'story-step-n', type: 'symbol', source: 'story-steps',
    layout: { 'text-field': ['get', 'label'], 'text-font': ['Open Sans Semibold'], 'text-size': 12, 'text-allow-overlap': true },
    paint: { 'text-color': '#fff7e6' } });
}

/** Show a story's located steps; `active` is the step number the viewer chose. Steps at the same place share one marker. */
export function showStory(st, active = null) {
  if (!map?.getSource('story-steps')) return;
  cur = st; curN = active ?? 0; renderHud();
  const located = st.steps.filter(s => s.loc);
  const byPlace = new Map();
  for (const s of located) {
    const k = s.loc.map(v => v.toFixed(3)).join(',');
    if (!byPlace.has(k)) byPlace.set(k, { at: s.loc, ns: [] });
    byPlace.get(k).ns.push(s.n);
  }
  const pts = [...byPlace.values()].map(p => ({ type: 'Feature', properties: { label: p.ns.join('·'), active: p.ns.includes(active) }, geometry: { type: 'Point', coordinates: p.at } }));
  const path = [];
  for (let i = 1; i < located.length; i++) {
    const a = located[i - 1].loc, b = located[i].loc;
    if (a[0] === b[0] && a[1] === b[1]) continue;
    path.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [a, b] } });
  }
  map.getSource('story-steps').setData({ type: 'FeatureCollection', features: pts });
  map.getSource('story-path').setData({ type: 'FeatureCollection', features: path });
}

export function hideStory() {
  cur = null; curN = 0; if (hud) hud.hidden = true; document.body.classList.remove('story-mode');
  if (!map?.getSource('story-steps')) return;
  map.getSource('story-steps').setData({ type: 'FeatureCollection', features: [] });
  map.getSource('story-path').setData({ type: 'FeatureCollection', features: [] });
}

export function activeStory() { return cur ? { id: cur.id, n: curN } : null; }

function renderHud() {
  if (!hud || !cur) return;
  const af = getLang() === 'af', L = (o, k) => (af && o[`${k}_af`]) ? o[`${k}_af`] : o[k];
  const n = curN, total = cur.steps.length, sp = cur.steps.find(s => s.n === n);
  hud.hidden = false; document.body.classList.add('story-mode');
  hud.querySelector('.hs-kicker').textContent = n ? `${t('story.kicker')} · ${t('story.step_of', { n, m: total })}` : `${t('story.kicker')} · ${t('story.n_steps', { n: total })}`;
  hud.querySelector('.hs-title').textContent = sp ? L(sp, 'title') : L(cur, 'title');
  hud.querySelector('[data-l="prev"]').textContent = t('story.back');
  hud.querySelector('[data-l="next"]').textContent = n ? t('story.forward') : t('story.begin');
  hud.querySelector('[data-s="prev"]').disabled = n <= 1;
  hud.querySelector('[data-s="next"]').disabled = n >= total;
  hud.querySelector('[data-s="close"]').setAttribute('aria-label', t('story.leave'));
}
export function relabelStory() { if (cur) renderHud(); }
