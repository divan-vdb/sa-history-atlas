// Categories widget (owner, 4 Dec 2026): a button in the map's top-left corner that opens and closes a
// pop-up of the main categories, with each category's colour, emblem and how many of its markers are on
// the map at the current date. Ticking a category shows or hides it, the same as in the Layers drawer.
import { t } from './i18n.js';
import { CATEGORIES } from './config.js';
import { CAT_ICON, svg } from './icons.js';
import { escapeHtml as esc } from './map.js';

let root, btn, pop, state, onChange, getCounts;

/** @param {HTMLElement} stage  @param {object} appState  @param {()=>void} changed  @param {()=>Record<string,number>} counts */
export function initCatWidget(stage, appState, changed, counts) {
  state = appState; onChange = changed; getCounts = counts;
  root = document.createElement('div');
  root.className = 'cat-widget';
  root.innerHTML = `<button type="button" class="cw-btn" aria-expanded="false" aria-controls="cw-pop"><span class="cw-dots" aria-hidden="true"></span><span class="cw-lab"></span></button>
    <div class="cw-pop" id="cw-pop" hidden role="dialog"></div>`;
  btn = root.querySelector('.cw-btn'); pop = root.querySelector('.cw-pop');
  btn.addEventListener('click', () => toggle());
  pop.addEventListener('change', (e) => {
    const i = e.target; if (i.name !== 'cw-cat') return;
    i.checked ? state.cats.add(i.value) : state.cats.delete(i.value);
    onChange();
  });
  pop.addEventListener('click', (e) => {
    const a = e.target.closest('[data-cw]')?.dataset.cw; if (!a) return;
    if (a === 'all') CATEGORIES.forEach(c => state.cats.add(c.id));
    if (a === 'none') state.cats.clear();
    if (a === 'only') { state.cats.clear(); state.cats.add(e.target.closest('[data-cat]').dataset.cat); }
    if (a === 'close') { toggle(false); return; }
    onChange();
  });
  document.addEventListener('pointerdown', (e) => { if (!pop.hidden && !root.contains(e.target)) toggle(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pop.hidden) { toggle(false); btn.focus(); } });
  stage.append(root);
  render();
}

export function toggle(force) {
  const open = force ?? pop.hidden;
  pop.hidden = !open;
  root.classList.toggle('open', open);
  btn.setAttribute('aria-expanded', String(open));
  if (open) render();
}

/** Redraw the button label and, when open, the list (called after every change of date, filter or language). */
export function render() {
  if (!root) return;
  const on = CATEGORIES.filter(c => state.cats.has(c.id));
  root.querySelector('.cw-lab').textContent = t('catw.button', { n: on.length, m: CATEGORIES.length });
  root.querySelector('.cw-dots').innerHTML = CATEGORIES.slice(0, 6).map(c => `<i style="--c:${c.color};opacity:${state.cats.has(c.id) ? 1 : 0.25}"></i>`).join('');
  if (pop.hidden) return;
  const n = getCounts?.() ?? {};
  pop.innerHTML = `<div class="cw-head"><b>${esc(t('catw.title'))}</b>
      <span><button type="button" class="link-btn" data-cw="all">${esc(t('filters.all'))}</button> · <button type="button" class="link-btn" data-cw="none">${esc(t('filters.none'))}</button></span>
      <button type="button" class="icon-btn" data-cw="close" aria-label="${esc(t('nav.close'))}">×</button></div>
    <ul class="cw-list">${CATEGORIES.map(c => `<li data-cat="${c.id}" style="--c:${c.color}">
      <label><input type="checkbox" name="cw-cat" value="${c.id}" ${state.cats.has(c.id) ? 'checked' : ''}>
        <span class="cw-swatch">${svg(CAT_ICON[c.id] ?? '', 14)}</span><span class="cw-name">${esc(t(`cats.${c.id}`))}</span>
        <span class="cw-n" title="${esc(t('catw.count_title'))}">${n[c.id] ?? 0}</span></label>
      <button type="button" class="cw-only" data-cw="only" title="${esc(t('catw.only'))}">${esc(t('catw.only_short'))}</button></li>`).join('')}</ul>
    <p class="cw-foot">${esc(t('catw.foot'))}</p>`;
}
