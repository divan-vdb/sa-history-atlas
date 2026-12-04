// Detail drawer (basic dossier), multi-record chooser and the About dialog.
import { t, tr, trx, fmtDate, fmtRange, getLang } from './i18n.js';
import { CAT_COLOR, REPO_URL } from './config.js';
import { escapeHtml as esc } from './map.js';

let el, ctx, lastFocus;

/**
 * @param {HTMLElement} panelEl
 * @param {object} context { getRecord(id), getSource(id), onClose(), onOpen(id), goToDate(rec), flyTo(rec), permalink(id) }
 */
export function initPanels(panelEl, context) {
  el = panelEl; ctx = context;
  el.addEventListener('click', (e) => {
    const a = e.target.closest('[data-open]');
    if (a) { e.preventDefault(); ctx.onOpen(a.dataset.open); return; }
    const act = e.target.closest('[data-action]')?.dataset.action;
    if (!act) return;
    if (act === 'close') close();
    else if (act === 'goto') ctx.goToDate(ctx.getRecord(el.dataset.id));
    else if (act === 'fly') ctx.flyTo(ctx.getRecord(el.dataset.id));
    else if (act === 'copy') copyLink(e.target.closest('button'));
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !el.hidden) close(); });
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
}

export function close() {
  if (el.hidden) return;
  el.hidden = true;
  el.dataset.id = '';
  document.body.classList.remove('panel-open');
  ctx.onClose?.();
  lastFocus?.focus?.({ preventScroll: true });
}

async function copyLink(btn) {
  try { await navigator.clipboard.writeText(ctx.permalink(el.dataset.id)); btn.textContent = t('panel.link_copied'); }
  catch { prompt(t('panel.copy_link'), ctx.permalink(el.dataset.id)); }
}

// ---------------------------------------------------------------- helpers
const head = (rec, kicker) => `
  <header class="panel-head">
    <div class="panel-kicker">${kicker}</div>
    <h2 id="panel-title" tabindex="-1">${esc(tr(rec, 'title'))}</h2>
    <button type="button" class="icon-btn panel-close" data-action="close" aria-label="${esc(t('nav.close'))}" title="${esc(t('nav.close'))}">×</button>
  </header>`;

function catChips(rec) {
  return (rec.cats ?? []).map(c => `<span class="cat-chip" style="--c:${CAT_COLOR[c]}">${esc(t(`cats.${c}`))}</span>`).join('');
}
function statusBadge(status) {
  return `<span class="badge badge-${status}" title="${status === 'single-source' ? esc(t('panel.single_source_note')) : ''}">${esc(t(`status.${status}`))}</span>`;
}
function link(id) {
  const r = ctx.getRecord(id);
  if (!r) return `<span class="muted" title="${esc(t('panel.unknown_record'))}">${esc(id)}</span>`;
  return `<a href="#${esc(id)}" data-open="${esc(id)}">${esc(tr(r, 'title'))}</a>`;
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
  return { cite, order, num };
}

function sourcesList(order) {
  const items = order.map((id, i) => {
    const s = ctx.getSource(id);
    if (!s) return `<li id="src-${i + 1}">${esc(id)}</li>`;
    const by = [s.author, s.publisher].filter(Boolean).map(esc).join(', ');
    return `<li id="src-${i + 1}"><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>
      <span class="src-meta">${by}${s.date ? `, ${esc(s.date)}` : ''}</span>
      <span class="tier tier-${s.tier}" title="${esc(t(`source_types.${s.type}`))}">${esc(t('panel.tier', { t: s.tier }))}</span></li>`;
  }).join('');
  return `<section class="block"><h3>${esc(t('panel.sources'))}</h3><ol class="sources">${items}</ol></section>`;
}

/** Human label for a discrepancy's field: a machine path or a plain-language label. */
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

