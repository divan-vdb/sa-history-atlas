// People widget (owner, 8 Dec 2026): a second corner button under Categories that lists every person in the atlas
// (public figures and persons of interest) in the order they first appear on the timeline: their first event on the
// map, or their birth if no event of theirs is on the map yet. A "today" line marks the date the viewer is on; the
// list scrolls there when it opens, and nothing moves by itself afterwards (D19). Choosing a name opens the profile;
// the date button moves the timeline to the moment the person first appears.
import { t, tr } from './i18n.js';
import { escapeHtml as esc } from './map.js';
import { sideOfPerson } from './sides.js';
import { dateStartT, dateEndT } from './time.js';

let root, btn, pop, list, people = [], ctx, query = '', filter = 'all';

const yearOf = (s) => (s ? s.replace(/^-/, '−').split('-')[0] : '');

/**
 * @param {HTMLElement} stage
 * @param {object} c { people: Map, appearances: () => record[], getT: () => number, onOpen(id), onGoTo(id, t) }
 */
export function initPeopleWidget(stage, c) {
  ctx = c;
  root = document.createElement('div');
  root.className = 'ppl-widget';
  root.innerHTML = `<button type="button" class="pw-btn" aria-expanded="false" aria-controls="pw-pop"><span class="pw-ico" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="15" height="15"><path fill="currentColor" d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm7.5 0a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM1 20c0-3.6 3.6-6 8-6s8 2.4 8 6v1H1v-1zm17.2 1v-1c0-2-0.8-3.7-2.2-4.9 3.6.1 7 2 7 4.9v1h-4.8z"/></svg></span><span class="pw-lab"></span></button>
    <div class="pw-pop" id="pw-pop" hidden role="dialog">
      <div class="pw-head"><b class="pw-title"></b><button type="button" class="icon-btn" data-pw="close">×</button></div>
      <div class="pw-tools"><input type="search" class="pw-search" autocomplete="off">
        <div class="pw-tabs" role="tablist"><button type="button" data-pw-f="all" role="tab"></button><button type="button" data-pw-f="alive" role="tab"></button><button type="button" data-pw-f="so-far" role="tab"></button></div></div>
      <ol class="pw-list"></ol><p class="pw-foot"></p></div>`;
  btn = root.querySelector('.pw-btn'); pop = root.querySelector('.pw-pop'); list = root.querySelector('.pw-list');
  btn.addEventListener('click', () => toggle());
  root.querySelector('.pw-search').addEventListener('input', (e) => { query = e.target.value.trim().toLowerCase(); renderList(false); });
  pop.addEventListener('click', (e) => {
    if (e.target.closest('[data-pw="close"]')) { toggle(false); btn.focus(); return; }
    const f = e.target.closest('[data-pw-f]')?.dataset.pwF;
    if (f) { filter = f; renderList(true); return; }
    const go = e.target.closest('[data-pw-go]');
    if (go) { const p = people.find(x => x.id === go.dataset.pwGo); if (p) ctx.onGoTo(p.id, p.firstT, p.firstEvent); return; }
    const open = e.target.closest('[data-pw-open]');
    if (open) ctx.onOpen(open.dataset.pwOpen);
  });
  document.addEventListener('pointerdown', (e) => { if (!pop.hidden && !root.contains(e.target)) toggle(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pop.hidden) { toggle(false); btn.focus(); } });
  stage.append(root);
  rebuild();
  render();
}

/** Work out each person's first appearance (call again when the records change). */
export function rebuild() {
  const first = new Map();
  for (const a of ctx.appearances()) {
    const s = dateStartT(a.start);
    const cur = first.get(a.person);
    if (!cur || s < cur.t) first.set(a.person, { t: s, event: a.event ?? a.id, title: a, start: a.start });
  }
  people = [...ctx.people.values()].map(p => {
    const f = first.get(p.id);
    const born = p.born?.date ? dateStartT(p.born.date) : null;
    const died = p.died?.date ? dateEndT(p.died.date) : (p.end ? dateEndT(p.end) : null);
    const startT = dateStartT(p.start);
    const firstT = f ? f.t : startT;
    return { id: p.id, rec: p, firstT, firstStart: f ? f.start : p.start, firstEvent: f?.event ?? null, firstTitle: f?.title ?? null,
      born, died, startT, byBirth: !f };
  }).sort((a, b) => a.firstT - b.firstT || a.rec.title.localeCompare(b.rec.title));
}

