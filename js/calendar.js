// Calendar of days (plan D28). The month and year on the timeline open this dialog: a year of months,
// a month of days, and for each day everything dated to it — the atlas's own records first, then the
// index entries (D35) from SAHO and Wikidata, credited and marked as not yet verified.
import { t, getLang } from './i18n.js';
import { CAT_COLOR } from './config.js';

const TYPES = ['rec', 'e', 'bt', 'p', 'o', 'l', 'c', 'w', 'z', 'b', 'd'];
const TYPE_COLOR = { rec: '#e0b24a', e: '#d9c7a0', bt: '#e0352b', p: '#3a6fd9', o: '#2fa58a', l: '#9b6ad6', c: '#c98a3a', w: '#8fb2c8', z: '#4aa3d9', b: '#7cc46a', d: '#9a9a9a' };
const cache = new Map();          // decade -> entries
let dlg, ctx, view = { y: 1993, m: 4, day: null, mode: 'month' }, hidden = new Set(), index = null;

export function initCalendar(context) {
  ctx = context;
  dlg = document.createElement('dialog');
  dlg.id = 'calendar'; dlg.className = 'cal-dialog';
  document.body.appendChild(dlg);
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) { dlg.close(); return; }
    const b = e.target.closest('[data-cal]');
    if (!b) return;
    const a = b.dataset.cal;
    if (a === 'close') dlg.close();
    else if (a === 'prev') step(-1);
    else if (a === 'next') step(1);
    else if (a === 'year') { view.mode = 'year'; render(); }
    else if (a === 'month') { view.mode = 'month'; view.m = +b.dataset.m; view.day = null; render(); }
    else if (a === 'day') { view.day = +b.dataset.d; render(); }
    else if (a === 'type') { const k = b.dataset.t; hidden.has(k) ? hidden.delete(k) : hidden.add(k); render(); }
    else if (a === 'rec') { dlg.close(); ctx.onRecord(b.dataset.id); }
    else if (a === 'entry') { const e2 = JSON.parse(b.dataset.e); dlg.close(); ctx.onEntry(e2); }
    else if (a === 'more') { b.parentElement.classList.add('show-all'); b.remove(); }
  });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' && view.mode === 'month' && !e.target.closest('input,select')) { step(-1); e.preventDefault(); }
    if (e.key === 'ArrowRight' && view.mode === 'month' && !e.target.closest('input,select')) { step(1); e.preventDefault(); }
  });
}

export async function openCalendar(y, m, mode = 'month', day = null) {
  view = { y, m, day, mode };
  if (!dlg.open) dlg.showModal();
  await render();
}

/** How many index entries (SAHO, Wikidata) fall on each day of month m of year y (for the mini calendar). */
export async function indexDays(y, m) {
  const pre = `${y}-${String(m).padStart(2, '0')}-`, out = new Map();
  for (const e of await decade(y)) if (e[0].startsWith(pre) && e[0].length >= 10) { const d = +e[0].slice(8, 10); out.set(d, (out.get(d) ?? 0) + 1); }
  return out;
}

function step(d) {
  if (view.mode === 'year') view.y += d;
  else { view.m += d; if (view.m < 1) { view.m = 12; view.y--; } if (view.m > 12) { view.m = 1; view.y++; } }
  view.day = null;
  render();
}

async function decade(y) {
  const dec = String(Math.floor(y / 10) * 10);
  if (!index) { try { index = (await ctx.getJSON('data/calendar/index.json')).decades; } catch { index = {}; } }
  if (!index[dec]) return [];
  if (!cache.has(dec)) { try { cache.set(dec, await ctx.getJSON(`data/calendar/${dec}.json`)); } catch { cache.set(dec, []); } }
  return cache.get(dec);
}

/** Everything in month m of year y: records from the atlas, then index entries. */
async function monthItems(y, m) {
  const mm = String(m).padStart(2, '0'), pre = `${y}-${mm}-`;
  const out = [];
  for (const it of ctx.recordDays(pre)) out.push(it);           // {date, type:'rec', id, title, cat}
  for (const e of await decade(y)) if (e[0].startsWith(pre)) out.push({ date: e[0], type: e[1], title: e[2], title_af: e[3], ref: e[4], lng: e[5], lat: e[6], src: e[7], note: e[8] });
  return out;
}

