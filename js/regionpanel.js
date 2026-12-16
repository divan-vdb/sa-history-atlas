// The region panel (owner, 15 Dec 2026): click any area of the map, a region's heading or its marker, and a panel
// opens on the left with that colony, republic, kingdom or province: its dates, capital and checked facts, and the
// major events that happened inside it while it existed, in date order. Each event opens its own card on the right
// and flies the map to its marker. It replaces the small white pop-up the region markers used to have.

import { t, tr, getLang, fmtDate } from './i18n.js';
import { CAT_COLOR } from './config.js';
import { CAT_ICON, KIND_ICON, svg } from './icons.js';
import { escapeHtml as esc } from './map.js';
import { recordSpan } from './time.js';
import { polityById, polityStages, polityContains, setRegionFocus, regionBounds } from './polities.js';

const KINDS = new Set(['event', 'battle', 'war', 'disaster', 'law', 'ceremony', 'site', 'place']);
const MAJOR = 3;        // prominence from which an event counts as major when a region has many
const SHORT_LIST = 40;  // more than this: show the major ones first

let box = null, pill = null, h = null, cur = null, showAll = false;
const cache = new Map();

const af = () => getLang() === 'af';
const P = (p, k) => (af() && p[`${k}_af`]) ? p[`${k}_af`] : p[k];

/**
 * @param {HTMLElement} stage
 * @param {object} helpers  records(), openRecord(id), setYear(t), fitBounds(bounds), regionText(id, group), getSource(id), onOpen(), onClose()
 */
export function initRegionPanel(stage, helpers) {
  h = helpers;
  box = document.createElement('aside');
  box.className = 'region-panel'; box.hidden = true; box.tabIndex = -1;
  pill = document.createElement('button');
  pill.type = 'button'; pill.className = 'region-pill'; pill.hidden = true;
  stage.append(box, pill);
  pill.addEventListener('click', (e) => {
    if (e.target.closest('.rp-pill-x')) { hideRegion(); return; }
    if (cur) showRegion(cur, { keepList: true });
  });
  box.addEventListener('click', (e) => {
    const a = e.target.closest('[data-rp]'); if (!a) return;
    e.preventDefault();
    const f = polityById(cur);
    switch (a.dataset.rp) {
      case 'close': hideRegion(); break;
      case 'fold': minimize(); break;
      case 'all': showAll = !showAll; render(); break;
      case 'year': if (f) { h.setYear(f.start + 0.001); h.fitBounds(regionBounds(f)); } break;
      case 'fit': if (f) h.fitBounds(regionBounds(f)); break;
      case 'stage': { const g = polityById(a.dataset.id); if (g) { h.setYear(g.start + 0.001); showRegion(g.id); } break; }
      case 'rec': {
        const id = a.dataset.id;
        // on narrower screens the panel steps aside for the card and the map; its tab brings it back
        if (matchMedia('(max-width: 1279px)').matches) minimize();
        h.openRecord(id);
        box.querySelectorAll('.rp-ev.on').forEach(x => x.classList.remove('on'));
        a.classList.add('on');
        break;
      }
    }
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && cur && !box.hidden && !document.body.classList.contains('panel-open')) hideRegion(); });
}

export function showRegion(id, opts = {}) {
  const f = polityById(id); if (!f) return;
  if (cur !== id) { showAll = false; }
  cur = id;
  if (!opts.keepList || !box.innerHTML) render();
  box.hidden = false; pill.hidden = true;
  document.body.classList.add('region-open');
  setRegionFocus(id);
  h.onOpen?.();
  if (!opts.keepList) box.scrollTop = 0;
}

export function minimize() {
  if (!cur) return;
  const f = polityById(cur);
  box.hidden = true;
  pill.innerHTML = `<span class="rp-pill-k">${esc(t('region.region'))}</span><b>${esc(P(f.props, 'name'))}</b><span class="rp-pill-x" role="button" aria-label="${esc(t('region.close'))}">×</span>`;
  pill.setAttribute('aria-label', t('region.reopen', { name: P(f.props, 'name') }));
  pill.hidden = false;
  document.body.classList.remove('region-open');
}

