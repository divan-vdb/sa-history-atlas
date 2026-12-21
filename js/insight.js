// The left pop-up on the map (owner, 10 Dec 2026): pictures only. "The Left pop up panel is only to be used for
// interesting visual illustrations, height depths, rulers, scales, so many visual soldiers vs so many British etc.
// In no way should the left panel pop up contain repetitive information than what is already on the main right
// hand sidebar." So it draws, for the open record:
//   - soldiers as figures: each side of a battle as a row of figures, losses marked (one figure = N men);
//   - people killed or wounded in an incident, as figures;
//   - a depth or height profile with a person for scale (the Big Hole);
//   - a time ruler: how long a siege, war or life lasted, with its phases.
// A record with none of these gets no box. The flood gauge (Laingsburg) has its own box.
import { t, tr, getLang, fmtDate } from './i18n.js';
import { CAT_COLOR } from './config.js';
import { CAT_ICON, KIND_ICON, svg } from './icons.js';
import { escapeHtml as esc } from './map.js';
import { sideOfText, SIDE_COLOR } from './sides.js';
import { pitProfile } from './profile.js';

let box, helpers = {};

/** @param {HTMLElement} stage  @param {object} h { getRecord, onOpen } */
export function initInsight(stage, h) {
  helpers = h;
  box = document.createElement('aside');
  box.className = 'insight'; box.hidden = true; box.setAttribute('aria-label', '');
  box.addEventListener('click', (e) => {
    const a = e.target.closest('[data-in]'); if (!a) return;
    if (a.dataset.in === 'close') hide();
    if (a.dataset.in === 'fold') box.classList.toggle('folded');
  });
  stage.append(box);
}

export function hide() { if (box) { box.hidden = true; box.innerHTML = ''; } }

const L = (o, k) => (getLang() === 'af' && o?.[`${k}_af`]) ? o[`${k}_af`] : o?.[k];
const nf = () => new Intl.NumberFormat(getLang() === 'af' ? 'af-ZA' : 'en-GB');

// ---------------------------------------------------------------- numbers in text
const NUM = /(\d{1,3}(?:[,  ]\d{3})+|\d+(?:\.\d+)?)(?:\s*[–-]\s*(\d{1,3}(?:[,  ]\d{3})+|\d+(?:\.\d+)?))?/;
const toN = (x) => x == null ? null : Number(String(x).replace(/[,  ]/g, ''));
function firstNumber(str) {
  const m = NUM.exec(str ?? '');
  if (!m) return null;
  const lo = toN(m[1]), hi = toN(m[2]) ?? lo;
  if (!(lo > 0)) return null;
  return { lo, hi, mid: Math.round((lo + hi) / 2), range: hi !== lo };
}
const UNITS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 25000, 50000, 100000];
const unitFor = (max, cap) => UNITS.find(u => max / u <= cap) ?? UNITS[UNITS.length - 1];

// one figure: a standing man (a soldier with a rifle for battle sides)
const MAN = 'M6 0.6a1.7 1.7 0 1 1 0 3.4a1.7 1.7 0 1 1 0-3.4zM3.6 4.6h4.8l0.9 5.2h-1.4l-0.5-2.6v8.6h-1.6v-4.9h-0.6v4.9h-1.6v-8.6l-0.5 2.6h-1.4z';
const RIFLE = 'M9.7 1.2h0.7v9.2h-0.7z';
let clipN = 0;
/** v figures (a fraction draws part of the last one); the last `lost` figures are hollow and struck through. */
function figures(v, color, { lost = 0, rifle = false } = {}) {
  const n = Math.max(1, Math.ceil(v - 1e-9)), frac = v - Math.floor(v);
  const per = 13, w = Math.min(n, 15) * per, h = Math.ceil(n / 15) * 20;
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = (i % 15) * per, y = Math.floor(i / 15) * 20;
    const isLost = i >= n - lost;
    const part = i === n - 1 && frac > 0.02 && frac < 0.98;
    const body = (fill, stroke, sw) => `<path d="${MAN}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>${rifle ? `<path d="${RIFLE}" fill="${fill}" stroke="${stroke}" stroke-width="${sw * 0.7}"/>` : ''}`;
    let g;
    if (part) {
      const id = `pgc${++clipN}`;
      g = `<clipPath id="${id}"><rect x="0" y="0" width="${(11 * frac + 0.5).toFixed(2)}" height="17"/></clipPath>${body('none', color, 0.7)}<g clip-path="url(#${id})">${body(isLost ? 'none' : color, color, isLost ? 0.9 : 0)}</g>`;
    } else g = body(isLost ? 'none' : color, color, isLost ? 0.9 : 0);
    s += `<g transform="translate(${x},${y})">${g}${isLost ? '<path d="M1 15.5L11 4" stroke="#ff5a4e" stroke-width="1.4"/>' : ''}</g>`;
  }
  return `<svg class="pg-figs" viewBox="0 -1 ${Math.max(w, 13)} ${h + 1}" width="${Math.max(w, 13)}" height="${h + 1}" aria-hidden="true">${s}</svg>`;
}

