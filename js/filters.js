// Layers & filters drawer: 16 category layers, display mode, people, modern reference layers, map key.
import { t } from './i18n.js';
import { CATEGORIES } from './config.js';
import { CAT_ICON, svg } from './icons.js';
import { escapeHtml as esc } from './map.js';

let el, state, onChange;

export function initFilters(panelEl, appState, changed) {
  el = panelEl; state = appState; onChange = changed;
  el.addEventListener('change', (e) => {
    const input = e.target;
    if (input.name === 'cat') {
      input.checked ? state.cats.add(input.value) : state.cats.delete(input.value);
    } else if (input.name === 'mode') state.mode = input.value;
    else if (input.name === 'people') state.showPeople = input.checked;
    else if (input.name === 'ref') state.ref[input.value] = input.checked;
    onChange();
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    if (b.dataset.action === 'all') CATEGORIES.forEach(c => state.cats.add(c.id));
    if (b.dataset.action === 'none') state.cats.clear();
    if (b.dataset.action === 'close') { toggle(false); return; }
    render(); onChange();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !el.hidden) toggle(false); });
  render();
}

export function toggle(force) {
  const open = force ?? el.hidden;
  el.hidden = !open;
  document.body.classList.toggle('filters-open', open);
  document.getElementById('btn-filters')?.setAttribute('aria-expanded', String(open));
  if (open) el.querySelector('h2')?.focus({ preventScroll: true });
}

export function setCount(n) {
  const c = el?.querySelector('#filter-count');
  if (c) c.textContent = t('filters.counts', { n });
}

export function render() {
  const cats = CATEGORIES.map(c => `
    <li><label class="check"><input type="checkbox" name="cat" value="${c.id}" ${state.cats.has(c.id) ? 'checked' : ''}>
      <span class="swatch" style="--c:${c.color}">${svg(CAT_ICON[c.id] ?? '', 13)}</span>${esc(t(`cats.${c.id}`))}</label></li>`).join('');
  const radio = (v) => `<label class="check"><input type="radio" name="mode" value="${v}" ${state.mode === v ? 'checked' : ''}>${esc(t(`filters.mode_${v}`))}</label>`;
  const ref = (k, key) => `<label class="check"><input type="checkbox" name="ref" value="${k}" ${state.ref[k] ? 'checked' : ''}>${esc(t(key))}</label>`;
  el.innerHTML = `
    <header class="panel-head">
      <h2 id="filters-title" tabindex="-1">${esc(t('filters.title'))}</h2>
      <button type="button" class="icon-btn panel-close" data-action="close" aria-label="${esc(t('nav.close'))}" title="${esc(t('nav.close'))}">×</button>
    </header>
    <div class="panel-body">
      <p class="muted" id="filter-count" aria-live="polite"></p>
      <fieldset><legend>${esc(t('filters.show'))}</legend>${radio('upto')}${radio('period')}
        <label class="check"><input type="checkbox" name="people" ${state.showPeople ? 'checked' : ''}>${esc(t('filters.people'))}</label></fieldset>
      <fieldset><legend>${esc(t('filters.categories'))}
        <span class="legend-actions"><button type="button" class="link-btn" data-action="all">${esc(t('filters.all'))}</button> · <button type="button" class="link-btn" data-action="none">${esc(t('filters.none'))}</button></span></legend>
        <ul class="cat-list">${cats}</ul></fieldset>
      <fieldset><legend>${esc(t('filters.reference'))}</legend>
        ${ref('regions', 'filters.regions')}${ref('catchments', 'filters.catchments')}${ref('poi', 'filters.poi')}${ref('places', 'filters.places')}${ref('borders', 'filters.modern_borders')}${ref('provinces', 'filters.modern_provinces')}${ref('physical', 'filters.physical_labels')}</fieldset>
      <fieldset class="key"><legend>${esc(t('filters.legend'))}</legend>
        <ul class="key-list">
          <li><span class="k k-active"></span>${esc(t('filters.legend_active'))}</li>
          <li><span class="k k-landmark"></span>${esc(t('filters.legend_landmark'))}</li>
          <li><span class="k k-ghost"></span>${esc(t('filters.legend_ghost'))}</li>
          <li><span class="k k-site"></span>${esc(t('filters.legend_site'))}</li>
          <li><span class="k k-scaffold"></span>${esc(t('filters.legend_scaffold'))}</li>
          <li><span class="k k-ruin"></span>${esc(t('filters.legend_ruin'))}</li>
          <li><span class="k k-person"></span>${esc(t('filters.legend_person'))}</li>
          <li><span class="k k-poi"></span>${esc(t('filters.poi'))}</li>
        </ul></fieldset>
    </div>`;
}