export function hideRegion() {
  if (!box) return;
  cur = null; box.hidden = true; pill.hidden = true; box.innerHTML = '';
  document.body.classList.remove('region-open');
  setRegionFocus(null);
  h.onClose?.();
}

export function relabelRegion() { if (cur && !box.hidden) render(); else if (cur) minimize(); }
export function currentRegion() { return cur; }

/** The located records that happened inside a region while it existed, oldest first. */
function eventsIn(f) {
  if (cache.has(f.id)) return cache.get(f.id);
  const out = [];
  for (const r of h.records()) {
    if (!r.loc || !KINDS.has(r.kind) || r.placeholder) continue;
    const s = recordSpan(r).s;
    if (s < f.start || s >= f.end) continue;
    if (!polityContains(f, r.loc.lng, r.loc.lat)) continue;
    out.push({ r, s });
  }
  out.sort((a, b) => a.s - b.s || (b.r.prominence ?? 0) - (a.r.prominence ?? 0));
  cache.set(f.id, out);
  return out;
}

const KIND_KEY = { british: 'british', boer: 'boer', african: 'african', griqua: 'griqua', dutch: 'dutch', union: 'union', homeland: 'homeland', modern: 'modern', german: 'german', portuguese: 'portuguese' };

function render() {
  const f = polityById(cur); if (!f) return;
  const p = f.props;
  const txt = h.regionText?.(f.id, f.group) ?? null;
  const all = eventsIn(f);
  const major = all.filter(x => (x.r.prominence ?? 0) >= MAJOR);
  const shortMode = !showAll && all.length > SHORT_LIST && major.length >= 5;
  const list = shortMode ? major : all;
  const stages = polityStages(f.group);
  const i = stages.findIndex(s => s.id === f.id);
  const prev = stages[i - 1], next = stages[i + 1];
  const kindLabel = t(`region.kinds.${KIND_KEY[p.kind] ?? 'other'}`);
  const color = p.color;

  const stageBtn = (s, dir) => s ? `<button type="button" class="rp-stage" data-rp="stage" data-id="${esc(s.id)}"><span>${esc(t(dir === -1 ? 'region.before' : 'region.after'))}</span><b>${esc(P(s.props, 'name'))}</b><i>${esc(P(s.props, 'dates'))}</i></button>` : '';
  const facts = (txt?.facts ?? []).map(x => {
    const st = x.status && x.status !== 'verified' ? `<span class="rp-st rp-st-${esc(x.status)}">${esc(t(`region.status.${x.status}`))}</span>` : '';
    const srcs = (x.src ?? []).map(id => h.getSource?.(id)).filter(Boolean);
    return `<li><b class="rp-fh">${esc(P(x, 'title'))}</b> ${esc(P(x, 'text'))} ${st}${srcs.length ? `<span class="rp-cite">${srcs.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.publisher)}</a>`).join(' · ')}</span>` : ''}</li>`;
  }).join('');
  const differ = (txt?.discrepancies ?? []).map(d => `<p class="rp-differ"><b>${esc(t('panel.sources_differ'))}:</b> ${esc(P(d, 'text'))}</p>`).join('');
  const evRows = list.map(({ r }) => {
    const c = CAT_COLOR[r.cats?.[0]] ?? '#ba9b47';
    const icon = KIND_ICON?.[r.kind] ?? CAT_ICON?.[r.cats?.[0]];
    return `<li><button type="button" class="rp-ev" data-rp="rec" data-id="${esc(r.id)}" style="--c:${c}">
      <span class="rp-when">${esc(fmtDate(r.start, r.date_precision))}</span>
      <span class="rp-ico">${icon ? svg(icon, 16) : ''}</span>
      <span class="rp-t">${esc(tr(r, 'title'))}<small>${esc(t(`kinds.${r.kind}`))}</small></span></button></li>`;
  }).join('');
  const wikis = (p.src ?? []).map(u => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(decodeURIComponent(u.split('/wiki/')[1] ?? u).replace(/_/g, ' '))} <span>(Wikipedia)</span> ↗</a></li>`);
  const more = (txt?.src ?? []).map(id => h.getSource?.(id)).filter(Boolean)
    .map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)} <span>(${esc(s.publisher)})</span> ↗</a></li>`);

  box.style.setProperty('--rc', color);
  box.setAttribute('aria-label', P(p, 'name'));
  box.innerHTML = `
    <header class="rp-head">
      <div class="rp-k">${esc(t('region.region'))} · ${esc(kindLabel)}</div>
      <h2>${esc(P(p, 'name'))}</h2>
      <div class="rp-dates">${esc(P(p, 'dates'))}</div>
      <div class="rp-tools">
        <button type="button" class="icon-btn" data-rp="fold" aria-label="${esc(t('region.fold'))}" title="${esc(t('region.fold'))}">–</button>
        <button type="button" class="icon-btn" data-rp="close" aria-label="${esc(t('region.close'))}" title="${esc(t('region.close'))}">×</button>
      </div>
    </header>
    <div class="rp-body">
      ${p.sub ? `<p class="rp-sub">${esc(P(p, 'sub'))}</p>` : ''}
      ${txt?.summary ? `<p class="rp-summary">${esc(P(txt, 'summary'))}</p>` : (p.note ? `<p class="rp-summary">${esc(P(p, 'note'))}</p>` : '')}
      <dl class="rp-keys">
        ${p.cap ? `<div><dt>${esc(t('panel.capital'))}</dt><dd>${esc(P(p, 'cap'))}</dd></div>` : ''}
        <div><dt>${esc(t('region.existed'))}</dt><dd>${esc(fmtYear(f.start))} – ${esc(f.end >= 2100 ? t('panel.to_present') : fmtYear(f.end))}</dd></div>
      </dl>
      <div class="rp-actions">
        <button type="button" class="rp-btn" data-rp="year">${esc(t('region.go_start', { year: Math.floor(f.start) }))}</button>
        <button type="button" class="rp-btn ghost" data-rp="fit">${esc(t('region.fit'))}</button>
      </div>
      ${prev || next ? `<div class="rp-stages">${stageBtn(prev, -1)}${stageBtn(next, 1)}</div>` : ''}
      ${facts ? `<h3 class="rp-h">${esc(t('region.facts'))}</h3><ul class="rp-facts">${facts}</ul>${differ}` : ''}
      ${txt?.related?.length ? `<h3 class="rp-h">${af() ? 'Mense en verwante geskiedenis' : 'People and related history'}</h3>
      <ul class="rp-events">${txt.related.map(id => h.records().find(r => r.id === id)).filter(Boolean).map(r =>
        `<li><button type="button" class="rp-ev" style="display:block" data-rp="rec" data-id="${esc(r.id)}"><span class="rp-t">${esc(tr(r, 'title'))}</span></button></li>`).join('')}</ul>` : ''}
      <h3 class="rp-h">${esc(t('region.events_h'))} <span class="rp-n">${list.length}${shortMode ? ` / ${all.length}` : ''}</span></h3>
      ${list.length ? `<ol class="rp-events">${evRows}</ol>` : `<p class="rp-none">${esc(t('region.no_events'))}</p>`}
      ${all.length > SHORT_LIST && major.length >= 5 ? `<button type="button" class="rp-btn ghost rp-all" data-rp="all">${esc(showAll ? t('region.only_major') : t('region.show_all', { n: all.length }))}</button>` : ''}
      <h3 class="rp-h">${esc(t('panel.sources'))}</h3>
      <ul class="rp-src">${[...more, ...wikis].join('')}</ul>
      <p class="rp-approx">${esc(t('region.approx'))}</p>
    </div>`;
}

function fmtYear(y) {
  const yr = Math.floor(y), frac = y - yr;
  if (frac < 0.002) return String(yr);
  const d = new Date(Date.UTC(yr, 0, 1) + frac * 365.25 * 86400000);
  return fmtDate(`${yr}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`, 'day');
}
