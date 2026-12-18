// Mini calendar (owner, 9 Dec 2026): a month of days that stays in the map's lower-right corner. It
// follows the timeline month by month, marks each day that has atlas records with the categories'
// pin-head colours, lists a day's events when it is clicked, and has a "Go to this date" box so the
// timeline is not the only way to jump between eras. The full calendar of days (calendar.js) opens
// from its title.
import { t, getLang, fmtDate } from './i18n.js';
import { CAT_COLOR } from './config.js';
import { yearMonth, fromYearMonth, T_MIN, T_MAX, PRESENT_REF } from './time.js';

const FOLD_KEY = 'atlas.minical.folded';
let root, ctx, sel = null, lastKey = '', msg = '', msgErr = false, idxToken = 0;

/**
 * @param {HTMLElement} stage
 * @param {{getT:()=>number, setT:(t:number)=>void, pause:()=>void, monthDays:(y:number,m:number)=>Map<number,object[]>,
 *   indexDays:(y:number,m:number)=>Promise<Map<number,number>>, catOn:(c:string)=>boolean, catsKey:()=>string,
 *   selectedId:()=>string|null, onRecord:(id:string)=>void, onFull:(y:number,m:number,d:number|null)=>void}} context
 */
export function initMiniCal(stage, context) {
  ctx = context;
  root = document.createElement('section');
  root.className = 'mini-cal';
  let folded = false;
  try {
    const v = localStorage.getItem(FOLD_KEY);
    folded = v == null ? matchMedia('(max-width: 760px)').matches : v === '1'; // folded by default on phones
  } catch { folded = matchMedia('(max-width: 760px)').matches; }
  root.classList.toggle('folded', folded);
  root.addEventListener('click', onClick);
  root.addEventListener('submit', onSubmit);
  stage.append(root);
  render(true);
  addEventListener('resize', fit);
}

/** The open calendar never runs under the map buttons or the widgets above it (owner, 18 Dec 2026): it is given the
 *  height between its foot and the lowest button over it, and its month scrolls inside when that is short. */
function fit() {
  if (!root) return;
  if (root.classList.contains('folded') || !root.offsetParent) { root.style.maxHeight = ''; return; }
  root.style.maxHeight = '';
  const stage = root.parentElement, cr = root.getBoundingClientRect();
  let ceiling = stage.getBoundingClientRect().top + 8;
  for (const n of stage.querySelectorAll('.maplibregl-ctrl-top-right > *, .cat-widget > button, .ppl-widget > button, .hud-era')) {
    if (!n.offsetParent || getComputedStyle(n).visibility === 'hidden') continue;
    const r = n.getBoundingClientRect();
    if (r.right > cr.left - 6 && r.left < cr.right + 6) ceiling = Math.max(ceiling, r.bottom + 8);
  }
  if (cr.top < ceiling) root.style.maxHeight = `${Math.max(96, Math.floor(cr.bottom - ceiling))}px`;
}

function onClick(e) {
  const b = e.target.closest('[data-mc]'); if (!b) return;
  const a = b.dataset.mc, { y, m } = yearMonth(ctx.getT());
  if (a === 'prev' || a === 'next') {
    const d = a === 'prev' ? -1 : 1;
    ctx.pause();
    if (ctx.getT() < 1488) ctx.setT(Math.floor(ctx.getT()) + d);
    else { let mm = m + d, yy = y; if (mm < 1) { mm = 12; yy--; } if (mm > 12) { mm = 1; yy++; } sel = null; ctx.setT(fromYearMonth(yy, mm)); }
    msg = ''; render(true);
  } else if (a === 'fold') {
    const f = !root.classList.contains('folded');
    root.classList.toggle('folded', f);
    try { localStorage.setItem(FOLD_KEY, f ? '1' : '0'); } catch { /* ignore */ }
    render(true);
  } else if (a === 'full') {
    ctx.pause(); ctx.onFull(y, m, sel && sel.y === y && sel.m === m ? sel.d : null);
  } else if (a === 'day') {
    const d = +b.dataset.d;
    sel = sel && sel.y === y && sel.m === m && sel.d === d ? null : { y, m, d };
    render(true);
  } else if (a === 'rec') {
    ctx.pause(); ctx.onRecord(b.dataset.id);
  } else if (a === 'more') {
    ctx.pause(); ctx.onFull(y, m, +b.dataset.d);
  }
}