async function render() {
  const af = getLang() === 'af';
  const months = t('months.long');
  if (view.mode === 'year') {
    const all = await decade(view.y);
    const counts = Array(12).fill(0), recCounts = Array(12).fill(0);
    for (const e of all) if (e[0].startsWith(`${view.y}-`)) counts[+e[0].slice(5, 7) - 1]++;
    for (let m = 1; m <= 12; m++) recCounts[m - 1] = ctx.recordDays(`${view.y}-${String(m).padStart(2, '0')}-`).length;
    dlg.innerHTML = head(`${view.y}`, t('calendar.year_hint')) + `<div class="cal-year">${months.map((name, i) =>
      `<button type="button" class="cal-mtile${recCounts[i] ? ' has-rec' : ''}" data-cal="month" data-m="${i + 1}"><b>${name}</b><span>${counts[i] + recCounts[i] ? t('calendar.n_entries', { n: counts[i] + recCounts[i] }) : t('calendar.none')}</span></button>`).join('')}</div>` + foot();
    return;
  }
  const items = await monthItems(view.y, view.m);
  const byDay = new Map();
  for (const it of items) { const d = +it.date.slice(8, 10); if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(it); }
  const first = new Date(Date.UTC(view.y, view.m - 1, 1)).getUTCDay(); // 0 = Sunday
  const lead = (first + 6) % 7;                                         // weeks start on Monday
  const days = new Date(Date.UTC(view.y, view.m, 0)).getUTCDate();
  if (view.day == null) view.day = [...byDay.keys()].filter(d => byDay.get(d).some(i => i.type === 'rec')).sort((a, b) => a - b)[0] ?? [...byDay.keys()].sort((a, b) => a - b)[0] ?? null;
  const wk = t('calendar.weekdays');
  let grid = wk.map(w => `<div class="cal-wd">${w}</div>`).join('') + '<div class="cal-blank"></div>'.repeat(lead);
  for (let d = 1; d <= days; d++) {
    const list = (byDay.get(d) ?? []).filter(i => !hidden.has(i.type));
    const types = [...new Set(list.map(i => i.type))].sort((a, b) => TYPES.indexOf(a) - TYPES.indexOf(b)).slice(0, 5);
    const rec = list.some(i => i.type === 'rec');
    grid += `<button type="button" class="cal-day${list.length ? ' has' : ''}${rec ? ' has-rec' : ''}${d === view.day ? ' sel' : ''}" data-cal="day" data-d="${d}" ${list.length ? '' : 'disabled'}>
      <span class="n">${d}</span>${list.length ? `<span class="c">${list.length}</span><span class="dots">${types.map(k => `<i style="background:${TYPE_COLOR[k]}"></i>`).join('')}</span>` : ''}</button>`;
  }
  const chips = TYPES.map(k => `<button type="button" class="cal-chip${hidden.has(k) ? ' off' : ''}" data-cal="type" data-t="${k}" aria-pressed="${!hidden.has(k)}"><i style="background:${TYPE_COLOR[k]}"></i>${t(`calendar.types.${k}`)}</button>`).join('');
  const dayList = view.day ? (byDay.get(view.day) ?? []).filter(i => !hidden.has(i.type)) : [];
  dayList.sort((a, b) => TYPES.indexOf(a.type) - TYPES.indexOf(b.type) || a.title.localeCompare(b.title));
  const groups = [];
  for (const k of TYPES) {
    const g = dayList.filter(i => i.type === k);
    if (!g.length) continue;
    const lis = g.map(i => item(i, af)).join('');
    groups.push(`<section class="cal-group"><h4><i style="background:${TYPE_COLOR[k]}"></i>${t(`calendar.types.${k}`)} <small>${g.length}</small></h4><ul class="${g.length > 12 ? 'clip' : ''}">${lis}</ul>${g.length > 12 ? `<button type="button" class="cal-more" data-cal="more">${t('calendar.show_all', { n: g.length })}</button>` : ''}</section>`);
  }
  const dayTitle = view.day ? `${view.day} ${months[view.m - 1]} ${view.y}` : '';
  dlg.innerHTML = head(`${months[view.m - 1]} ${view.y}`, t('calendar.hint')) +
    `<div class="cal-chips" role="group" aria-label="${t('calendar.filter')}">${chips}</div>
     <div class="cal-body"><div class="cal-grid">${grid}</div>
     <div class="cal-list" aria-live="polite">${view.day ? `<h3>${dayTitle}</h3>${groups.join('') || `<p class="muted">${t('calendar.none_day')}</p>`}` : `<p class="muted">${t('calendar.none_month')}</p>`}</div></div>` + foot();
}

function item(i, af) {
  const title = (af && i.title_af) ? i.title_af : i.title;
  if (i.type === 'rec') return `<li><button type="button" class="cal-item rec" data-cal="rec" data-id="${i.id}"><i class="sw" style="background:${CAT_COLOR[i.cat] ?? '#e0b24a'}"></i><b>${esc(title)}</b><span class="badge">${t('calendar.atlas')}</span></button></li>`;
  const lead = i.type === 'b' ? t('calendar.born_lead') : i.type === 'd' ? t('calendar.died_lead') : '';
  const flag = af && !i.title_af && i.src === 'saho' ? ` <span class="lang-flag">EN</span>` : '';
  const src = i.src === 'saho' ? 'SAHO' : 'Wikidata';
  return `<li><button type="button" class="cal-item" data-cal="entry" data-e='${esc(JSON.stringify(i))}'>${lead ? `<span class="lead">${lead}</span> ` : ''}<b>${esc(title)}</b>${flag}${i.note ? `<span class="note">${esc(i.note)}</span>` : ''}<span class="src">${src}</span></button></li>`;
}

function head(title, hint) {
  const yearBtn = view.mode === 'month' ? `<button type="button" class="cal-up" data-cal="year">${t('calendar.whole_year', { y: view.y })}</button>` : '';
  return `<header class="cal-head"><button type="button" class="cal-nav" data-cal="prev" aria-label="${t('calendar.prev')}">‹</button>
    <div class="cal-title"><span class="hud-k">${t('calendar.kicker')}</span><h2>${esc(title)}</h2></div>
    <button type="button" class="cal-nav" data-cal="next" aria-label="${t('calendar.next')}">›</button>${yearBtn}
    <button type="button" class="cal-close" data-cal="close" aria-label="${t('panel.close')}">✕</button></header><p class="cal-hint">${hint}</p>`;
}
function foot() { return `<footer class="cal-foot">${t('calendar.credit')}</footer>`; }
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
