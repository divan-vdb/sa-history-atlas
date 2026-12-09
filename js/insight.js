// Insight box (owner, 4 Dec 2026): a second box on the map itself, like the Laingsburg depth gauge, for the
// marker the viewer has opened. It gives the facts at a glance: when and where, the key figures, the two
// sides of a battle, a site's life story, a person's dates, an image with its credit, the storyline the
// record belongs to and its closest connections. It shows only what the record already holds and cites.
import { t, tr, getLang, fmtDate, fmtRange } from './i18n.js';
import { CAT_COLOR } from './config.js';
import { CAT_ICON, KIND_ICON, svg } from './icons.js';
import { escapeHtml as esc } from './map.js';
import { sideOfText, SIDE_COLOR } from './sides.js';
import { pitProfile } from './profile.js';

let box, helpers = {};

/** @param {HTMLElement} stage  @param {object} h { getRecord, storiesFor, linksTo, getMedia, onOpen, onStory } */
export function initInsight(stage, h) {
  helpers = h;
  box = document.createElement('aside');
  box.className = 'insight'; box.hidden = true; box.setAttribute('aria-label', '');
  box.addEventListener('click', (e) => {
    const a = e.target.closest('[data-in]'); if (!a) return;
    if (a.dataset.in === 'close') hide();
    if (a.dataset.in === 'open') helpers.onOpen?.(a.dataset.id);
    if (a.dataset.in === 'story') helpers.onStory?.(a.dataset.id);
    if (a.dataset.in === 'fold') box.classList.toggle('folded');
  });
  stage.append(box);
}

export function hide() { if (box) { box.hidden = true; box.innerHTML = ''; } }