function onSubmit(e) {
  e.preventDefault();
  const input = root.querySelector('.mc-go input');
  const p = parseDate(input.value);
  if (!p) { msg = t('minical.bad_date'); msgErr = true; render(true); input.focus(); return; }
  if (p.y < T_MIN || p.y + ((p.m ?? 1) - 1) / 12 > T_MAX) { msg = t('minical.out_of_range'); msgErr = true; render(true); input.focus(); return; }
  ctx.pause();
  msgErr = false;
  if (p.y < 1488) {
    sel = null; ctx.setT(p.y);
    msg = t('minical.went_year', { y: yearLabel(p.y) });
  } else {
    let m = p.m;
    if (!m) { // a year alone: the first month of that year with atlas events, else January
      m = 1;
      for (let k = 1; k <= 12; k++) if ([...ctx.monthDays(p.y, k).values()].some(l => l.some(i => ctx.catOn(i.cat)))) { m = k; break; }
      msg = m === 1 ? t('minical.went', { when: `${t('months.long')[0]} ${p.y}` }) : t('minical.went_first', { when: `${t('months.long')[m - 1]} ${p.y}`, y: p.y });
    } else msg = t('minical.went', { when: `${p.d ? `${p.d} ` : ''}${t('months.long')[m - 1]} ${p.y}` });
    sel = p.d ? { y: p.y, m, d: p.d } : null;
    ctx.setT(fromYearMonth(p.y, m));
  }
  input.value = '';
  render(true);
}

function yearLabel(y) { return fmtDate(String(Math.round(y)), 'year') || String(Math.round(y)); }

