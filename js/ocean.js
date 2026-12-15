// The British presence, told over the ocean (owner, 15 Dec 2026): "clear indications with explosive title over the
// oceanic water … when they arrived, when they handed over regions, when they retreated, when they finally left after
// 162 years". Each milestone (data/british-presence.json) is a white heading just above the "Indian Ocean" label; it
// bursts into view when the timeline reaches its date and stays until the next one. Click it to open the event.

import { t, getLang } from './i18n.js';
import { dateStartT } from './time.js';
import { escapeHtml as esc } from './map.js';

const LABEL = [30.2, -35.2];     // the map's "INDIAN OCEAN" heading (geo/sea.geojson)
const STAY = 15;                 // years a heading stays when no newer milestone follows
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

let map = null, el = null, items = [], h = null, curId = null, lastT = null;

export function initOcean(m, data, helpers) {
  if (!m) return;
  map = m; h = helpers;
  items = (data ?? []).map(x => ({ ...x, t: dateStartT(x.date) })).sort((a, b) => a.t - b.t);
  el = document.createElement('div');
  el.className = 'ocean-mark'; el.hidden = true;
  map.getContainer().append(el);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-rec]');
    if (b) { e.stopPropagation(); h.openRecord(b.dataset.rec); }
  });
  map.on('move', place);
  addEventListener('resize', place);
  new MutationObserver(place).observe(document.body, { attributes: true, attributeFilter: ['class'] });
}

/** The milestone in force at decimal year tv, or null. */
function current(tv) {
  let i = -1;
  for (let k = 0; k < items.length; k++) if (items[k].t <= tv) i = k; else break;
  if (i < 0 || tv - items[i].t > STAY) return null;   // the next milestone, if any, is still to come
  return { m: items[i], n: i + 1 };
}

export function updateOcean(tv, _lang) {
  if (!el) return;
  const c = current(tv);
  const id = c?.m.id ?? null;
  const jumped = lastT == null || Math.abs(tv - lastT) > 3;
  lastT = tv;
  if (id === curId) return;
  curId = id;
  if (!c) { el.hidden = true; el.innerHTML = ''; return; }
  render(c, !jumped && !reduceMotion.matches);
}

export function relabelOcean() { if (curId && el) { const i = items.findIndex(x => x.id === curId); if (i >= 0) render({ m: items[i], n: i + 1 }, false); } }

function render({ m, n }, boom) {
  const af = getLang() === 'af';
  const L = (k) => (af && m[`${k}_af`]) ? m[`${k}_af`] : m[k];
  const tag = m.record ? 'button' : 'div';
  el.innerHTML = `<${tag} ${m.record ? `type="button" data-rec="${esc(m.record)}" aria-label="${esc(L('title'))}: ${esc(t('ocean.open'))}"` : ''} class="om-card">
    <span class="om-k">${esc(t('ocean.kicker'))} · ${n}/${items.length}</span>
    <b class="om-title">${esc(L('title'))}</b>
    <span class="om-date">${esc(L('date_label'))}</span>
    <span class="om-line">${esc(L('line'))}</span>
    ${m.record ? `<span class="om-go">${esc(t('ocean.open'))} →</span>` : ''}
  </${tag}>`;
  el.hidden = false;
  el.classList.remove('boom'); void el.offsetWidth;
  if (boom) el.classList.add('boom');
  place();
}

/** Keep the heading just above the "Indian Ocean" label; if the calendar, the map buttons or a panel would cover it,
 *  try beside the label, and always stay inside the part of the map that can be seen. */
function place() {
  if (!el || el.hidden || !map) return;
  const box = map.getContainer().getBoundingClientRect();
  const narrow = matchMedia('(max-width: 760px)').matches;
  let left = 8, right = box.width - 8, top = 64, bottom = box.height - 8;
  const panel = document.getElementById('panel'), rp = document.querySelector('.region-panel:not([hidden])');
  if (!narrow) {
    if (panel && !panel.hidden && document.body.classList.contains('panel-open')) right = Math.min(right, panel.getBoundingClientRect().left - box.left - 10);
    if (rp) left = Math.max(left, rp.getBoundingClientRect().right - box.left + 10);
  }
  // things on the map the heading must not cover
  const obstacles = ['.mini-cal', '.maplibregl-ctrl-top-right', '.maplibregl-ctrl-bottom-right', '.hud-era', '.ppl-widget', '.cat-widget']
    .flatMap(sel => [...document.querySelectorAll(sel)]).filter(o => o.offsetParent && !o.hidden)
    .map(o => { const r = o.getBoundingClientRect(); return { l: r.left - box.left, r: r.right - box.left, t: r.top - box.top, b: r.bottom - box.top }; })
    .filter(o => o.r > o.l && o.b > o.t);
  el.classList.remove('compact');
  let w = el.offsetWidth, h = el.offsetHeight;
  const lab = map.project(LABEL);
  // only over the ocean: when the "Indian Ocean" heading itself is out of sight, so is this one
  const seen = lab.x > left - 60 && lab.x < right + 60 && lab.y > top && lab.y < box.height + 30;
  el.style.visibility = seen ? '' : 'hidden';
  if (!seen) return;
  const fit = (cx, by) => {   // centre x and bottom y, kept inside the visible map
    const x = Math.min(Math.max(cx, left + w / 2), Math.max(left + w / 2, right - w / 2));
    const y = Math.min(Math.max(by, top + h), bottom);
    const rect = { l: x - w / 2, r: x + w / 2, t: y - h, b: y };
    const hit = obstacles.reduce((a, o) => a + Math.max(0, Math.min(rect.r, o.r) - Math.max(rect.l, o.l)) * Math.max(0, Math.min(rect.b, o.b) - Math.max(rect.t, o.t)), 0);
    return { x, y, hit };
  };
  const half = 125;   // about half the width of the "INDIAN OCEAN" heading at this size
  const cal = obstacles[0] && document.querySelector('.mini-cal')?.offsetParent ? obstacles[0] : null;
  const spots = (ww) => [[lab.x, lab.y - 16], [lab.x - ww / 2 - half, lab.y + 22], [lab.x + ww / 2 + half, lab.y + 22],
    ...(cal ? [[cal.l - ww / 2 - 12, lab.y + 22], [cal.l - ww / 2 - 12, lab.y - 16]] : [])];
  const tries = spots(w).map(([x, y]) => fit(x, y));
  let best = tries.find(c => c.hit === 0);
  if (!best) {   // no room for the whole card: keep the title and date only
    el.classList.add('compact'); w = el.offsetWidth; h = el.offsetHeight;
    const small = spots(w).map(([x, y]) => fit(x, y));
    best = small.find(c => c.hit === 0) ?? small.reduce((a, c) => c.hit < a.hit ? c : a);
  }
  el.style.left = `${Math.round(best.x)}px`; el.style.top = `${Math.round(best.y)}px`;
}