const tt = (key, fb) => { const v = t(key); return v === key ? fb : v; };
// the first sentence, not fooled by abbreviations such as "Est." or "c."
const first = (s) => { const m = (s ?? '').match(/^.{24,}?[.;](?=\s+[A-Z(])/); return (m ? m[0] : (s ?? '')).replace(/[.;]$/, ''); };
const row = (k, v, extra = '') => v ? `<div class="in-row${extra}"><dt>${esc(k)}</dt><dd>${v}</dd></div>` : '';

/** What the record can say at a glance; empty when it has nothing beyond its title and date. */
function glance(rec) {
  const af = getLang() === 'af', L = (o, k) => (af && o[`${k}_af`]) ? o[`${k}_af`] : o[k];
  const rows = [];
  if (rec.battle?.sides?.length) {
    for (const s of rec.battle.sides) {
      const sd = sideOfText(s.name);
      rows.push(`<div class="in-side${sd ? ` side-${sd}` : ''}" style="--s:${esc(sd ? SIDE_COLOR[sd] : (s.colour ?? '#c9a24a'))}"><b>${esc(L(s, 'name'))}</b>
        ${s.commanders ? `<span>${esc(L(s, 'commanders'))}</span>` : ''}
        ${s.strength ? `<span><i>${esc(t('insight.strength'))}</i> ${esc(L(s, 'strength'))}</span>` : ''}
        ${s.losses ? `<span><i>${esc(t('insight.losses'))}</i> ${esc(L(s, 'losses'))}</span>` : ''}</div>`);
    }
    if (rec.battle.duration) rows.push(row(t('insight.duration'), esc(first(L(rec.battle.duration, 'text')))));
    if (rec.battle.weather) rows.push(row(t('insight.weather'), esc(first(L(rec.battle.weather, 'text')))));
  }
  for (const f of (rec.figures ?? []).slice(0, 4)) {
    const est = f.status === 'contested' || /^est\.|^geskat|^geraam/.test(L(f, 'value') ?? '');
    rows.push(row(L(f, 'label'), `${esc(L(f, 'value'))}${est ? ` <span class="in-est">${esc(t('insight.est'))}</span>` : f.status === 'single-source' ? ` <span class="in-one">${esc(t('insight.one_source'))}</span>` : ''}`));
  }
  if (rec.kind === 'person') {
    if (rec.born) rows.push(row(t('insight.born'), esc([fmtDate(rec.born.date, rec.born.date?.length > 7 ? 'day' : 'year'), L(rec.born, 'place')].filter(Boolean).join(', '))));
    if (rec.died) rows.push(row(t('insight.died'), esc([fmtDate(rec.died.date, rec.died.date?.length > 7 ? 'day' : 'year'), L(rec.died, 'place')].filter(Boolean).join(', '))));
  }
  if (rec.kind === 'site') {
    for (const ph of (rec.phases ?? []).slice(0, 4)) rows.push(row(tt(`insight.phase_${ph.type}`, ph.type), esc(fmtRange(ph.date, ph.date_to, ph.precision))));
    if (rec.heritage?.declared) rows.push(row(t('insight.heritage'), esc(fmtDate(rec.heritage.declared, rec.heritage.declared.length > 7 ? 'day' : rec.heritage.declared.length > 4 ? 'month' : 'year'))));
    if (rec.status_today?.state) rows.push(row(t('insight.today'), esc(tt(`insight.state_${rec.status_today.state}`, rec.status_today.state))));
  }
  if (rec.law_ref) rows.push(row(t('insight.law'), esc(rec.law_ref)));
  if (rec.voyage?.vessels?.length) rows.push(row(t('insight.ships'), esc(rec.voyage.vessels.map(v => v.name).join(', '))));
  return rows.filter(Boolean);
}

/** Open the insight box for a record. Records with a flood gauge, and minor records with nothing to add, get none. */
export function showRecord(rec) {
  if (!box || !rec || rec.water || rec.kind === 'appearance') { hide(); return; }
  const rows = glance(rec);
  const media = rec.kind === 'person' ? null : helpers.getMedia?.(rec.id);
  const stories = helpers.storiesFor?.(rec.id) ?? [];
  const links = [...(rec.links ?? []).map(l => l.to), ...(helpers.linksTo?.(rec.id) ?? []).map(l => l.from)]
    .filter((v, i, a) => v && a.indexOf(v) === i).map(id => helpers.getRecord?.(id)).filter(Boolean).slice(0, 3);
  if (!rows.length && !media && !stories.length && (rec.prominence ?? 0) < 3) { hide(); return; }
  const cat = rec.cats?.[0], color = CAT_COLOR[cat] ?? '#c9a24a';
  const where = first(tr(rec, 'loc_note') ?? rec.loc?.note ?? '');
  const when = rec.kind === 'person' ? fmtRange(rec.start, rec.end, rec.date_precision) : fmtRange(rec.start, rec.end, rec.date_precision);
  const ndiff = rec.discrepancies?.length ?? 0;
  box.style.setProperty('--c', color);
  box.classList.toggle('folded', matchMedia('(max-width: 760px)').matches); // on phones it opens folded, over the map
  box.innerHTML = `<header>
      <span class="in-emblem">${svg(rec.kind === 'person' ? KIND_ICON.person : (CAT_ICON[cat] ?? ''), 18)}</span>
      <span class="in-head"><span class="in-k">${esc(t('insight.kicker'))} · ${esc(t(`cats.${cat}`))}</span><b>${esc(tr(rec, 'title'))}</b><span class="in-when">${esc(when)}</span></span>
      <button type="button" class="in-fold" data-in="fold" aria-label="${esc(t('insight.fold'))}" title="${esc(t('insight.fold'))}">–</button>
      <button type="button" class="in-x" data-in="close" aria-label="${esc(t('nav.close'))}">×</button></header>
    <div class="in-body">
      ${media?.link_only ? `<p class="in-photo-link"><a href="${esc(media.page)}" target="_blank" rel="noopener">${esc(t('panel.photo_elsewhere', { site: media.site || '' }))} ↗</a></p>` : ''}
      ${media?.thumb ? `<figure class="in-img"><img src="${esc(media.thumb)}" alt="" loading="lazy"><figcaption>${esc(t('panel.image'))}: <a href="${esc(media.page)}" target="_blank" rel="noopener">${esc(media.author || t('panel.unknown_author'))}</a>, ${esc(media.licence ?? '')}</figcaption></figure>` : ''}
      ${where ? `<p class="in-where">${svg(CAT_ICON.landmarks, 12)} ${esc(where)}</p>` : ''}
      ${pitProfile(rec)}
      ${rows.length ? `<dl class="in-grid">${rows.join('')}</dl>` : ''}
      ${ndiff ? `<p class="in-differ">${esc(t('insight.differ', { n: ndiff }))}</p>` : ''}
      ${stories.map(st => `<button type="button" class="in-story" data-in="story" data-id="${esc(st.id)}"><span>${esc(t('story.follow'))}</span><b>${esc(getLang() === 'af' ? st.title_af : st.title)}</b></button>`).join('')}
      ${links.length ? `<p class="in-links-h">${esc(t('insight.connected'))}</p><ul class="in-links">${links.map(r => `<li><button type="button" data-in="open" data-id="${esc(r.id)}">${esc(tr(r, 'title'))}</button></li>`).join('')}</ul>` : ''}
      <p class="in-foot">${esc(t(`status.${rec.status}`))} · ${esc(t('insight.n_sources', { n: rec.sources?.length ?? 0 }))} · ${esc(t('insight.more'))}</p>
    </div>`;
  box.hidden = false;
}

/** A point of interest gets the box only when it has a picture or facts to show. */
export function showPoi(p) {
  if (!box || !p) { hide(); return; }
  const af = getLang() === 'af';
  const img = p.thumb && !p.human ? p.thumb : null;
  const facts = (p.facts ?? []).slice(0, 2);
  if (!img && !facts.length) { hide(); return; }
  box.style.setProperty('--c', '#5aa9e6');
  box.classList.toggle('folded', matchMedia('(max-width: 760px)').matches);
  box.innerHTML = `<header>
      <span class="in-emblem">${svg(CAT_ICON[p.cat] ?? CAT_ICON.landmarks, 18)}</span>
      <span class="in-head"><span class="in-k">${esc(t('insight.kicker'))} · ${esc(tt(`poi_kinds.${p.kind}`, t('poi.kicker')))}</span><b>${esc(af && p.name_af ? p.name_af : p.name)}</b>${p.year ? `<span class="in-when">${esc(String(p.year))}</span>` : ''}</span>
      <button type="button" class="in-fold" data-in="fold" aria-label="${esc(t('insight.fold'))}">–</button>
      <button type="button" class="in-x" data-in="close" aria-label="${esc(t('nav.close'))}">×</button></header>
    <div class="in-body">
      ${img ? `<figure class="in-img"><img src="${esc(img)}" alt="" loading="lazy"><figcaption>${esc(t('panel.image'))}: <a href="${esc(p.img_page)}" target="_blank" rel="noopener">${esc(p.img_author || t('panel.unknown_author'))}</a>, ${esc(p.img_licence || '')}</figcaption></figure>` : ''}
      ${facts.map(f => `<p class="in-fact"><b>${esc(t('panel.did_you_know'))}</b> ${esc(af ? (f.text_af ?? f.text) : f.text)}</p>`).join('')}
      <p class="in-foot">${esc(t('poi.badge'))}</p>
    </div>`;
  box.hidden = false;
}