/** Redraw (called on every change of date, filter, selection or language; cheap when nothing changed). */
export function render(force = false) {
  if (!root) return;
  const tv = ctx.getT(), { y, m } = yearMonth(tv), lang = getLang(), folded = root.classList.contains('folded');
  const key = [y, tv < 1488 ? Math.floor(tv) : m, lang, ctx.catsKey(), sel ? `${sel.y}-${sel.m}-${sel.d}` : '', ctx.selectedId() ?? '', folded].join('|');
  if (!force && key === lastKey) return;
  lastKey = key;
  if (sel && (sel.y !== y || sel.m !== m)) sel = null;
  const months = t('months.long');
  const deep = tv < 1488;
  const title = deep ? `<span class="mc-y">${yearLabel(Math.floor(tv))}</span>` : `<span class="mc-m">${months[m - 1]}</span> <span class="mc-y">${y}</span>`;
  const head = `<header class="mc-head">
      <button type="button" class="mc-nav" data-mc="prev" aria-label="${esc(t(deep ? 'minical.prev_year' : 'minical.prev'))}">‹</button>
      <button type="button" class="mc-title" data-mc="full" title="${esc(t('minical.open_full'))}"><span class="mc-k">${esc(t('minical.kicker'))}</span><b>${title}</b></button>
      <button type="button" class="mc-nav" data-mc="next" aria-label="${esc(t(deep ? 'minical.next_year' : 'minical.next'))}">›</button>
      <button type="button" class="mc-fold" data-mc="fold" aria-expanded="${!folded}" aria-label="${esc(t(folded ? 'minical.unfold' : 'minical.fold'))}" title="${esc(t(folded ? 'minical.unfold' : 'minical.fold'))}">${folded ? '▴' : '▾'}</button>
    </header>`;
  if (folded) { root.innerHTML = head; fit(); return; }
  let grid = '', dayList = '';
  if (deep) {
    grid = `<p class="mc-deep">${esc(t('minical.deep'))}</p>`;
  } else {
    const days = ctx.monthDays(y, m);
    const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const lead = (first + 6) % 7, n = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const selId = ctx.selectedId();
    grid = t('calendar.weekdays').map(w => `<span class="mc-wd">${esc(w.slice(0, 2))}</span>`).join('') + '<span></span>'.repeat(lead);
    for (let d = 1; d <= n; d++) {
      const list = (days.get(d) ?? []).filter(i => ctx.catOn(i.cat));
      const counts = new Map();
      for (const i of list) counts.set(i.cat, (counts.get(i.cat) ?? 0) + 1);
      const cats = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(e => e[0]).slice(0, 4);
      const cur = selId && list.some(i => i.id === selId);
      const tip = list.length ? list.slice(0, 4).map(i => i.title).join(' · ') + (list.length > 4 ? ` · +${list.length - 4}` : '') : '';
      grid += `<button type="button" class="mc-day${list.length ? ' has' : ''}${sel?.d === d ? ' sel' : ''}${cur ? ' cur' : ''}" data-mc="day" data-d="${d}"${tip ? ` title="${esc(tip)}"` : ''} aria-label="${d} ${esc(months[m - 1])}${list.length ? `, ${esc(t('minical.n_events', { n: list.length }))}` : ''}">
        <span class="n">${d}</span><span class="dots">${cats.map(c => `<i style="--c:${CAT_COLOR[c] ?? '#e0b24a'}"></i>`).join('')}</span></button>`;
    }
    if (sel) {
      const list = (days.get(sel.d) ?? []).filter(i => ctx.catOn(i.cat));
      dayList = `<div class="mc-list" aria-live="polite"><h4>${sel.d} ${esc(months[m - 1])} ${y}</h4>
        ${list.length ? `<ul>${list.map(i => `<li><button type="button" data-mc="rec" data-id="${esc(i.id)}"><i style="--c:${CAT_COLOR[i.cat] ?? '#e0b24a'}"></i><span>${esc(i.title)}</span></button></li>`).join('')}</ul>` : `<p class="muted">${esc(t('minical.none_day'))}</p>`}
        <button type="button" class="mc-more" data-mc="more" data-d="${sel.d}" hidden></button></div>`;
    }
  }
  root.innerHTML = head + `<div class="mc-body">
      <div class="mc-grid${deep ? ' deep' : ''}">${grid}</div>${dayList}
      <form class="mc-go" autocomplete="off"><label class="sr-only" for="mc-go-in">${esc(t('minical.go_label'))}</label>
        <input id="mc-go-in" type="text" inputmode="text" placeholder="${esc(t('minical.go_placeholder'))}" title="${esc(t('minical.go_hint'))}">
        <button type="submit" class="mc-go-btn">${esc(t('minical.go'))}</button></form>
      ${msg ? `<p class="mc-msg${msgErr ? ' err' : ''}" role="status">${esc(msg)}</p>` : ''}
    </div>`;
  if (!deep) markIndex(y, m);
  fit();
}

/** Days that have dated entries in the wider calendar index (SAHO, Wikidata) get a faint underline. */
async function markIndex(y, m) {
  const tok = ++idxToken;
  let idx;
  try { idx = await ctx.indexDays(y, m); } catch { return; }
  if (tok !== idxToken || !root) return;
  for (const b of root.querySelectorAll('.mc-day')) {
    const n = idx.get(+b.dataset.d) ?? 0;
    if (!n) continue;
    b.classList.add('idx');
    b.title = (b.title ? `${b.title}\n` : '') + t('minical.n_index', { n });
  }
  if (sel) {
    const n = idx.get(sel.d) ?? 0, more = root.querySelector('.mc-more');
    if (more) { more.hidden = false; more.textContent = n ? t('minical.more_index', { n }) : t('minical.open_day'); }
  }
}