/** The two sides of a battle as rows of soldiers; hollow, struck-through figures are the losses. */
function forcesPictogram(rec) {
  const sides = rec.battle?.sides ?? [];
  if (sides.length < 2) return '';
  const vals = sides.map(s => ({ s, str: firstNumber(L(s, 'strength')), loss: firstNumber(L(s, 'losses')) }));
  const known = vals.filter(v => v.str);
  if (!known.length) return '';
  const max = Math.max(...known.map(v => v.str.hi));
  const unit = unitFor(max, 60);
  const fmt = nf();
  const rowsHtml = vals.map(({ s, str, loss }) => {
    const sd = sideOfText(s.name), col = sd ? SIDE_COLOR[sd] : (s.colour ?? '#c9a24a');
    if (!str) return `<div class="pg-row" style="--s:${col}"><div class="pg-head"><b>${esc(L(s, 'name'))}</b><span>${esc(t('battle.not_recorded'))}</span></div></div>`;
    const v = str.mid / unit;
    const lost = loss ? Math.min(Math.ceil(v), Math.round(Math.min(loss.mid, str.mid) / unit)) : 0;
    const num = str.range ? `${fmt.format(str.lo)}–${fmt.format(str.hi)}` : fmt.format(str.lo);
    return `<div class="pg-row" style="--s:${col}"><div class="pg-head"><b>${esc(L(s, 'name'))}</b><span class="pg-n">${num}</span></div>
      ${figures(v, col, { lost, rifle: true })}
      ${loss ? `<div class="pg-loss">${figures(1, col, { lost: 1, rifle: true })}<span>${esc(t('insight.lost', { n: loss.range ? `${fmt.format(loss.lo)}–${fmt.format(loss.hi)}` : fmt.format(loss.lo) }))}</span></div>` : ''}</div>`;
  }).join('');
  return `<figure class="pictogram" role="img" aria-label="${esc(t('insight.forces_aria'))}">
    <figcaption class="vis-h">${esc(t('insight.forces_title'))}</figcaption>${rowsHtml}
    <p class="vis-foot">${esc(unit === 1 ? t('insight.each_one') : t('insight.each', { n: fmt.format(unit) }))} ${esc(t('insight.forces_note'))}</p></figure>`;
}

const HURT = /kill|dead|death|died|wounded|injured|casualt|gesneuwel|dood|sterf|gewond|beseer|slagoffer/i;
/** People killed or wounded in an incident, as figures (when there is no battle to draw). */
function casualtyPictogram(rec) {
  if (rec.battle) return '';
  const rows = (rec.figures ?? []).map(f => ({ f, n: firstNumber(L(f, 'value')), label: L(f, 'label') }))
    .filter(x => x.n && HURT.test(x.label) && x.n.hi <= 5_000_000).slice(0, 3);
  if (!rows.length) return '';
  const max = Math.max(...rows.map(r => r.n.hi));
  const unit = unitFor(max, 45);
  const fmt = nf();
  return `<figure class="pictogram" role="img" aria-label="${esc(t('insight.people_aria'))}">
    <figcaption class="vis-h">${esc(t('insight.people_title'))}</figcaption>
    ${rows.map(({ f, n, label }) => { const k = n.mid / unit;
      return `<div class="pg-row" style="--s:#d8c49a"><div class="pg-head"><b>${esc(label)}</b><span class="pg-n">${n.range ? `${fmt.format(n.lo)}–${fmt.format(n.hi)}` : fmt.format(n.lo)}${f.status === 'contested' ? ` <i class="in-est">${esc(t('insight.est'))}</i>` : ''}</span></div>${figures(k, '#d8c49a')}</div>`; }).join('')}
    <p class="vis-foot">${esc(unit === 1 ? t('insight.each_person_one') : t('insight.each_person', { n: fmt.format(unit) }))}</p></figure>`;
}

