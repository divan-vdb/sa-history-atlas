// Headlines over the ocean (owner, 15 Dec 2026: requests 44 and 45). White headings just above the map's
// "INDIAN OCEAN" label tell what is under way at the timeline's date:
//  - the British presence 1795-1957 (data/british-presence.json): each milestone until the next one (at most 15 years);
//  - the treks of 1834-1839 (data/headlines.json, series "trek"): each from its start to its end, with "Follow the
//    journey" to open its storyline, and its wagon marker moving along its route on the map as the timeline moves;
//  - every other major happening (records of prominence 4 or 5, or data/headlines.json series "major"): for a year.
// The newest heading is shown in full and bursts into view when the timeline reaches it; the others in force are
// listed under it. Each lights up its place on the map at the same time.

import { t, tr, getLang, fmtDate } from './i18n.js';
import { dateStartT, dateEndT, recordSpan } from './time.js';
import { escapeHtml as esc } from './map.js';

const LABEL = [30.2, -35.2];     // the map's "INDIAN OCEAN" heading (geo/sea.geojson)
const STAY = 15;                 // years a British milestone stays when no newer one follows
const MAJOR_STAY = 1;            // years a major happening stays
const MAX_ROWS = 6;              // headings shown at once (the newest in full, the rest as rows)
const MAJOR_KINDS = new Set(['event', 'battle', 'war', 'disaster', 'law', 'ceremony', 'economy']);
const COLORS = { british: '#e10000', trek: '#9364cb', major: '#ba9b47' };
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

let map = null, el = null, items = [], h = null;
const stories = new Map(), recs = new Map();
let shown = [], lastT = null, lastTop = null;

/**
 * @param m        the MapLibre map
 * @param data     { british, headlines, records, stories }
 * @param helpers  { openRecord(id), openStory(id) }
 */
export function initOcean(m, data, helpers) {
  if (!m) return;
  map = m; h = helpers;
  for (const r of data.records ?? []) recs.set(r.id, r);
  for (const st of data.stories ?? []) stories.set(st.id, st);
  const british = (data.british ?? []).map(x => ({ ...x, series: 'british', t: dateStartT(x.date) })).sort((a, b) => a.t - b.t);
  british.forEach((x, i) => { const next = british[i + 1]; x.end = Math.min(next ? next.t : Infinity, x.t + STAY); });
  const heads = (data.headlines ?? []).map(x => ({ ...x, t: dateStartT(x.date), end: x.until ? dateEndT(x.until) : dateStartT(x.date) + MAJOR_STAY }));
  // every other major happening, from the records themselves: its title is its heading
  const taken = new Set([...british, ...heads].map(x => x.record).filter(Boolean));
  const majors = (data.records ?? []).filter(r => (r.prominence ?? 0) >= 4 && MAJOR_KINDS.has(r.kind) && r.loc && !taken.has(r.id) && !r.placeholder)
    .map(r => { const s = recordSpan(r); return { id: `rec:${r.id}`, series: 'major', record: r.id, t: s.s, end: s.s + MAJOR_STAY, auto: true }; });
  items = [...british, ...heads, ...majors].filter(x => Number.isFinite(x.t));

  el = document.createElement('div');
  el.className = 'ocean-mark'; el.hidden = true;
  map.getContainer().append(el);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-story], [data-rec]'); if (!b) return;
    e.stopPropagation();
    if (b.dataset.story) h.openStory?.(b.dataset.story); else h.openRecord(b.dataset.rec);
  });
  map.on('move', () => place(false));
  map.on('moveend', () => place(true));
  addEventListener('resize', () => place(true));
  new MutationObserver(() => place(true)).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  const addLayers = () => {
    if (map.getSource('ocean-focus')) return;
    try { addFocusLayers(); drawFocus(); } catch { /* the style is still loading: try again on the next event */ }
  };
  addLayers();
  map.on('load', addLayers); map.on('idle', addLayers); map.on('styledata', addLayers);
}