// ---------------------------------------------------------------- date parsing
const MONTH_WORDS = (() => {
  const w = new Map();
  const add = (names, i) => names.forEach(n => w.set(n, i));
  const en = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const af = ['januarie', 'februarie', 'maart', 'april', 'mei', 'junie', 'julie', 'augustus', 'september', 'oktober', 'november', 'desember'];
  en.forEach((n, i) => add([n, n.slice(0, 3)], i + 1));
  af.forEach((n, i) => add([n, n.slice(0, 3)], i + 1));
  w.set('sept', 9); w.set('mrt', 3); w.set('okt', 10); w.set('des', 12);
  return w;
})();

/**
 * Read a typed date: "16 Dec 1838", "16 Desember 1838", "December 1838", "1838-12-16", "1838-12",
 * "16/12/1838", "1838", "-1000", "1000 BCE" / "1000 v.C.". Returns {y, m?, d?} (astronomical years) or null.
 */
export function parseDate(input) {
  let s = String(input ?? '').trim().toLowerCase();
  if (!s) return null;
  let r = s.match(/^(\d+(?:[.,]\d+)?)\s*(ka|kya|thousand years ago|duisend jaar gelede)$/);
  if (r) return { y: Math.round(PRESENT_REF - parseFloat(r[1].replace(',', '.')) * 1e3) };
  if ((r = s.match(/^(\d+(?:[.,]\d+)?)\s*(ma|mya|million years ago|miljoen jaar gelede)$/))) return { y: Math.round(PRESENT_REF - parseFloat(r[1].replace(',', '.')) * 1e6) };
  if ((r = s.match(/^(\d[\d\s]*)\s*(years ago|jaar gelede)$/))) return { y: PRESENT_REF - +r[1].replace(/\s/g, '') };
  let bce = false;
  s = s.replace(/\b(b\.?\s?c\.?\s?e?\.?|v\.?\s?c\.?)(?=\s|$)/g, () => { bce = true; return ' '; }).replace(/\b(c\.?e\.?|a\.?d\.?|n\.?c\.?)(?=\s|$)/g, ' ');
  s = s.replace(/(\d)\s(?=\d{3}\b)/g, '$1').replace(/,/g, ' ').trim();   // "100 000" and "100,000"
  let y, m, d;
  if ((r = s.match(/^(-?\d{1,7})(?:[-/.](\d{1,2})(?:[-/.](\d{1,2}))?)?$/)) && (r[1].replace('-', '').length >= 3 || !r[2])) {
    y = +r[1]; m = r[2] ? +r[2] : undefined; d = r[3] ? +r[3] : undefined;
  } else if ((r = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{3,4})$/))) {
    d = +r[1]; m = +r[2]; y = +r[3];
  } else {
    const toks = s.replace(/[./-]/g, ' ').split(/\s+/).filter(Boolean);
    const nums = [];
    for (const tk of toks) {
      const word = tk.replace(/(st|nd|rd|th|ste|de)$/,'');
      if (MONTH_WORDS.has(tk)) { if (m) return null; m = MONTH_WORDS.get(tk); }
      else if (/^\d+$/.test(word)) nums.push(word);
      else if (/^-\d+$/.test(tk)) nums.push(tk);
      else return null;
    }
    if (!nums.length || nums.length > 2) return null;
    const yi = nums.findIndex(n => n.replace('-', '').length >= 3);
    if (nums.length === 2) {
      const yIdx = yi >= 0 ? yi : 1;
      y = +nums[yIdx]; d = +nums[1 - yIdx];
      if (!m) return null;
    } else if (m) {
      if (yi >= 0) y = +nums[0]; else return null;
    } else y = +nums[0];
  }
  if (!Number.isFinite(y)) return null;
  if (bce) { if (y <= 0) return null; y = 1 - y; }
  if (m != null && (m < 1 || m > 12)) return null;
  if (d != null) {
    if (m == null) return null;
    const max = [31, (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
    if (d < 1 || d > max) return null;
  }
  return { y, ...(m ? { m } : {}), ...(d ? { d } : {}) };
}

function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