// ---------------------------------------------------------------- time ruler
function toDate(s) {
  if (!s || s.startsWith('-')) return null;
  const [y, m = '07', d = '01'] = s.split('-');
  const dt = new Date(Date.UTC(+y, +m - 1, +d));
  return isNaN(dt) ? null : dt;
}
const DAY = 86400000;
/**
 * How long something lasted, drawn to scale: a bar from start to end, with ticks and the marks given.
 * marks: [{date, label}]
 */
function ruler({ from, to, fromLabel, toLabel, marks = [], unitLabel, title, color = '#ba9b47' }) {
  const a = toDate(from), b = toDate(to);
  if (!a || !b || b <= a) return '';
  const days = (b - a) / DAY;
  const W = 300, x0 = 14, x1 = W - 14, X = (d) => x0 + ((d - a) / (b - a)) * (x1 - x0);
  // ticks: weeks, months, years or decades, whichever gives 3 to 14 ticks
  const ticks = [];
  const yearsN = days / 365.25;
  if (days <= 21) { for (let d = 1; d < days; d++) ticks.push(new Date(+a + d * DAY)); }
  else if (days <= 120) { for (let d = 7; d < days; d += 7) ticks.push(new Date(+a + d * DAY)); }
  else if (yearsN <= 3) { const c = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + 1, 1)); for (; c < b; c.setUTCMonth(c.getUTCMonth() + 1)) ticks.push(new Date(c)); }
  else { const step = yearsN <= 14 ? 1 : yearsN <= 40 ? 5 : 10; for (let y = Math.ceil(a.getUTCFullYear() / step) * step; y <= b.getUTCFullYear(); y += step) { const d = new Date(Date.UTC(y, 0, 1)); if (d > a && d < b) ticks.push(d); } }
  const tk = ticks.map(d => `<line x1="${X(d).toFixed(1)}" x2="${X(d).toFixed(1)}" y1="30" y2="${ticks.length > 20 ? 34 : 37}" stroke="rgba(255,240,215,0.55)" stroke-width="1"/>`).join('');
  // marks come most telling first; keep up to four that do not crowd each other, then draw them in date order
  const kept = [];
  for (const m of marks) {
    const d = toDate(m.date); if (!d || d < a || d > b) continue;
    const x = X(d);
    if (kept.length < 4 && kept.every(k => Math.abs(k.x - x) >= 52) && x - x0 >= 6 && x1 - x >= 6) kept.push({ ...m, x });
  }
  kept.sort((p, q) => p.x - q.x);
  const mk = kept.map((m, i) => { const x = m.x;
    return `<g><circle cx="${x.toFixed(1)}" cy="26" r="4.2" fill="${color}" stroke="#1b0706" stroke-width="1.2"/><text x="${x.toFixed(1)}" y="${i % 2 ? 58 : 12}" text-anchor="${x < W * 0.35 ? 'start' : x > W * 0.65 ? 'end' : 'middle'}" class="rl-mk">${esc(m.label)}</text></g>`; }).join('');
  return `<figure class="time-ruler" role="img" aria-label="${esc(title)}: ${esc(unitLabel)}">
    <figcaption class="vis-h">${esc(title)}</figcaption>
    <div class="rl-big">${esc(unitLabel)}</div>
    <svg viewBox="0 0 ${W} 66" width="100%" aria-hidden="true">
      <rect x="${x0}" y="22" width="${x1 - x0}" height="8" rx="4" fill="${color}" opacity="0.9"/>${tk}${mk}
      <text x="${x0}" y="${kept.length ? 47 : 48}" class="rl-end">${esc(fromLabel)}</text><text x="${x1}" y="${kept.length ? 47 : 48}" text-anchor="end" class="rl-end">${esc(toLabel)}</text>
    </svg></figure>`;
}
function spanWords(a, b) {
  const days = Math.max(1, Math.round((b - a) / DAY));   // 16 December to 21 March is 95 days, as the sources count a siege
  if (days < 200) return t(days === 1 ? 'insight.n_day' : 'insight.n_days', { n: nf().format(days) });
  let months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
  if (months < 24) return t('insight.n_months', { n: months });
  let years = b.getUTCFullYear() - a.getUTCFullYear();
  if (b.getUTCMonth() < a.getUTCMonth() || (b.getUTCMonth() === a.getUTCMonth() && b.getUTCDate() < a.getUTCDate())) years--;
  return t('insight.n_years', { n: years });
}
// the phases worth a mark on a site's ruler, most telling first (events at the site are in its life story, not here)
const SITE_MARK = ['completed', 'opened', 'unveiled', 'destroyed', 'removed', 'damaged', 'restored', 'renamed', 'extended', 'construction', 'documented'];