function addFocusLayers() {
    map.addSource('ocean-focus', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'ocean-focus-path', type: 'line', source: 'ocean-focus', filter: ['==', ['geometry-type'], 'LineString'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': ['get', 'color'], 'line-width': 2.6, 'line-opacity': 0.85, 'line-dasharray': [1.5, 1.6] } });
    map.addLayer({ id: 'ocean-focus-ring', type: 'circle', source: 'ocean-focus', filter: ['==', ['get', 'kind'], 'ring'],
      paint: { 'circle-radius': 13, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': ['get', 'color'], 'circle-stroke-width': 3, 'circle-stroke-opacity': 0.95 } });
    map.addLayer({ id: 'ocean-focus-wagon', type: 'circle', source: 'ocean-focus', filter: ['==', ['get', 'kind'], 'wagon'],
      paint: { 'circle-radius': 7, 'circle-color': ['get', 'color'], 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2.4 } });
    map.on('click', 'ocean-focus-wagon', e => { const id=e.features?.[0]?.properties?.story; if(id) h.openStory?.(id); });
    map.addLayer({ id: 'ocean-focus-label', type: 'symbol', source: 'ocean-focus', filter: ['==', ['get', 'kind'], 'wagon'],
      layout: { 'text-field': ['get', 'label'], 'text-font': ['Open Sans Semibold'], 'text-size': 12, 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-optional': true },
      paint: { 'text-color': '#69409b', 'text-halo-color': 'rgba(252,247,236,0.97)', 'text-halo-width': 2 } });
}

/** The headings in force at decimal year tv, newest first. */
function active(tv) {
  return items.filter(x => x.t <= tv && tv < x.end)
    .sort((a, b) => b.t - a.t || (a.series === 'british' ? -1 : 1))
    .slice(0, MAX_ROWS);
}

export function updateOcean(tv) {
  if (!el) return;
  const now = active(tv);
  const jumped = lastT == null || Math.abs(tv - lastT) > 3;
  const top = now[0]?.id ?? null;
  const changed = now.map(x => x.id).join('|') !== shown.map(x => x.id).join('|');
  const boom = !!top && top !== lastTop && !jumped && !reduceMotion.matches && tv > lastT;
  lastT = tv; lastTop = top;
  shown = now;
  if (changed) render(boom);
  drawFocus(tv, boom);
}

export function relabelOcean() { if (el) { render(false); drawFocus(lastT); } }

const L = (x, k) => (getLang() === 'af' && x[`${k}_af`]) ? x[`${k}_af`] : x[k];

/** Title, date line and one-liner of a heading; a heading made from a record takes its title and date. */
function words(x) {
  if (!x.auto) return { title: L(x, 'title'), date: L(x, 'date_label'), line: L(x, 'line') };
  const r = recs.get(x.record);
  return { title: tr(r, 'title'), date: fmtDate(r.start, r.date_precision), line: '' };
}

function render(boom) {
  if (!shown.length) { el.hidden = true; el.innerHTML = ''; return; }
  const [first, ...rest] = shown;
  const w = words(first);
  const act = (x) => x.story ? `data-story="${esc(x.story)}"` : (x.record ? `data-rec="${esc(x.record)}"` : '');
  el.innerHTML = `<div class="om-card${boom ? ' boom' : ''}" style="--sc:${COLORS[first.series]}">
      <span class="om-k">${esc(t(`ocean.series.${first.series}`))}</span>
      <b class="om-title">${esc(w.title)}</b>
      <span class="om-date">${esc(w.date)}</span>
      ${w.line ? `<span class="om-line">${esc(w.line)}</span>` : ''}
      <span class="om-acts">
        ${first.story ? `<button type="button" class="om-go" data-story="${esc(first.story)}">${esc(t('ocean.follow'))} →</button>` : ''}
        ${first.record ? `<button type="button" class="om-go ghost" data-rec="${esc(first.record)}">${esc(t('ocean.open'))}</button>` : ''}
      </span>
    </div>
    ${rest.length ? `<ul class="om-rows">${rest.map(x => { const ww = words(x); return `<li><button type="button" ${act(x)} style="--sc:${COLORS[x.series]}"><b>${esc(ww.title)}</b><span>${esc(ww.date)}</span></button></li>`; }).join('')}</ul>` : ''}`;
  el.classList.toggle('boom', boom);
  el.hidden = false;
  place(true);
}

/** Light up on the map what the headings speak of: a ring on each event's marker, and for a trek its wagon at the
 *  latest stop reached by the timeline's date, with the road it has come. */
function drawFocus(tv = lastT, pulse = false) {
  const src = map?.getSource('ocean-focus'); if (!src || tv == null) return;
  const feats = [];
  // The headline list is capped, but the map must show every active trek.
  const focus = [...shown.filter(x=>x.series!=='trek'), ...items.filter(x=>x.series==='trek' && x.t<=tv && tv<x.end)];
  for (const x of focus) {
    const color = COLORS[x.series];
    const st = x.story ? stories.get(x.story) : null;
    if (st) {
      const located = st.steps.filter(s => s.loc && (x.story !== 'story-great-trek' || dateStartT(s.date)>=x.t));
      const reached = located.filter(s => dateStartT(s.date) <= tv);
      const at = reached;
      if (at.length > 1) feats.push({ type: 'Feature', properties: { color }, geometry: { type: 'LineString', coordinates: at.map(s => s.loc) } });
      const last = at[at.length - 1];
      if (last) feats.push({ type: 'Feature', properties: { kind: 'wagon', color, label: shortName(x), story: x.story }, geometry: { type: 'Point', coordinates: last.loc } });
      continue;
    }
    const r = x.record ? recs.get(x.record) : null;
    if (r?.loc) feats.push({ type: 'Feature', properties: { kind: 'ring', color }, geometry: { type: 'Point', coordinates: [r.loc.lng, r.loc.lat] } });
  }
  src.setData({ type: 'FeatureCollection', features: feats });
  if (pulse && map.getLayer('ocean-focus-ring')) {
    const start = performance.now();
    const step = (now) => {
      if (!map.getLayer('ocean-focus-ring')) return;
      const k = Math.min(1, (now - start) / 1800), w = Math.sin(k * Math.PI * 3) ** 2 * (1 - k);
      map.setPaintProperty('ocean-focus-ring', 'circle-radius', 13 + 14 * w);
      map.setPaintProperty('ocean-focus-wagon', 'circle-radius', 7 + 6 * w);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}

/** "Louis Tregardt's trek" → "Louis Tregardt"; used as the label of a trek's moving marker. */
function shortName(x) {
  return (L(x, 'title') ?? '').replace(/^(The|Die)\s+/i, '').replace(/\s+(se trek|trek|rides to Natal|ry Natal toe)$/i, '').replace(/['’]s$/, '');
}

/** Keep the headings over the sea just above (or beside) the "Indian Ocean" label, clear of the calendar, the map
 *  buttons and the panels, and over as little land as possible; when there is no room for everything they shrink to
 *  the newest heading's title and date and a short list. The choice is made when the map stops moving; while it
 *  moves the headings simply follow the label. */
let chosen = null;   // { spot index, compact }
function place(full = true) {
  if (!el || el.hidden || !map) return;
  const box = map.getContainer().getBoundingClientRect();
  const narrow = matchMedia('(max-width: 760px)').matches;
  let left = 8, right = box.width - 8;
  const top = 64, bottom = box.height - 8;
  const panel = document.getElementById('panel'), rp = document.querySelector('.region-panel:not([hidden])');
  if (!narrow) {
    if (panel && !panel.hidden && document.body.classList.contains('panel-open')) right = Math.min(right, panel.getBoundingClientRect().left - box.left - 10);
    if (rp) left = Math.max(left, rp.getBoundingClientRect().right - box.left + 10);
  }
  const lab = map.project(LABEL);
  // only over the ocean: when the "Indian Ocean" heading itself is out of sight, so are these
  const seen = lab.x > left - 60 && lab.x < right + 60 && lab.y > top && lab.y < box.height + 30;
  el.style.visibility = seen ? '' : 'hidden';
  if (!seen) return;
  const obstacles = ['.mini-cal', '.maplibregl-ctrl-top-right', '.maplibregl-ctrl-bottom-right', '.hud-era', '.ppl-widget', '.cat-widget']
    .flatMap(sel => [...document.querySelectorAll(sel)]).filter(o => o.offsetParent && !o.hidden)
    .map(o => { const r = o.getBoundingClientRect(); return { l: r.left - box.left, r: r.right - box.left, t: r.top - box.top, b: r.bottom - box.top }; })
    .filter(o => o.r > o.l && o.b > o.t);
  const cal = obstacles.find(o => { const mc = document.querySelector('.mini-cal'); if (!mc?.offsetParent) return false; const r = mc.getBoundingClientRect(); return Math.abs(r.left - box.left - o.l) < 1 && Math.abs(r.top - box.top - o.t) < 1; });
  const half = 125;   // about half the width of the "INDIAN OCEAN" heading at this size
  const spots = (w, hgt) => [[lab.x, lab.y - 16], [lab.x, lab.y + 24 + hgt], [lab.x - w / 2 - half, lab.y + 22], [lab.x + w / 2 + half, lab.y + 22],
    ...(cal ? [[cal.l - w / 2 - 12, lab.y + 22], [cal.l - w / 2 - 12, lab.y - 16], [cal.l - w / 2 - 12, bottom]] : [])];
  const clampAt = (cx, by, w, hgt) => ({
    x: Math.min(Math.max(cx, left + w / 2), Math.max(left + w / 2, right - w / 2)),
    y: Math.min(Math.max(by, top + hgt), bottom) });
  const landShare = (x, y, w, hgt) => {   // how much of the box lies over land, sampled on a grid
    if (!map.getLayer('land')) return 0;
    let n = 0, on = 0;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
      const px = x - w / 2 + (i + 0.5) * w / 5, py = y - hgt + (j + 0.5) * hgt / 4;
      n++; if (map.queryRenderedFeatures([px, py], { layers: ['land'] }).length) on++;
    }
    return on / n;
  };
  const score = (x, y, w, hgt) => {
    const rect = { l: x - w / 2, r: x + w / 2, t: y - hgt, b: y };
    const hit = obstacles.reduce((a, o) => a + Math.max(0, Math.min(rect.r, o.r) - Math.max(rect.l, o.l)) * Math.max(0, Math.min(rect.b, o.b) - Math.max(rect.t, o.t)), 0);
    return hit / (w * hgt) * 4 + landShare(x, y, w, hgt);
  };
  if (full || !chosen) {
    let best = null;
    for (const compact of narrow ? [true] : [false, true]) {   // on a phone always the short form
      el.classList.toggle('compact', compact);
      const w = el.offsetWidth, hgt = el.offsetHeight;
      spots(w, hgt).forEach(([cx, cy], i) => {
        const { x, y } = clampAt(cx, cy, w, hgt);
        const sc = score(x, y, w, hgt) + (compact ? 0.12 : 0) + i * 0.01;   // prefer the full card and the first spots
        if (!best || sc < best.sc) best = { sc, i, compact };
      });
      if (best && best.sc < 0.15) break;   // good enough without shrinking
    }
    chosen = best;
  }
  el.classList.toggle('compact', chosen.compact);
  const w = el.offsetWidth, hgt = el.offsetHeight;
  const sp = spots(w, hgt)[chosen.i] ?? spots(w, hgt)[0];
  const { x, y } = clampAt(sp[0], sp[1], w, hgt);
  el.style.left = `${Math.round(x)}px`; el.style.top = `${Math.round(y)}px`;
}