export function toggle(force) {
  const open = force ?? pop.hidden;
  pop.hidden = !open;
  root.classList.toggle('open', open);
  btn.setAttribute('aria-expanded', String(open));
  if (open) renderList(true);
}

/** Button label; the list too when it is open (called after every change of date or language). */
export function render() {
  if (!root) return;
  const now = ctx.getT();
  const shown = people.filter(p => p.firstT <= now).length;
  root.querySelector('.pw-lab').textContent = t('pplw.button', { n: shown, m: people.length });
  if (!pop.hidden) renderList(false);
}

function lifeLine(p) {
  const b = p.rec.born?.date ?? (p.rec.date_precision !== 'approx' ? p.rec.start : null);
  const d = p.rec.died?.date ?? p.rec.end;
  if (!b && !d) return '';
  return `${b ? yearOf(b) : '?'}–${d ? yearOf(d) : ''}`;
}

function renderList(scroll) {
  const now = ctx.getT();
  root.querySelector('.pw-title').textContent = t('pplw.title');
  const search = root.querySelector('.pw-search');
  search.placeholder = t('pplw.search'); search.setAttribute('aria-label', t('pplw.search'));
  for (const b of root.querySelectorAll('[data-pw-f]')) { b.textContent = t(`pplw.f_${b.dataset.pwF.replace('-', '_')}`); b.setAttribute('aria-selected', String(b.dataset.pwF === filter)); }
  root.querySelector('[data-pw="close"]').setAttribute('aria-label', t('nav.close'));
  const alive = (p) => (p.born ?? p.startT) <= now && (p.died == null || p.died >= now);
  let rows = people;
  if (filter === 'alive') rows = rows.filter(alive);
  if (filter === 'so-far') rows = rows.filter(p => p.firstT <= now);
  if (query) rows = rows.filter(p => `${p.rec.title} ${tr(p.rec, 'title')}`.toLowerCase().includes(query));
  let html = '', marked = false;
  for (const p of rows) {
    if (!marked && p.firstT > now) { html += `<li class="pw-now" aria-hidden="true"><span>${esc(t('pplw.now'))}</span></li>`; marked = true; }
    const state = p.firstT > now ? 'later' : alive(p) ? 'alive' : 'past';
    const how = p.byBirth ? t('pplw.born') : tr(p.firstTitle, 'title').split(': ').slice(1).join(': ') || t('pplw.first_event');
    html += `<li class="pw-row pw-${state}">
      <button type="button" class="pw-year" data-pw-go="${p.id}" title="${esc(t('pplw.goto'))}">${esc(yearOf(p.firstStart))}</button>
      <button type="button" class="pw-name" data-pw-open="${p.id}"><span class="pw-n${sideOfPerson(p.id) ? ` side-${sideOfPerson(p.id)}` : ''}">${esc(tr(p.rec, 'title'))}</span>
        <span class="pw-sub">${esc(lifeLine(p))}${lifeLine(p) ? ' · ' : ''}${esc(how)}</span></button></li>`;
  }
  if (!marked && !query && filter === 'all') html += `<li class="pw-now" aria-hidden="true"><span>${esc(t('pplw.now'))}</span></li>`;
  list.innerHTML = html || `<li class="pw-empty">${esc(t('pplw.none'))}</li>`;
  root.querySelector('.pw-foot').textContent = t('pplw.foot');
  if (scroll) {
    const mark = list.querySelector('.pw-now');
    if (mark) list.scrollTop = Math.max(0, mark.offsetTop - list.clientHeight / 2);
  }
}