function timeRuler(rec) {
  const p = (s) => s ? (s.length > 7 ? 'day' : s.length > 4 ? 'month' : 'year') : 'year';
  if (rec.kind === 'person') {
    const from = rec.born?.date, to = rec.died?.date;
    const a = toDate(from), b = toDate(to);
    if (!a || !b || from.length < 4 || to.length < 4) return '';
    return ruler({ from, to, fromLabel: fmtDate(from, p(from)), toLabel: fmtDate(to, p(to)), title: t('insight.life_title'),
      unitLabel: t('insight.age_at_death', { n: spanWords(a, b).replace(/\D+/g, '') }),
      marks: (rec.roles ?? []).filter(r => r.from).slice(0, 4).map(r => ({ date: r.from, label: `${(L(r, 'office') ?? '').split(/[,(]| of | van /)[0].trim().slice(0, 22)}, ${r.from.slice(0, 4)}` })) });
  }
  if (rec.kind === 'site') {
    const ph = (rec.phases ?? []).filter(x => x.date && !x.date.startsWith('-')).sort((x, y) => x.date.localeCompare(y.date));
    if (ph.length < 2) return '';
    const a = toDate(ph[0].date), b = toDate(ph[ph.length - 1].date);
    if (!a || !b || b <= a) return '';
    return ruler({ from: ph[0].date, to: ph[ph.length - 1].date, fromLabel: String(a.getUTCFullYear()), toLabel: String(b.getUTCFullYear()),
      title: t('insight.site_title'), unitLabel: spanWords(a, b),
      marks: ph.slice(1, -1).filter(x => SITE_MARK.includes(x.type)).sort((x, y) => SITE_MARK.indexOf(x.type) - SITE_MARK.indexOf(y.type))
        .map(x => ({ date: x.date, label: `${t(`phases.${x.type}`)} ${x.date.slice(0, 4)}` })) });
  }
  // a siege, war or campaign that lasted at least two days
  if (!rec.end || rec.end === rec.start || rec.start.length < 7 || rec.end.length < 7) return '';
  const a = toDate(rec.start), b = toDate(rec.end);
  if (!a || !b || (b - a) / DAY < 1) return '';
  return ruler({ from: rec.start, to: rec.end, fromLabel: fmtDate(rec.start, p(rec.start)), toLabel: fmtDate(rec.end, p(rec.end)),
    title: t('insight.lasted_title'), unitLabel: spanWords(a, b), color: CAT_COLOR[rec.cats?.[0]] ?? '#ba9b47' });
}

/** The pictures a record can show; '' when it has none. Also used by the card on small screens. */
export function visuals(rec) {
  if (!rec || rec.water || rec.kind === 'appearance') return '';
  return [forcesPictogram(rec), casualtyPictogram(rec), rec.profile ? pitProfile(rec) : '', timeRuler(rec)].filter(Boolean).join('');
}

/** Open the box for a record: only when it has a picture to show. */
export function showRecord(rec) {
  const html = box && visuals(rec);
  if (!html) { hide(); return; }
  const cat = rec.cats?.[0], color = CAT_COLOR[cat] ?? '#c9a24a';
  box.style.setProperty('--c', color);
  box.classList.toggle('folded', matchMedia('(max-width: 760px)').matches); // on phones it opens folded, over the map
  box.innerHTML = `<header>
      <span class="in-emblem">${svg(rec.kind === 'person' ? KIND_ICON.person : (CAT_ICON[cat] ?? CAT_ICON.landmarks), 18)}</span>
      <span class="in-head"><span class="in-k">${esc(t('insight.kicker_visual'))}</span><b>${esc(tr(rec, 'title'))}</b></span>
      <button type="button" class="in-fold" data-in="fold" aria-label="${esc(t('insight.fold'))}" title="${esc(t('insight.fold'))}">–</button>
      <button type="button" class="in-x" data-in="close" aria-label="${esc(t('nav.close'))}">×</button></header>
    <div class="in-body">${html}</div>`;
  box.hidden = false;
}

/** Points of interest: their picture and facts are on the card itself, so the box stays shut (no repeats). */
export function showPoi() { hide(); }

