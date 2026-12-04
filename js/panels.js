// The dossier: a cinematic record card (hero, key facts, battle plan, people, sources kept small
// at the foot), the multi-record chooser and the point-of-interest card.
import { t, tr, trx, fmtDate, fmtRange, getLang } from './i18n.js';
import { CAT_COLOR, REPO_URL } from './config.js';
import { CAT_ICON, KIND_ICON, svg } from './icons.js';
import { escapeHtml as esc } from './map.js';

let el, ctx, lastFocus;

/**
 * @param {HTMLElement} panelEl
 * @param {object} context { getRecord, getSource, getMedia, backlinks, onClose, onOpen, goToDate, flyTo, permalink, onBattle, sfx }
 */
export function initPanels(panelEl, context) {
  el = panelEl; ctx = context;
  el.addEventListener('click', (e) => {
    const a = e.target.closest('[data-open]');
    if (a) { e.preventDefault(); ctx.onOpen(a.dataset.open); return; }
    const btn = e.target.closest('[data-action]');
    const act = btn?.dataset.action;
    if (!act) return;
    const rec = ctx.getRecord(el.dataset.id);
    if (act === 'close') close();
    else if (act === 'goto') ctx.goToDate(rec);
    else if (act === 'fly') ctx.flyTo(rec);
    else if (act === 'copy') copyLink(btn);
    else if (act === 'battle-enter') ctx.onBattle?.(rec, 'enter');
    else if (act === 'battle-leave') ctx.onBattle?.(rec, 'leave');
    else if (act === 'battle-phase') ctx.onBattle?.(rec, 'phase', Number(btn.dataset.n));
  });
  document.addEventListener('keydown', (e) => {
    if (el.hidden || e.target.closest?.('input, select, textarea')) return;
    if (e.key === 'Escape') { close(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const rec = ctx.getRecord(el.dataset.id);
    if (!rec) return;
    if (e.key === 'g' && rec.kind !== 'person') ctx.goToDate(rec);
    else if (e.key === 'm' && rec.loc) ctx.flyTo(rec);
    else if (e.key === 'b' && rec.battle) ctx.onBattle?.(rec, 'enter');
  });
}

export function isOpen() { return !el.hidden; }
export function currentId() { return el.hidden ? null : el.dataset.id || null; }

function show(html, id = '') {
  if (el.hidden) lastFocus = document.activeElement;
  el.dataset.id = id;
  el.innerHTML = html;
  el.hidden = false;
  el.scrollTop = 0;
  document.body.classList.add('panel-open');
  el.querySelector('h2')?.focus({ preventScroll: true });
  ctx.sfx?.('open');
}

export function close() {
  if (el.hidden) return;
  el.hidden = true;
  el.dataset.id = '';
  document.body.classList.remove('panel-open');
  ctx.onClose?.();
  ctx.sfx?.('close');
  lastFocus?.focus?.({ preventScroll: true });
}

async function copyLink(btn) {
  try { await navigator.clipboard.writeText(ctx.permalink(el.dataset.id)); btn.querySelector('.lbl').textContent = t('panel.link_copied'); }
  catch { prompt(t('panel.copy_link'), ctx.permalink(el.dataset.id)); }
}

/** Set which battle phase is highlighted in the open dossier. */
export function markPhase(n) {
  el?.querySelectorAll('.battle-steps li').forEach(li => li.classList.toggle('on', Number(li.dataset.n) === n));
  const leave = el?.querySelector('[data-action="battle-leave"]');
  const enter = el?.querySelector('[data-action="battle-enter"]');
  if (leave && enter) { leave.hidden = !n; enter.hidden = !!n; }
}

// ---------------------------------------------------------------- helpers
const closeBtn = () => `<button type="button" class="icon-btn panel-close" data-action="close" aria-label="${esc(t('nav.close'))}" title="${esc(t('nav.close'))} (Esc)">×</button>`;
const iconFor = (rec) => (rec.kind === 'person' || rec.kind === 'appearance') ? KIND_ICON.person : (CAT_ICON[rec.cats?.[0]] ?? KIND_ICON.site);

/** Plain-language status for the header: no "contested" label; estimates are marked as estimates. */
function statusChip(status) {
  const k = { verified: 'verified', contested: 'estimated', 'single-source': 'checking', claim: 'claim' }[status] ?? 'checking';
  return `<span class="status-chip s-${k}" title="${esc(t(`status_ui.${k}_title`))}">${esc(t(`status_ui.${k}`))}</span>`;
}
const estTag = (status) => (status === 'contested' || status === 'single-source')
  ? `<abbr class="est" title="${esc(t('panel.est_title'))}">${esc(t('panel.est'))}</abbr>` : '';

function catChips(rec) {
  return (rec.cats ?? []).map(c => `<span class="cat-chip" style="--c:${CAT_COLOR[c]}">${svg(CAT_ICON[c] ?? '', 14)}${esc(t(`cats.${c}`))}</span>`).join('');
}
function link(id) {
  const r = ctx.getRecord(id);
  if (!r) return `<span class="muted" title="${esc(t('panel.unknown_record'))}">${esc(id)}</span>`;
  return `<a href="#${esc(id)}" data-open="${esc(id)}">${esc(tr(r, 'title'))}</a>`;
}
function relItem(id) {
  const r = ctx.getRecord(id);
  if (!r) return '';
  const when = r.kind === 'person' ? fmtRange(r.born?.date ?? r.start, r.died?.date ?? r.end, 'year') : r.kind === 'site' ? '' : fmtRange(r.start, r.end, r.date_precision);
  return `<li><a href="#${esc(id)}" data-open="${esc(id)}" style="--c:${CAT_COLOR[r.cats?.[0]] ?? '#c9a24a'}">${svg(iconFor(r), 18)}<span>${esc(tr(r, 'title'))}</span><span class="muted" style="margin-left:auto;font-size:14px">${esc(when)}</span></a></li>`;
}

/** Numbered citations: record.sources first, then any other source ids used in the card. */
function makeCiter(rec) {
  const order = [];
  const num = new Map();
  const add = (id) => { if (!num.has(id)) { order.push(id); num.set(id, order.length); } };
  (rec.sources ?? []).forEach(add);
  const cite = (ids = []) => {
    ids.forEach(add);
    if (!ids.length) return '';
    return `<sup class="cite">${ids.map(id => `<a href="#src-${num.get(id)}" data-cite="${num.get(id)}" title="${esc(ctx.getSource(id)?.title ?? id)}">${num.get(id)}</a>`).join(',')}</sup>`;
  };
  return { cite, order };
}

function sourcesList(order) {
  return order.map((id, i) => {
    const s = ctx.getSource(id);
    if (!s) return `<li id="src-${i + 1}">${esc(id)}</li>`;
    const by = [s.author, s.publisher].filter(Boolean).map(esc).join(', ');
    return `<li id="src-${i + 1}"><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>
      <span class="src-meta">${by}${s.date ? `, ${esc(s.date)}` : ''}<span class="tier tier-${s.tier}" title="${esc(t(`source_types.${s.type}`))}">${esc(t('panel.tier', { t: s.tier }))}</span></span></li>`;
  }).join('');
}

function fieldLabel(rec, d) {
  if (getLang() === 'af' && d.field_af) return d.field_af;
  const f = d.field;
  let m;
  if ((m = f.match(/^figures\[(\d+)\]$/)) && rec.figures?.[+m[1]]) return trx(rec.figures[+m[1]], 'label');
  if ((m = f.match(/^phases\[(\d+)\]\.date$/)) && rec.phases?.[+m[1]]) return `${t(`phases.${rec.phases[+m[1]].type}`)}: ${t('panel.date').toLowerCase()}`;
  if (f === 'start' || f === 'end' || f === 'start/end') return t(f === 'start/end' ? 'panel.dates' : 'panel.date');
  if (f === 'loc') return t('panel.location_precision');
  if ((m = f.match(/^(born|died|buried)\.(place|date)$/))) return `${t(`panel.${m[1]}`)}: ${t(`panel.${m[2]}`).toLowerCase()}`;
  return f;
}

function reportUrl(rec) {
  const title = t('report.issue_title', { title: rec.title, id: rec.id });
  const body = t('report.issue_body', { id: rec.id, title: tr(rec, 'title'), url: ctx.permalink(rec.id) });
  return `${REPO_URL}/issues/new?labels=correction&title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}

const sec = (icon, title, body, cls = '') => `<section class="sec ${cls}"><h3>${icon ? svg(icon, 16) : ''}${esc(title)}</h3>${body}</section>`;
const kf = (label, value, wide = false) => `<div class="kf${wide ? ' wide' : ''}"><dt>${esc(label)}</dt><dd>${value}</dd></div>`;

function hero(rec, { sub = '', alts = '', media = null, extra = '' } = {}) {
  const color = CAT_COLOR[rec.cats?.[0]] ?? '#c9a24a';
  const kind = t(`kinds.${rec.kind}`);
  const cat = rec.cats?.[0] ? t(`cats.${rec.cats[0]}`) : '';
  const img = media?.thumb ? `<div class="hero-img" style="background-image:url('${esc(media.thumb)}')" role="img" aria-label="${esc(media.alt ?? '')}"></div>` : '';
  const credit = media?.thumb ? `<div class="hero-credit">${esc(t('panel.image'))}: <a href="${esc(media.page)}" target="_blank" rel="noopener">${esc(media.author || t('panel.unknown_author'))}</a>, ${esc(media.licence || '')}</div>` : '';
  return `<header class="dossier-hero" style="--c:${color}">${img}
    <svg class="hero-pattern" viewBox="0 0 24 24" aria-hidden="true"><path d="${iconFor(rec)}" fill="currentColor"/></svg>${credit}
    <div class="hero-emblem">${svg(iconFor(rec), 26)}</div>
    <div class="hero-kicker">${esc(kind)}${cat && rec.kind !== 'person' ? ` · ${esc(cat)}` : ''}</div>
    <h2 class="hero-title" id="panel-title" tabindex="-1">${esc(tr(rec, 'title'))}</h2>
    ${sub ? `<div class="hero-sub">${sub}</div>` : ''}${alts}${extra}
    ${closeBtn()}
  </header>`;
}

function promptBar(rec, extra = '') {
  const p = (act, key, label, primary = false) => `<button type="button" class="prompt${primary ? ' primary' : ''}" data-action="${act}">${key ? `<span class="keycap">${key}</span>` : ''}<span class="lbl">${esc(label)}</span></button>`;
  return `<div class="prompt-bar">${extra}
    ${rec.kind !== 'person' ? p('goto', 'G', t('panel.go_to_date')) : ''}
    ${rec.loc ? p('fly', 'M', t('panel.fly_to')) : ''}
    ${p('copy', '', t('panel.copy_link'))}
    <a class="prompt" href="${esc(reportUrl(rec))}" target="_blank" rel="noopener"><span class="lbl">${esc(t('panel.report_error'))} ↗</span></a>
  </div>`;
}

// ---------------------------------------------------------------- battle plan
function battlePlan(rec, cite) {
  const b = rec.battle;
  const sides = b.sides.map(s => `<div class="force" style="--fc:${s.colour}">
      <h4>${esc(trx(s, 'name'))}</h4>
      <dl>
        <dt>${esc(t('battle.commanders'))}</dt><dd>${esc(trx(s, 'commanders'))}</dd>
        <dt>${esc(t('battle.strength'))}</dt><dd class="big">${esc(trx(s, 'strength'))}</dd>
        <dt>${esc(t('battle.losses'))}</dt><dd class="big">${esc(trx(s, 'losses'))}</dd>
        <dt>${esc(t('battle.position'))}</dt><dd>${esc(trx(s, 'position'))}${cite(s.src)}</dd>
      </dl></div>`);
  const versus = sides.length === 2 ? `<div class="versus">${sides[0]}<div class="vs"><span>${esc(t('battle.vs'))}</span></div>${sides[1]}</div>` : `<div class="stat-grid">${sides.join('')}</div>`;
  const fact = (k) => b[k] ? kf(t(`battle.${k}`), `${esc(trx(b[k], 'text'))}${cite(b[k].src)}`, k === 'terrain' || k === 'weather') : '';
  const steps = b.phases.map(ph => `<li data-n="${ph.n}"><span class="num"><b>${ph.n}</b></span>
      <button type="button" class="step-btn" data-action="battle-phase" data-n="${ph.n}" aria-label="${esc(t('battle.show_phase', { n: ph.n }))}">
        <div class="when">${esc(trx(ph, 'time'))}</div><div class="what">${esc(trx(ph, 'title'))}</div>
        <div class="story">${esc(trx(ph, 'text'))}${cite(ph.src)}</div></button></li>`).join('');
  return [
    sec(CAT_ICON.wars, t('battle.plan'), `
      <div class="battle-cta">
        <button type="button" class="btn btn-primary" data-action="battle-enter"><span class="keycap" style="border-color:#1a1209">B</span>${esc(t('battle.enter'))}</button>
        <button type="button" class="btn" data-action="battle-leave" hidden>${esc(t('battle.leave'))}</button>
      </div>
      <div style="margin-top:14px">${versus}</div>
      <dl class="keyfacts">${fact('time_of_day')}${fact('duration')}${fact('weather')}${fact('terrain')}</dl>`),
    sec(CAT_ICON.claims, t('battle.why'), `<p class="detail" style="margin:0">${esc(trx(b.cause, 'text'))}${cite(b.cause.src)}</p>`),
    sec(CAT_ICON['culture-faith'], t('battle.talks'), `<p class="detail" style="margin:0">${esc(trx(b.negotiations, 'text'))}${cite(b.negotiations.src)}</p>`),
    sec(CAT_ICON.exploration, t('battle.unfolded'), `<ol class="battle-steps">${steps}</ol><p class="schematic-note">${esc(trx(b, 'note'))}</p>`),
  ].join('');
}

// ---------------------------------------------------------------- record card
export function openRecord(rec) {
  if (!rec) return;
  const { cite, order } = makeCiter(rec);
  const lang = getLang();
  const parts = [];

  // hero subtitle: when and where
  const when = rec.kind === 'person' ? fmtRange(rec.born?.date ?? rec.start, rec.died?.date ?? rec.end, rec.date_precision)
    : (rec.kind === 'site' || rec.kind === 'place') ? '' : fmtRange(rec.start, rec.end, rec.date_precision);
  const where = rec.kind === 'appearance' ? tr(rec, 'place_label') || '' : (tr(rec, 'loc_note') || '').split(/[;(]/)[0].replace(/\.$/, '');
  const sub = [when, where].filter(Boolean).map(esc).join(' · ');
  const title = tr(rec, 'title');
  const altList = [...new Set([...(rec.alt_titles ?? []), ...(lang === 'af' ? [rec.title] : [])])].filter(a => a !== title);
  const alts = altList.length ? `<div class="hero-alt">${esc(t('panel.alt_titles'))}: ${altList.map(esc).join(' · ')}</div>` : '';
  const media = rec.kind === 'person' || rec.kind === 'appearance' ? null : ctx.getMedia?.(rec.id);

  // key facts
  const facts = [];
  if (rec.kind === 'person') {
    for (const k of ['born', 'died', 'buried']) if (rec[k]) facts.push(kf(t(`panel.${k}`), `${rec[k].date ? esc(fmtDate(rec[k].date, 'day')) + '<br>' : ''}<span class="muted">${esc(trx(rec[k], 'place'))}</span>`));
  } else if (rec.kind !== 'site' && rec.kind !== 'place') {
    facts.push(kf(t(rec.end && rec.end !== rec.start ? 'panel.dates' : 'panel.date'), esc(fmtRange(rec.start, rec.end, rec.date_precision))));
  }
  if (rec.kind === 'appearance') {
    const person = ctx.getRecord(rec.person);
    facts.unshift(kf(t('kinds.person'), person ? link(person.id) : esc(rec.person)));
    facts.push(kf(t('panel.activity'), esc(tr(rec, 'activity'))));
    if (rec.role) facts.push(kf(t('panel.role'), esc(tr(rec, 'role'))));
    if (rec.event) facts.push(kf(t('panel.at_event'), link(rec.event)));
  }
  if (rec.capital) facts.push(kf(t('panel.capital'), esc(lang === 'af' && rec.capital_af ? rec.capital_af : rec.capital)));
  if (rec.law_ref) facts.push(kf(t('panel.law_ref'), esc(rec.law_ref)));
  if (rec.loc) {
    const note = tr(rec, 'loc_note');
    facts.push(kf(t('panel.place'), `${note ? `${esc(note)}<br>` : ''}<span class="muted">${esc(t('panel.precision_label', { p: t(`precision.${rec.loc.precision}`) }))}</span>`, true));
  }
  parts.push(`<dl class="keyfacts">${facts.join('')}</dl>`);
  parts.push(`<div class="chips">${catChips(rec)}</div>`);

  // narrative
  parts.push(`<p class="summary">${esc(tr(rec, 'summary'))}</p>`);
  const detail = tr(rec, 'detail');
  if (detail) parts.push(`<p class="detail">${esc(detail)}</p>`);
  if (rec.anim) parts.push(`<p class="anim-note"><strong>${esc(t('panel.animation'))}</strong> ${esc(trx(rec.anim, 'note'))}</p>`);

  if (rec.battle) parts.push(battlePlan(rec, cite));

  // figures as stat tiles: estimates are marked "est.", source differences live in the footer
  if (rec.figures?.length) {
    parts.push(sec(CAT_ICON.economy, t('panel.figures'), `<div class="stat-grid">${rec.figures.map(f =>
      `<div class="stat"><div class="stat-label">${esc(trx(f, 'label'))}</div><div class="stat-value">${estTag(f.status)}${esc(trx(f, 'value'))}${cite(f.src)}</div>${f.note ? `<div class="stat-note">${esc(trx(f, 'note'))}</div>` : ''}</div>`).join('')}</div>`));
  }

  // person extras
  if (rec.roles?.length) {
    parts.push(sec(CAT_ICON.leaders, t('panel.offices'), `<ul class="plain">${rec.roles.map(r =>
      `<li><strong>${esc(trx(r, 'office'))}</strong>, ${esc(fmtRange(r.from, r.to, 'day'))}${r.note ? `<br><span class="muted">${esc(trx(r, 'note'))}</span>` : ''}${cite(r.src)}</li>`).join('')}</ul>`));
  }
  if (rec.portrait_link) {
    const href = lang === 'af' && rec.portrait_link_af ? rec.portrait_link_af : rec.portrait_link;
    parts.push(`<p style="margin-top:14px"><a class="ext" href="${esc(href)}" target="_blank" rel="noopener">${esc(t('panel.portrait_link'))} ↗</a></p>`);
  }
  if (rec.names_over_time?.length) {
    parts.push(sec(CAT_ICON['borders-symbols'], t('panel.names'), `<ol class="names">${rec.names_over_time.map(n =>
      `<li><strong>${esc(trx(n, 'name'))}</strong> <span class="muted">${esc(fmtRange(n.from, n.to, n.from.length > 4 ? 'day' : 'year'))}${n.to ? '' : ` – ${esc(t('panel.to_present'))}`}</span></li>`).join('')}</ol>`));
  }

  // site extras
  if (rec.kind === 'site') {
    if (rec.phases?.length) {
      parts.push(sec(CAT_ICON.landmarks, t('panel.life_story'), `<ol class="phases">${rec.phases.map(p => {
        const who = [...(p.people ?? []).map(pp => (typeof pp === 'string' ? link(pp) : `${link(pp.id)}${pp.role ? ` <span class="muted">(${esc(trx(pp, 'role'))})</span>` : ''}`)),
          ...(p.attendees ?? []).map(a => `${esc(a.name)}${a.role ? ` <span class="muted">(${esc(trx(a, 'role'))})</span>` : ''}`)];
        return `<li><span class="phase-type phase-${p.type}">${esc(t(`phases.${p.type}`))}</span> <strong>${esc(fmtRange(p.date, p.date_to, p.precision ?? (p.date.length > 7 ? 'day' : p.date.length > 4 ? 'month' : 'year')))}</strong>
          ${p.note ? `<br>${esc(trx(p, 'note'))}` : ''}${cite(p.sources)}${who.length ? `<br><span class="who">${esc(t('panel.who_was_there'))}: ${who.join(', ')}</span>` : ''}</li>`;
      }).join('')}</ol>`));
    }
    const rows = [];
    if (rec.builders?.length) rows.push(kf(t('panel.builders'), `${rec.builders.map(b => `${esc(b.name)} <span class="muted">(${esc(trx(b, 'role'))})</span>`).join('<br>')}${cite(rec.builders_src)}`, true));
    if (rec.status_today) rows.push(kf(t('panel.status_today'), `${esc(t(`site_states.${rec.status_today.state}`))}${rec.status_today.note ? ` · ${esc(trx(rec.status_today, 'note'))}` : ''}${cite(rec.status_today.src)}`));
    if (rec.heritage) rows.push(kf(t('panel.heritage'), `${[rec.heritage.grade && rec.heritage.grade.replace(/^Grade (\w+)$/, (_, g) => t('panel.grade', { g })), rec.heritage.body, rec.heritage.sahris_id && `SAHRIS ${rec.heritage.sahris_id}`].filter(Boolean).map(esc).join(' · ')}${rec.heritage.note ? `<br>${esc(trx(rec.heritage, 'note'))}` : ''}${cite(rec.heritage.src)}`));
    if (rec.dimensions) {
      const d = rec.dimensions;
      const num = new Intl.NumberFormat(lang === 'af' ? 'af' : 'en-GB');
      rows.push(kf(t('panel.dimensions'), `${estTag(d.status)}${d.height_m ? `${esc(t('panel.height'))}: ${num.format(d.height_m)} m` : ''}${d.material ? ` · ${esc(trx(d, 'material'))}` : ''}${cite(d.src)}`));
    }
    if (rec.commemorates?.length) rows.push(kf(t('panel.commemorates'), rec.commemorates.map(link).join('<br>')));
    if (rows.length) parts.push(sec(CAT_ICON.infrastructure, t('panel.the_site'), `<dl class="keyfacts">${rows.join('')}</dl>`));
  }

  if (rec.perspectives?.length) {
    parts.push(sec(CAT_ICON['culture-faith'], t('panel.perspectives'), rec.perspectives.map(p =>
      `<div class="perspective"><h4>${esc(trx(p, 'view'))}</h4><p>${esc(trx(p, 'text'))}${cite(p.src)}</p></div>`).join('')));
  }
  if (rec.field_notes?.length) {
    parts.push(sec(CAT_ICON.discoveries, t('panel.field_notes'), `<ul class="notes">${rec.field_notes.map(n =>
      `<li>${estTag(n.status)}${esc(trx(n, 'text'))}${cite(n.src)}</li>`).join('')}</ul>`));
  }
  if (rec.people?.length) {
    parts.push(sec(KIND_ICON.person, t('panel.who_was_there'), `<ul class="people-list">${rec.people.map(p => {
      const id = typeof p === 'string' ? p : p.id;
      const r = ctx.getRecord(id);
      const role = typeof p === 'object' && p.role ? `<span class="tok-role">${esc(trx(p, 'role'))}</span>` : '';
      const face = `<span class="tok-face">${svg(KIND_ICON.person, 14)}</span>`;
      return r ? `<li><a href="#${esc(id)}" data-open="${esc(id)}">${face}<span><b style="font-weight:600">${esc(tr(r, 'title'))}</b><br>${role}</span></a></li>`
        : `<li><span class="tok">${face}${esc(id)}</span></li>`;
    }).join('')}</ul>`));
  }
  const rel = [...new Set([...(rec.related ?? []), ...(ctx.backlinks?.(rec.id) ?? [])])].filter(id => id !== rec.id);
  if (rel.length) parts.push(sec(CAT_ICON.exploration, t('panel.related'), `<ul class="rel-list">${rel.map(relItem).join('')}</ul>`));

  // sources, differences and status: small, at the foot
  const differ = rec.discrepancies?.length ? `<h5>${esc(t('panel.sources_differ'))}</h5><div class="differ">${rec.discrepancies.map(d =>
    `<div class="differ-item"><div class="differ-field">${esc(fieldLabel(rec, d))}</div><ul>${d.values.map(v => `<li>${esc(trx(v, 'value'))}${cite(v.src)}</li>`).join('')}</ul>${d.note ? `<p>${esc(trx(d, 'note'))}</p>` : ''}</div>`).join('')}</div>` : '';
  const srcHtml = sourcesList(order); // after every cite() call, so the list is complete
  parts.push(`<details class="sources-foot"><summary>${esc(t('panel.sources_notes', { n: order.length }))}</summary>
    <h5>${esc(t('panel.sources'))}</h5><ol class="sources">${srcHtml}</ol>${differ}
    <p class="status-note">${esc(t('panel.status'))}: ${esc(t(`status.${rec.status}`))}. ${esc(t(`status_ui.note_${rec.status}`))}</p>
    ${media?.thumb ? `<p class="status-note">${esc(t('panel.image'))}: <a href="${esc(media.page)}" target="_blank" rel="noopener">${esc(media.file ?? '')}</a>, ${esc(media.author || t('panel.unknown_author'))}, ${esc(media.licence || '')} (Wikimedia Commons)</p>` : ''}
  </details>`);

  const extra = statusChip(rec.status);
  show(`${hero(rec, { sub, alts, media, extra })}<div class="panel-body">${parts.join('')}</div>${promptBar(rec)}`, rec.id);
}

/** Several records at one spot: let the user pick. */
export function openChooser(recs) {
  const items = recs.map(r => {
    const color = CAT_COLOR[r.cats?.[0]] ?? '#c9a24a';
    const name = r.kind === 'appearance' ? `${tr(ctx.getRecord(r.person) ?? r, 'title')}: ${tr(r, 'activity')}` : tr(r, 'title');
    return `<li><a href="#${esc(r.id)}" data-open="${esc(r.id)}" style="--c:${color}">${svg(iconFor(r), 18)}<span>${esc(name)}</span><span class="when">${esc(r.kind === 'site' ? t('kinds.site') : fmtRange(r.start, r.end, r.date_precision))}</span></a></li>`;
  }).join('');
  show(`<header class="panel-head"><div class="panel-kicker">${esc(t('panel.records_here', { n: recs.length }))}</div>
    <h2 tabindex="-1">${esc(t('panel.choose_record'))}</h2>${closeBtn()}</header>
    <div class="panel-body"><ul class="chooser">${items}</ul></div>`);
}

/** A point of interest from Wikidata/Wikipedia (not yet verified for the atlas). */
export function openPoi(p) {
  const lang = getLang();
  const color = '#5aa9e6';
  const extract = (lang === 'af' && p.extract_af) ? p.extract_af : p.extract;
  const wiki = (lang === 'af' && p.url_af) ? p.url_af : p.url;
  const title = (lang === 'af' && p.name_af) ? p.name_af : p.name;
  const img = p.thumb && !p.human ? `<div class="hero-img" style="background-image:url('${esc(p.thumb)}')"></div>` : '';
  const credit = img ? `<div class="hero-credit">${esc(t('panel.image'))}: <a href="${esc(p.img_page)}" target="_blank" rel="noopener">${esc(p.img_author || t('panel.unknown_author'))}</a>, ${esc(p.img_licence || '')}</div>` : '';
  const kindLabel = t(`poi_kinds.${p.kind}`);
  const issue = `${REPO_URL}/issues/new?labels=suggestion&title=${encodeURIComponent(t('poi.issue_title', { name: p.name }))}&body=${encodeURIComponent(t('poi.issue_body', { name: p.name, url: p.url ?? '', qid: p.qid }))}`;
  show(`<header class="dossier-hero" style="--c:${color}">${img}
      <svg class="hero-pattern" viewBox="0 0 24 24" aria-hidden="true"><path d="${CAT_ICON.discoveries}" fill="currentColor"/></svg>${credit}
      <div class="hero-emblem">${svg(CAT_ICON[p.cat] ?? CAT_ICON.discoveries, 26)}</div>
      <div class="hero-kicker">${esc(t('poi.kicker'))} · ${esc(kindLabel)}</div>
      <h2 class="hero-title" tabindex="-1">${esc(title)}</h2>
      ${p.year ? `<div class="hero-sub">${esc(p.year < 0 ? fmtRange(String(p.year), null, 'year') : String(p.year))}</div>` : ''}
      <span class="poi-badge">${esc(t('poi.badge'))}</span>
      ${closeBtn()}
    </header>
    <div class="panel-body">
      ${extract ? `<p class="poi-extract">${esc(extract)}</p>` : `<p class="poi-extract muted">${esc(t('poi.no_summary'))}</p>`}
      <p class="wiki-credit">${esc(t('poi.text_credit'))}${wiki ? ` · <a href="${esc(wiki)}" target="_blank" rel="noopener">${esc(t('poi.read_more'))} ↗</a>` : ''}</p>
      <p class="status-note">${esc(t('poi.note'))}</p>
    </div>
    <div class="prompt-bar"><a class="prompt primary" href="${esc(issue)}" target="_blank" rel="noopener"><span class="lbl">${esc(t('poi.suggest'))} ↗</span></a></div>`, '');
}