// ---------------------------------------------------------------- record card
export function openRecord(rec) {
  if (!rec) return;
  const { cite, order } = makeCiter(rec);
  const lang = getLang();
  const parts = [];
  const kind = t(`kinds.${rec.kind}`);
  const color = CAT_COLOR[rec.cats?.[0]] ?? '#333';
  const kicker = `<span class="cat-dot" style="--c:${color}"></span>${esc(kind)}`;

  // alt titles
  const title = tr(rec, 'title');
  const alts = [...new Set([...(rec.alt_titles ?? []), ...(lang === 'af' ? [rec.title] : [])])].filter(a => a !== title);
  if (alts.length) parts.push(`<p class="alt">${esc(t('panel.alt_titles'))}: ${alts.map(esc).join(' · ')}</p>`);
  if (rec.aliases?.length) parts.push(`<p class="alt">${esc(t('panel.aliases'))}: ${rec.aliases.map(esc).join(' · ')}</p>`);

  // facts
  const facts = [];
  if (rec.kind === 'person') {
    for (const k of ['born', 'died', 'buried']) if (rec[k]) facts.push([t(`panel.${k}`), `${rec[k].date ? esc(fmtDate(rec[k].date, 'day')) + '<br>' : ''}<span class="muted">${esc(trx(rec[k], 'place'))}</span>`]);
  } else if (rec.kind !== 'site' && rec.kind !== 'place') {
    facts.push([t(rec.end && rec.end !== rec.start ? 'panel.dates' : 'panel.date'), esc(fmtRange(rec.start, rec.end, rec.date_precision))]);
  }
  if (rec.kind === 'appearance') {
    const person = ctx.getRecord(rec.person);
    facts.unshift([t('kinds.person'), person ? link(person.id) : esc(rec.person)]);
    facts.push([t('panel.activity'), esc(tr(rec, 'activity'))]);
    if (rec.role) facts.push([t('panel.role'), esc(tr(rec, 'role'))]);
    if (rec.event) facts.push([t('panel.at_event'), link(rec.event)]);
  }
  if (rec.loc) {
    const note = tr(rec, 'loc_note');
    facts.push([t('panel.place'), `${note ? `${esc(note)}<br>` : ''}<span class="muted">${esc(t('panel.precision_label', { p: t(`precision.${rec.loc.precision}`) }))}</span>`]);
  }
  if (rec.capital) facts.push([t('panel.capital'), esc(lang === 'af' && rec.capital_af ? rec.capital_af : rec.capital)]);
  if (rec.law_ref) facts.push([t('panel.law_ref'), esc(rec.law_ref)]);
  facts.push([t('panel.status'), statusBadge(rec.status)]);
  parts.push(`<dl class="facts">${facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`);
  parts.push(`<div class="chips">${catChips(rec)}</div>`);

  // narrative
  parts.push(`<p class="summary">${esc(tr(rec, 'summary'))}</p>`);
  const detail = tr(rec, 'detail');
  if (detail) parts.push(`<p class="detail">${esc(detail)}</p>`);
  if (rec.anim) parts.push(`<p class="anim-note"><strong>${esc(t('panel.animation'))}</strong> ${esc(trx(rec.anim, 'note'))}</p>`);

  // person extras
  if (rec.roles?.length) {
    parts.push(`<section class="block"><h3>${esc(t('panel.offices'))}</h3><ul class="plain">${rec.roles.map(r =>
      `<li><strong>${esc(trx(r, 'office'))}</strong>, ${esc(fmtRange(r.from, r.to, 'day'))}${r.note ? `<br><span class="muted">${esc(trx(r, 'note'))}</span>` : ''}${cite(r.src)}</li>`).join('')}</ul></section>`);
  }
  if (rec.portrait_link) {
    const href = lang === 'af' && rec.portrait_link_af ? rec.portrait_link_af : rec.portrait_link;
    parts.push(`<p><a class="ext" href="${esc(href)}" target="_blank" rel="noopener">${esc(t('panel.portrait_link'))} ↗</a></p>`);
  }

  // place extras
  if (rec.names_over_time?.length) {
    parts.push(`<section class="block"><h3>${esc(t('panel.names'))}</h3><ol class="names">${rec.names_over_time.map(n =>
      `<li><strong>${esc(trx(n, 'name'))}</strong> <span class="muted">${esc(fmtRange(n.from, n.to, n.from.length > 4 ? 'day' : 'year'))}${n.to ? '' : ` – ${esc(t('panel.to_present'))}`}</span></li>`).join('')}</ol></section>`);
  }

  // site extras
  if (rec.kind === 'site') {
    if (rec.phases?.length) {
      parts.push(`<section class="block"><h3>${esc(t('panel.life_story'))}</h3><ol class="phases">${rec.phases.map(p => {
        const who = [...(p.people ?? []).map(pp => (typeof pp === 'string' ? link(pp) : `${link(pp.id)}${pp.role ? ` <span class="muted">(${esc(trx(pp, 'role'))})</span>` : ''}`)),
          ...(p.attendees ?? []).map(a => `${esc(a.name)}${a.role ? ` <span class="muted">(${esc(trx(a, 'role'))})</span>` : ''}`)];
        return `<li><span class="phase-type phase-${p.type}">${esc(t(`phases.${p.type}`))}</span> <strong>${esc(fmtRange(p.date, p.date_to, p.precision ?? (p.date.length > 7 ? 'day' : p.date.length > 4 ? 'month' : 'year')))}</strong>
          ${p.note ? `<br>${esc(trx(p, 'note'))}` : ''}${cite(p.sources)}${who.length ? `<br><span class="who">${esc(t('panel.who_was_there'))}: ${who.join(', ')}</span>` : ''}</li>`;
      }).join('')}</ol></section>`);
    }
    const rows = [];
    if (rec.status_today) rows.push([t('panel.status_today'), `${esc(t(`site_states.${rec.status_today.state}`))}${rec.status_today.note ? ` · ${esc(trx(rec.status_today, 'note'))}` : ''}${cite(rec.status_today.src)}`]);
    if (rec.heritage) rows.push([t('panel.heritage'), `${[rec.heritage.grade && rec.heritage.grade.replace(/^Grade (\w+)$/, (_, g) => t('panel.grade', { g })), rec.heritage.body, rec.heritage.sahris_id && `SAHRIS ${rec.heritage.sahris_id}`].filter(Boolean).map(esc).join(' · ')}${rec.heritage.note ? `<br>${esc(trx(rec.heritage, 'note'))}` : ''}${cite(rec.heritage.src)}`]);
    if (rec.builders?.length) rows.push([t('panel.builders'), `${rec.builders.map(b => `${esc(b.name)} <span class="muted">(${esc(trx(b, 'role'))})</span>`).join('<br>')}${cite(rec.builders_src)}`]);
    if (rec.dimensions) {
      const d = rec.dimensions;
      const num = new Intl.NumberFormat(lang === 'af' ? 'af' : 'en-GB');
      rows.push([t('panel.dimensions'), `${d.height_m ? `${esc(t('panel.height'))}: ${num.format(d.height_m)} m` : ''}${d.material ? ` · ${esc(trx(d, 'material'))}` : ''}${d.status ? ` ${statusBadge(d.status)}` : ''}${cite(d.src)}`]);
    }
    if (rec.commemorates?.length) rows.push([t('panel.commemorates'), rec.commemorates.map(link).join('<br>')]);
    if (rows.length) parts.push(`<dl class="facts">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`);
  }

  // figures
  if (rec.figures?.length) {
    parts.push(`<section class="block"><h3>${esc(t('panel.figures'))}</h3><table class="figures"><tbody>${rec.figures.map(f =>
      `<tr><th scope="row">${esc(trx(f, 'label'))}</th><td><strong>${esc(trx(f, 'value'))}</strong>${f.status ? ` ${statusBadge(f.status)}` : ''}${cite(f.src)}${f.note ? `<div class="muted">${esc(trx(f, 'note'))}</div>` : ''}</td></tr>`).join('')}</tbody></table></section>`);
  }
  // discrepancies (plan §7.2: never silently resolved)
  if (rec.discrepancies?.length) {
    parts.push(`<section class="block differ" aria-label="${esc(t('panel.sources_differ'))}"><h3>⚠ ${esc(t('panel.sources_differ'))}</h3>${rec.discrepancies.map(d =>
      `<div class="differ-item"><div class="differ-field">${esc(fieldLabel(rec, d))}</div><ul>${d.values.map(v => `<li>${esc(trx(v, 'value'))}${cite(v.src)}</li>`).join('')}</ul>${d.note ? `<p class="muted">${esc(trx(d, 'note'))}</p>` : ''}</div>`).join('')}</section>`);
  }
  // perspectives
  if (rec.perspectives?.length) {
    parts.push(`<section class="block"><h3>${esc(t('panel.perspectives'))}</h3>${rec.perspectives.map(p =>
      `<div class="perspective"><h4>${esc(trx(p, 'view'))}</h4><p>${esc(trx(p, 'text'))}${cite(p.src)}</p></div>`).join('')}</section>`);
  }
  // field notes
  if (rec.field_notes?.length) {
    parts.push(`<section class="block"><h3>${esc(t('panel.field_notes'))}</h3><ul class="notes">${rec.field_notes.map(n =>
      `<li>${esc(trx(n, 'text'))}${n.status ? ` ${statusBadge(n.status)}` : ''}${cite(n.src)}</li>`).join('')}</ul></section>`);
  }
  // people & related
  if (rec.people?.length) {
    parts.push(`<section class="block"><h3>${esc(t('panel.who_was_there'))}</h3><ul class="plain">${rec.people.map(p =>
      typeof p === 'string' ? `<li>${link(p)}</li>` : `<li>${link(p.id)}${p.role ? ` <span class="muted">(${esc(trx(p, 'role'))})</span>` : ''}</li>`).join('')}</ul></section>`);
  }
  const rel = [...new Set([...(rec.related ?? []), ...(ctx.backlinks?.(rec.id) ?? [])])].filter(id => id !== rec.id);
  if (rel.length) parts.push(`<section class="block"><h3>${esc(t('panel.related'))}</h3><ul class="plain">${rel.map(id => `<li>${link(id)}</li>`).join('')}</ul></section>`);

  parts.push(sourcesList(order));

  // actions
  parts.push(`<div class="actions">
    ${rec.kind !== 'person' ? `<button type="button" class="btn" data-action="goto">${esc(t('panel.go_to_date'))}</button>` : ''}
    ${rec.loc ? `<button type="button" class="btn" data-action="fly">${esc(t('panel.fly_to'))}</button>` : ''}
    <button type="button" class="btn" data-action="copy">${esc(t('panel.copy_link'))}</button>
    <a class="btn btn-quiet" href="${esc(reportUrl(rec))}" target="_blank" rel="noopener">${esc(t('panel.report_error'))}</a>
  </div>`);

  show(`${head(rec, kicker)}<div class="panel-body">${parts.join('')}</div>`, rec.id);
}

/** Several records at one spot: let the user pick. */
export function openChooser(recs) {
  const items = recs.map(r => {
    const color = CAT_COLOR[r.cats?.[0]] ?? '#333';
    const name = r.kind === 'appearance' ? `${tr(ctx.getRecord(r.person) ?? r, 'title')}: ${tr(r, 'activity')}` : tr(r, 'title');
    return `<li><a href="#${esc(r.id)}" data-open="${esc(r.id)}"><span class="cat-dot" style="--c:${color}"></span>${esc(name)}<span class="muted"> · ${esc(r.kind === 'site' ? t('kinds.site') : fmtRange(r.start, r.end, r.date_precision))}</span></a></li>`;
  }).join('');
  show(`<header class="panel-head"><div class="panel-kicker">${esc(t('panel.records_here', { n: recs.length }))}</div>
    <h2 tabindex="-1">${esc(t('panel.choose_record'))}</h2>
    <button type="button" class="icon-btn panel-close" data-action="close" aria-label="${esc(t('nav.close'))}">×</button></header>
    <div class="panel-body"><ul class="chooser">${items}</ul></div>`);
}
