import { isDurban, durbanHistory } from './durban.js?v=durban1497';
import {lightHistory} from './coastal-lights.js';
// The dossier: a cinematic record card (hero, key facts, battle plan, people, sources kept small
// at the foot), the multi-record chooser and the point-of-interest card.
import { openLightbox } from './lightbox.js';
import { t, tr, trx, fmtDate, fmtRange, getLang } from './i18n.js';
import { CAT_COLOR, REPO_URL } from './config.js';
import { CAT_ICON, KIND_ICON, svg } from './icons.js';
import { escapeHtml as esc } from './map.js';
import { linkify, linkScope } from './autolink.js';
import { sideOfPerson, sideOfText, tintMentions, SIDE_COLOR } from './sides.js';
import { whereabouts } from './whereabouts.js';
import { visuals } from './insight.js';

let LS = null;   // the links already made on the card being drawn (each target is linked once)
let LB = [];   // the pictures of the open card, for the picture viewer
const lk = (text) => linkify(text, LS);

let el, ctx, lastFocus;

/**
 * @param {HTMLElement} panelEl
 * @param {object} context { getRecord, getSource, getMedia, backlinks, onClose, onOpen, goToDate, flyTo, permalink, onBattle, sfx }
 */
export function initPanels(panelEl, context) {
  el = panelEl; ctx = context;
  el.addEventListener('click', (e) => {
    const lb = e.target.closest('[data-lightbox]');
    if (lb) { e.preventDefault(); openLightbox(LB, Number(lb.dataset.lightbox)); return; }
    const tg = e.target.closest('[data-inv-toggle]');
    if (tg) { tg.closest('.inv-card')?.classList.toggle('open'); return; }
    const a = e.target.closest('[data-open]');
    if (a) { e.preventDefault(); ctx.onOpen(a.dataset.open); return; }
    const x = e.target.closest('[data-link]');
    if (x) { e.preventDefault(); ctx.onLink?.(x.dataset.link); return; }
    const nv = e.target.closest('[data-nav]');
    if (nv) { e.preventDefault(); ctx.onNav?.(Number(nv.dataset.nav)); return; }
    const btn = e.target.closest('[data-action]');
    const act = btn?.dataset.action;
    if (!act) return;
    const rec = ctx.getRecord(el.dataset.id);
    if (act === 'close') { close(); ctx.onDismiss?.(); return; }
    if (act === 'poi-time') { ctx.onPoiTime?.(); return; }
    if (act === 'poi-fly') { ctx.onPoiFly?.(); return; }
    if (!rec && !['story', 'story-step', 'story-nav', 'entry-fly'].includes(act)) return;
    if (act === 'close') close();
    else if (act === 'goto') ctx.goToDate(rec);
    else if (act === 'fly') ctx.flyTo(rec);
    else if (act === 'copy') copyLink(btn);
    else if (act === 'battle-enter') ctx.onBattle?.(rec, 'enter');
    else if (act === 'laager3d') ctx.onModel3d?.({ id: `laager-${rec.id.replace(/^evt-\d+-/, '')}` });
    else if (act === 'battle-leave') ctx.onBattle?.(rec, 'leave');
    else if (act === 'battle-play') ctx.onBattle?.(rec, 'play');
    else if (act === 'replica') ctx.onReplica?.(rec);
    else if (act === 'model3d') ctx.onModel3d?.(rec);
    else if (act === 'battle-phase') ctx.onBattle?.(rec, 'phase', Number(btn.dataset.n));
    else if (act === 'story') ctx.onStory?.(btn.dataset.story);
    else if (act === 'story-step') ctx.onStoryStep?.(el.dataset.id, Number(btn.dataset.n));
    else if (act === 'story-nav') ctx.onStoryNav?.(Number(btn.dataset.d));
    else if (act === 'entry-fly') ctx.onEntryFly?.(JSON.parse(btn.dataset.e));
  });
  document.addEventListener('keydown', (e) => {
    if (el.hidden || e.target.closest?.('input, select, textarea')) return;
    if (e.key === 'Escape') { close(); ctx.onDismiss?.(); return; }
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
  delete el.dataset.story;
  if (el.hidden) lastFocus = document.activeElement;
  el.dataset.id = id;
  const nav = ctx.navState?.() ?? { back: false, fwd: false };
  // the top bar stays in view while the card scrolls: Back, Forward and the close button (owner, 15 Dec 2026)
  const navBar = `<nav class="card-nav" aria-label="${esc(t('panel.nav'))}"><span class="cn-steps"><button type="button" data-nav="-1" ${nav.back ? '' : 'disabled'} title="${esc(nav.backTitle ?? '')}">← ${esc(t('panel.back'))}</button><button type="button" data-nav="1" ${nav.fwd ? '' : 'disabled'} title="${esc(nav.fwdTitle ?? '')}">${esc(t('panel.forward'))} →</button></span>${closeBtn()}</nav>`;
  el.innerHTML = navBar + html;
  // side colours (owner, 9 Dec 2026): a Boer, British or African person's card is tinted; mentions in the text too
  el.dataset.side = (id.startsWith('per-') && sideOfPerson(id)) || '';
  tintMentions(el);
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
/** Highlight the storyline step the viewer is on, and bring it into view in the panel. */
export function markStoryStep(n) {
  if (!el?.dataset.story) return;
  el.querySelectorAll('.story-step').forEach(li => li.classList.toggle('on', Number(li.dataset.n) === n));
  el.querySelector(`.story-step[data-n="${n}"]`)?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

export function markPhase(n) {
  el?.querySelectorAll('.battle-steps li').forEach(li => li.classList.toggle('on', Number(li.dataset.n) === n));
  const leave = el?.querySelector('[data-action="battle-leave"]');
  const enter = el?.querySelector('[data-action="battle-enter"]');
  if (leave && enter) { leave.hidden = !n; enter.hidden = !!n; }
}

// ---------------------------------------------------------------- helpers
const closeBtn = () => `<button type="button" class="icon-btn panel-close cn-close" data-action="close" aria-label="${esc(t('nav.close'))}" title="${esc(t('nav.close'))} (Esc)">×</button>`;
const iconFor = (rec) => (rec.kind === 'person' || rec.kind === 'appearance') ? KIND_ICON.person : (CAT_ICON[rec.cats?.[0]] ?? KIND_ICON.site);

/** Plain-language status for the header: no "contested" label; estimates are marked as estimates. */
function statusChip(status) {
  const k = { verified: 'verified', contested: 'estimated', 'single-source': 'checking', claim: 'claim' }[status] ?? 'checking';
  return `<span class="status-chip s-${k}" title="${esc(t(`status_ui.${k}_title`))}">${esc(t(`status_ui.${k}`))}</span>`;
}
const estTag = (status) => status === 'claim'
  ? `<span class="claim-tag" title="${esc(t('status_ui.claim_title'))}">${esc(t('status.claim'))}</span> `
  : (status === 'contested' || status === 'single-source')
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

/** The research dossier from the owner's Conflict Atlas V12: English for now, marked so in Afrikaans. */
function dossierSection(d, cite) {
  const L = (k) => t(`dossier.${k}`);
  const row = (k, v) => v ? `<div class="dz-row"><dt>${esc(L(k))}</dt><dd>${lk(v)}</dd></div>` : '';
  const list = (k, arr) => arr?.length ? `<h5>${esc(L(k))}</h5><ul class="dz-list">${arr.map(x => `<li>${lk(x)}</li>`).join('')}</ul>` : '';
  const steps = d.steps?.length ? `<h5>${esc(L('steps'))}</h5><ol class="dz-steps">${d.steps.map(st =>
    `<li>${st.when ? `<span class="dz-when">${esc(st.when)}</span>` : ''}<b>${esc(st.title)}</b>${st.text ? `<br>${lk(st.text)}` : ''}</li>`).join('')}</ol>` : '';
  const career = d.career?.length ? `<h5>${esc(L('career'))}</h5><ol class="dz-steps">${d.career.map(c => `<li>${c.year ? `<span class="dz-when">${esc(String(c.year))}</span>` : ''}${esc(c.text)}</li>`).join('')}</ol>` : '';
  const facts = [row('place', d.place), row('leaders', d.leaders), row('support', d.support), row('strength', d.strength), row('losses', d.losses),
    row('arms', d.arms), row('duration', d.duration), row('result', d.result), row('role', d.role), row('objective', d.objective)].join('');
  const body = `${getLang() === 'af' ? `<p class="dz-lang">${esc(L('english_only'))}</p>` : ''}
    ${d.story ? `<p>${lk(d.story)}</p>` : ''}
    ${facts ? `<dl class="dz-facts">${facts}</dl>` : ''}
    ${d.place_note ? `<p class="muted">${esc(d.place_note)}</p>` : ''}
    ${list('causes', d.causes)}${list('forces', d.forces)}${list('weapons', d.weapons)}${steps}${list('aftermath', d.aftermath)}${list('heritage', d.heritage)}${career}
    ${d.confidence ? `<p class="dz-conf"><strong>${esc(L('confidence'))}</strong> ${esc(d.confidence)}</p>` : ''}
    <p class="dz-origin muted">${esc(d.origin)}${d.v12_status ? ` · ${esc(L('status'))}: ${esc(d.v12_status)}` : ''}${d.sources?.length ? cite(d.sources) : ''}</p>`;
  return `<details class="sec dossier"><summary><h3>${svg(CAT_ICON.discoveries, 16)}${esc(L('title'))}</h3></summary>${body}</details>`;
}

const sec = (icon, title, body, cls = '') => `<section class="sec ${cls}"><h3>${icon ? svg(icon, 16) : ''}${esc(title)}</h3>${body}</section>`;
const kf = (label, value, wide = false) => `<div class="kf${wide ? ' wide' : ''}"><dt>${esc(label)}</dt><dd>${value}</dd></div>`;

function hero(rec, { sub = '', alts = '', media = null, extra = '' } = {}) {
  const color = CAT_COLOR[rec.cats?.[0]] ?? '#c9a24a';
  const kind = t(`kinds.${rec.kind}`);
  const cat = rec.cats?.[0] ? t(`cats.${rec.cats[0]}`) : '';
  if (media?.thumb) LB = [{ src: media.full || media.thumb, alt: media.alt || '', caption: trx(media, 'caption') || trx(media, 'note') || '', credit: [media.author, media.licence].filter(Boolean).join(' · ') }];
  const img = media?.thumb ? `<button type="button" class="hero-img" data-lightbox="0" style="background-image:url('${esc(media.thumb)}')" aria-label="${esc(t('lightbox.open'))}${media.alt ? `: ${esc(media.alt)}` : ''}"></button>` : '';
  const credit = media?.thumb ? `<div class="hero-credit">${esc(t('panel.image'))}: <a href="${esc(media.page)}" target="_blank" rel="noopener">${esc(media.author || t('panel.unknown_author'))}</a>, ${esc(media.licence || '')}</div>` : '';
  return `<header class="dossier-hero" style="--c:${color}">${img}
    <svg class="hero-pattern" viewBox="0 0 24 24" aria-hidden="true"><path d="${iconFor(rec)}" fill="currentColor"/></svg>${credit}
    <div class="hero-emblem">${svg(iconFor(rec), 26)}</div>
    <div class="hero-kicker">${esc(kind)}${cat && rec.kind !== 'person' ? ` · ${esc(cat)}` : ''}</div>
    <h2 class="hero-title" id="panel-title" tabindex="-1">${esc(tr(rec, 'title'))}</h2>
    ${sub ? `<div class="hero-sub">${sub}</div>` : ''}${alts}${extra}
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

// ---------------------------------------------------------------- interesting facts, debates, beacons, people involved (owner, 9 Dec 2026)
const statusTag = (st) => st ? ` <span class="fact-tag tag-${esc(st)}">${esc(t(`facts.status_${st}`))}</span>` : '';
function interestingBox(list, cite) {
  return `<details class="sec facts-box"><summary><span class="fb-k">${svg(CAT_ICON.discoveries, 16)}${esc(t('facts.title'))}</span><span class="fb-n">${list.length}</span></summary>
    <ul class="facts-list">${list.map(f => `<li>${lk(trx(f, 'text'))}${cite(f.src)}${statusTag(f.status)}</li>`).join('')}</ul></details>`;
}
function debateBox(d, cite) {
  return `<details class="sec debate-box"><summary><span class="fb-k">${svg(CAT_ICON['culture-faith'], 16)}${esc(t('facts.debate_kicker'))}</span><b>${esc(trx(d, 'title'))}</b></summary>
    ${d.intro ? `<p class="db-intro">${lk(trx(d, 'intro'))}${d.intro_src ? cite(d.intro_src) : ''}</p>` : ''}
    ${d.parts.map((p, i) => `<h4><span class="db-n">${i + 1}</span>${esc(trx(p, 'heading'))}</h4><ul class="facts-list">${p.points.map(f => `<li>${lk(trx(f, 'text'))}${cite(f.src)}${statusTag(f.status)}</li>`).join('')}</ul>`).join('')}
    <p class="muted db-foot">${esc(t('facts.debate_foot'))}</p></details>`;
}
function dms(v, pos, neg) {
  const a = Math.abs(v), d = Math.floor(a), mm = Math.floor((a - d) * 60), ss = Math.round(((a - d) * 60 - mm) * 60);
  return `${d}°${String(mm).padStart(2, '0')}′${String(ss).padStart(2, '0')}″${v < 0 ? neg : pos}`;
}
function beaconsBox(b, cite) {
  const pts = (b.points ?? []).map(p => `<li><b>${esc(trx(p, 'label'))}</b><br><span class="bc-dms">${dms(p.lat, 'N', 'S')}, ${dms(p.lng, 'E', 'W')}</span>
    <span class="muted"> · ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}${p.approx ? ` · ${esc(t('facts.approx'))}` : ''}</span>
    <br><a class="ext" href="https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}" target="_blank" rel="noopener">${esc(t('conflict.open_gmaps'))} ↗</a>
    · <a class="ext" href="https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=15/${p.lat}/${p.lng}" target="_blank" rel="noopener">${esc(t('facts.open_osm'))} ↗</a></li>`).join('');
  const dirs = (b.directions ?? []).map(d => `<li>${lk(trx(d, 'text'))}</li>`).join('');
  const n = (b.points ?? []).length;
  return `<details class="sec fold-box beacons-box"><summary><span class="fb-k">${svg(CAT_ICON.exploration, 16)}${esc(t('facts.beacons'))}</span>${n ? `<span class="fb-n">${n}</span>` : ''}</summary>
    <div class="fold-body">${pts ? `<h5>${esc(t('facts.gps'))}</h5><ul class="beacons">${pts}</ul>` : ''}${dirs ? `<h5>${esc(t('facts.getting_there'))}</h5><ul class="beacons dirs">${dirs}</ul>` : ''}<p class="muted">${cite(b.src)}</p></div></details>`;
}
function involvedBox(groups, cite) {
  const lang = getLang();
  const card = (p) => {
    const r = p.id ? ctx.getRecord(p.id) : null;
    const name = esc((lang === 'af' && p.name_af) || p.name);
    const role = `<span class="inv-role">${lk(trx(p, 'role'))}${cite(p.src)}</span>`;
    const side = (p.id && sideOfPerson(p.id)) || groupSide;
    const sc = side ? ` side-${side}` : '';
    return r ? `<div class="inv-card has-rec${sc}"><a href="#${esc(p.id)}" data-open="${esc(p.id)}" class="inv-name">${svg(KIND_ICON.person, 14)}${name}<span class="inv-go">→</span></a>${role}</div>`
      : `<div class="inv-card${sc}"><button type="button" class="inv-name" data-inv-toggle>${svg(KIND_ICON.person, 14)}${name}<span class="inv-go">＋</span></button>${role}</div>`;
  };
  let groupSide = null;
  return sec(KIND_ICON.person, t('facts.involved'), groups.map(g => {
    groupSide = sideOfText(g.group);
    return `<div class="inv-group${groupSide ? ` side-${groupSide}` : ''}"><h5>${esc(trx(g, 'group'))}</h5><div class="inv-grid">${g.people.map(card).join('')}</div></div>`;
  }).join(''), 'involved-box');
}

// ---------------------------------------------------------------- figures as pictures (owner, 9 Dec 2026)
// The first number or range in a figure ("Est. 800–1,200 ...") is read out and drawn: bars to compare the two
// sides of a battle, and tiles with a big number for other figures. Text without numbers stays as text.
const NUM = /(\d{1,3}(?:[,  ]\d{3})+|\d+(?:\.\d+)?)(?:\s*[–-]\s*(\d{1,3}(?:[,  ]\d{3})+|\d+(?:\.\d+)?))?/;
const toN = (x) => x == null ? null : Number(String(x).replace(/[,  ]/g, ''));
function firstNumber(str) {
  const m = NUM.exec(str ?? '');
  if (!m) return null;
  const lo = toN(m[1]), hi = toN(m[2]) ?? lo;
  return { lo, hi, text: m[0], before: str.slice(0, m.index), after: str.slice(m.index + m[0].length) };
}
const FIG_ICON = [
  [/kill|dead|died|deaths|gesneuwel|dood|sterf|lost|verloor|losses|verliese|casualt|wounded|gewond/i, CAT_ICON.wars],
  [/strength|men|troops|force|army|column|commando|garrison|people|population|crowd|defender|attacker|warrior|soldier|verdediger|aanvaller|krygers|soldate|sterkte|manne|troepe|mag|mense|kolonne|bevolking/i, KIND_ICON.person],
  [/hour|day|week|month|year|duration|length|duur|uur|dae|jaar|lank/i, CAT_ICON.exploration],
  [/cost|£|rand|price|money|koste|geld|value|waarde/i, CAT_ICON.economy],
  [/depth|height|deep|high|wide|width|area|size|diepte|hoogte|wydte|grootte|oppervlakte|km|metre|meter/i, CAT_ICON.landmarks],
];
const figIcon = (label) => (FIG_ICON.find(([re]) => re.test(label))?.[1]) ?? CAT_ICON.economy;
function figureTiles(figs, cite) {
  return `<div class="fig-grid">${figs.map(f => {
    const label = trx(f, 'label'), value = trx(f, 'value'), n = firstNumber(value);
    const big = n ? `<span class="fig-big">${esc(n.text)}</span>` : '';
    const rest = n ? `${esc(n.before.replace(/^(est\.|geskat|about|sowat|c\.)\s*$/i, ''))}${esc(n.after.replace(/^[\s,:;]+/, ''))}` : esc(value);
    return `<div class="fig"><span class="fig-ico">${svg(figIcon(label), 18)}</span><div class="fig-body"><div class="fig-label">${esc(label)}</div>
      <div class="fig-value">${big}${rest ? `<span class="fig-rest">${rest}</span>` : ''}${estTag(f.status)}${cite(f.src)}</div>
      ${f.note ? `<div class="fig-note">${esc(trx(f, 'note'))}</div>` : ''}</div></div>`;
  }).join('')}</div>`;
}
/** Two sides of a battle compared: strength and losses as bars, each side in its side colour; ranges shaded. */
function forcesChart(b) {
  if (b.sides.length !== 2) return '';
  const rows = [['strength', t('battle.strength')], ['losses', t('battle.losses')]].map(([k, label]) => {
    const vals = b.sides.map(s => firstNumber(trx(s, k)));
    if (!vals.some(Boolean)) return '';
    const max = Math.max(...vals.filter(Boolean).map(v => v.hi), 1);
    return `<div class="fc-row"><div class="fc-label">${esc(label)}</div>${b.sides.map((s, i) => {
      const v = vals[i], sd = sideOfText(s.name), col = sd ? SIDE_COLOR[sd] : s.colour;
      if (!v) return `<div class="fc-bar none" style="--c:${col}"><span class="fc-name">${esc(trx(s, 'name'))}</span><span class="fc-num">${esc(t('battle.not_recorded'))}</span></div>`;
      const lo = Math.max(2, (v.lo / max) * 100), hi = Math.max(lo, (v.hi / max) * 100);
      return `<div class="fc-bar" style="--c:${col}"><span class="fc-name">${esc(trx(s, 'name'))}</span>
        <span class="fc-track"><i class="fc-lo" style="width:${lo.toFixed(1)}%"></i><i class="fc-hi" style="width:${hi.toFixed(1)}%"></i></span>
        <span class="fc-num">${esc(v.text)}</span></div>`;
    }).join('')}</div>`;
  }).join('');
  return rows ? `<div class="forces-chart no-tint" role="img" aria-label="${esc(t('battle.chart'))}"><div class="fc-head">${esc(t('battle.chart'))}</div>${rows}<div class="fc-foot">${esc(t('battle.chart_note'))}</div></div>` : '';
}

// ---------------------------------------------------------------- battles, sieges, wars, skirmishes and incidents (owner, 10 Dec 2026)
// "The Right side bar must show the following information FOR EVERY BATTLE, SIEGE, WAR, SKIRMISH, INCIDENT - If not
// viable data exists for one of the headings then leave it out otherwise DO IT IN THIS EXACT order": dates and time
// of day; the place then and now; the ground; modern-day beacons; interesting facts; controversy; why it happened;
// who was involved; battle plan; A versus B; connections; storyline; numbers and figures; sources and notes.
const CONFLICT = new Set(['wars', 'resistance', 'crime-justice', 'disasters']);
export const isConflict = (rec) => !!rec && (rec.kind === 'battle' || rec.kind === 'war' || !!rec.battle
  || (rec.kind === 'event' && (rec.cats ?? []).some(c => CONFLICT.has(c))));
const CAUSE_IN = new Set(['led_to', 'caused']), CAUSE_OUT = new Set(['responded_to']);
const km = (v) => new Intl.NumberFormat(getLang() === 'af' ? 'af-ZA' : 'en-GB', { maximumFractionDigits: v < 10 ? 1 : 0 }).format(v < 10 ? Math.max(0.1, Math.round(v * 10) / 10) : Math.round(v));
const enText = (html) => getLang() === 'af' ? `<span lang="en">${html}</span>` : html;   // V12 dossier text is English only

// the V12 place note mixes how exact the pin is with a line about the place or the war; the second kind goes to the storyline
const PRECISE = /coordinat|position|localit|reference|exact|precise|survey|\bpin\b|mapped|identification|battlefield|approximat|marker|centroid|\bOSM\b|perimeter|extent|not the |town reference|regional context|unpinned|location|derived point/i;
const PLACEY = /\b(town|city|river|ridge|valley|camp|station|farm|near|renamed|known as|region|corridor|caves?|terrain|sites?|peninsula|lies|located|hill|kop|drift|mountain|coast|bay|lands?)\b/i;
function placeNotes(dz) {
  const parts = (dz?.place_note ?? '').split(/;\s*/).map(x => x.trim()).filter(Boolean);
  const rest = parts.filter(x => !PRECISE.test(x));
  return { exact: parts.filter(x => PRECISE.test(x)), place: rest.filter(x => PLACEY.test(x)), about: rest.filter(x => !PLACEY.test(x)) };
}

/** Monuments and commemorations of an event: sites whose `commemorates` names it, or that it links to as commemorated_by. */
function memorialsBox(rec) {
  const ids = [...new Set([...(ctx.backlinks?.(rec.id) ?? []).filter(id => ctx.getRecord(id)?.commemorates?.includes(rec.id)),
    ...(rec.links ?? []).filter(l => l.type === 'commemorated_by').map(l => l.to)])].map(id => ctx.getRecord(id)).filter(Boolean);
  if (!ids.length) return '';
  ids.sort((a, b) => String(a.start).localeCompare(String(b.start)));
  const li = ids.map(r => `<li><a href="#${esc(r.id)}" data-open="${esc(r.id)}" class="mem-link">${svg(KIND_ICON[r.kind] ?? CAT_ICON.landmarks, 16)}<span><b>${esc(tr(r, 'title'))}</b><span class="muted"> · ${esc(fmtDate(r.start, r.date_precision))}${r.loc ? ` · ${esc(t('conflict.own_pin'))}` : ''}</span></span><span class="inv-go">→</span></a></li>`).join('');
  return `<details class="sec fold-box beacons-box mem-box" open><summary><span class="fb-k">${svg(CAT_ICON.landmarks, 16)}${esc(t('conflict.memorials'))}</span><span class="fb-n">${ids.length}</span></summary>
    <div class="fold-body"><ul class="beacons mem-list">${li}</ul></div></details>`;
}

/** Modern-day beacons when the record has none written up: the map pin itself, with links to open it on today's maps. */
function pinBox(rec, dz) {
  const { lat, lng, precision } = rec.loc;
  const pt = `<li><b>${esc(t('conflict.map_pin'))}</b><br><span class="bc-dms">${dms(lat, 'N', 'S')}, ${dms(lng, 'E', 'W')}</span>
    <span class="muted"> · ${lat.toFixed(5)}, ${lng.toFixed(5)}${precision !== 'exact' ? ` · ${esc(t(`precision.${precision}`))}` : ''}</span><br>
    <a class="ext" href="https://www.google.com/maps/search/?api=1&query=${lat},${lng}" target="_blank" rel="noopener">${esc(t('conflict.open_gmaps'))} ↗</a>
    · <a class="ext" href="https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=14/${lat}/${lng}" target="_blank" rel="noopener">${esc(t('facts.open_osm'))} ↗</a></li>`;
  const notes = placeNotes(dz).exact;
  const how = notes.length ? `<h5>${esc(t('conflict.how_exact'))}</h5><ul class="beacons dirs">${notes.map(n => `<li>${enText(esc(n))}</li>`).join('')}</ul>` : '';
  const her = dz?.heritage?.length ? `<h5>${esc(t('dossier.heritage'))}</h5><ul class="beacons dirs">${dz.heritage.map(h => `<li>${enText(lk(h))}</li>`).join('')}</ul>` : '';
  return `<details class="sec fold-box beacons-box"><summary><span class="fb-k">${svg(CAT_ICON.exploration, 16)}${esc(t('facts.beacons'))}</span><span class="fb-n">1</span></summary>
    <div class="fold-body"><h5>${esc(t('facts.gps'))}</h5><ul class="beacons">${pt}</ul>${how}${her}</div></details>`;
}

/** People on a battle or incident card, grouped by side; every name links to a card (a placeholder where none was written). */
function whoBox(rec, cite) {
  const lang = getLang();
  const refs = (rec.people ?? []).map(p => typeof p === 'string' ? { id: p } : p).filter(p => ctx.getRecord(p.id));
  const card = (p, groupSide) => {
    const r = p.id ? ctx.getRecord(p.id) : null;
    const name = esc(p.name ? ((lang === 'af' && p.name_af) || p.name) : tr(r, 'title'));
    const years = r && !p.role ? [r.born?.date ?? (r.born ? null : r.start), r.died?.date ?? r.end].map(d => d ? String(d).slice(0, 4).replace(/^-/, '') : '').filter(Boolean).join('–') : '';
    const role = p.role ? `<span class="inv-role">${lk(trx(p, 'role'))}${p.src ? cite(p.src) : ''}</span>` : years ? `<span class="inv-role muted">${esc(years)}</span>` : '';
    const side = (p.id && sideOfPerson(p.id)) || groupSide;
    const sc = side ? ` side-${side}` : '';
    const ph = r?.tags?.includes('placeholder') ? ` title="${esc(t('conflict.placeholder'))}"` : '';
    return r ? `<div class="inv-card has-rec${sc}"><a href="#${esc(p.id)}" data-open="${esc(p.id)}" class="inv-name"${ph}>${svg(KIND_ICON.person, 14)}${name}<span class="inv-go">→</span></a>${role}</div>`
      : `<div class="inv-card${sc}"><span class="inv-name">${svg(KIND_ICON.person, 14)}${name}</span>${role}</div>`;
  };
  const group = (title, people, side) => people.length ? `<div class="inv-group${side ? ` side-${side}` : ''}"><h5>${esc(title)}</h5><div class="inv-grid">${people.map(p => card(p, side)).join('')}</div></div>` : '';
  const html = [];
  const used = new Set();
  if (rec.involved?.length) {
    for (const g of rec.involved) { g.people.forEach(p => p.id && used.add(p.id)); html.push(group(trx(g, 'group'), g.people, sideOfText(g.group))); }
  } else if (rec.battle?.sides?.length) {
    for (const s of rec.battle.sides) {
      const sd = sideOfText(s.name);
      const mine = refs.filter(p => !used.has(p.id) && ((p.role && p.role.includes(s.name)) || (sd && sideOfPerson(p.id) === sd)));
      mine.forEach(p => used.add(p.id));
      html.push(group(trx(s, 'name'), mine, sd));
    }
  }
  const rest = refs.filter(p => !used.has(p.id));
  for (const sd of ['boer', 'british', 'african']) {
    const mine = rest.filter(p => sideOfPerson(p.id) === sd);
    mine.forEach(p => used.add(p.id));
    html.push(group(t(`who.${sd}`), mine, sd));
  }
  html.push(group(t(html.some(Boolean) ? 'who.also' : 'who.named'), refs.filter(p => !used.has(p.id)), null));
  const body = html.filter(Boolean).join('');
  return body ? sec(KIND_ICON.person, t('facts.involved'), body, 'involved-box') : '';
}

/** A versus B for records without a battle plan: the V12 dossier's two forces side by side, then what else it records. */
function dossierVersus(dz) {
  const enText = html => getLang() === 'af' && dz.lang !== 'af' ? `<span lang="en">${html}</span>` : html;
  const forces = dz.forces ?? [];
  const box = (text) => { const sd = sideOfText(text); return `<div class="force${sd ? ` side-${sd}` : ''}" style="--fc:${sd ? SIDE_COLOR[sd] : '#c9a24a'}">${sd ? `<h4>${esc(t(`who.${sd}`))}</h4>` : ''}<p>${enText(lk(text))}</p></div>`; };
  const vs = forces.length === 2 ? `<div class="versus">${box(forces[0])}<div class="vs"><span>${esc(t('battle.vs'))}</span></div>${box(forces[1])}</div>`
    : forces.length ? `<ul class="dz-list">${forces.map(f => `<li>${enText(lk(f))}</li>`).join('')}</ul>` : '';
  const row = (k, v) => v ? kf(t(`dossier.${k}`), enText(lk(v)), true) : '';
  const rows = [row('leaders', dz.leaders), row('strength', dz.strength), row('losses', dz.losses), row('support', dz.support), row('arms', dz.arms)].join('');
  const weapons = dz.weapons?.length ? `<h5>${esc(t('dossier.weapons'))}</h5><ul class="dz-list">${dz.weapons.map(w => `<li>${enText(lk(w))}</li>`).join('')}</ul>` : '';
  return vs || rows || weapons ? `${vs}${rows ? `<dl class="keyfacts">${rows}</dl>` : ''}${weapons}` : '';
}

function conflictBody(rec, cite, media) {
  const b = rec.battle, af = getLang() === 'af';
  const dz = af && rec.i18n?.af?.dossier || rec.dossier;
  const enText = html => af && dz?.lang !== 'af' ? `<span lang="en">${html}</span>` : html;
  const txt = (o) => o ? `${lk(trx(o, 'text'))}${cite(o.src)}` : '';
  const out = [];

  // 1. dates and time of day
  const when = [kf(t(rec.end && rec.end !== rec.start ? 'panel.dates' : 'panel.date'), esc(fmtRange(rec.start, rec.end, rec.date_precision)))];
  if (b?.time_of_day) when.push(kf(t('battle.time_of_day'), txt(b.time_of_day), true));
  if (b?.duration) when.push(kf(t('battle.duration'), txt(b.duration), true));
  else if (dz?.duration) when.push(kf(t('battle.duration'), enText(esc(dz.duration))));
  if (b?.weather) when.push(kf(t('battle.weather'), txt(b.weather), true));
  out.push(sec(CAT_ICON.claims, t('conflict.when'), `<dl class="keyfacts">${when.join('')}</dl>`, 'c-when'));

  // 2. the place, then and now
  const W = rec.loc ? whereabouts(rec.loc.lng, rec.loc.lat, Number(rec.start.slice(0, 4)) || null, af) : {};
  const words = tr(rec, 'place_words') || tr(rec, 'loc_note');
  const place = [];
  if (words) place.push(kf(t('conflict.where'), lk(words), true));
  if (dz?.place && !(words ?? '').includes(dz.place)) place.push(kf(t('conflict.v12_place'), enText(lk(dz.place)), true));
  const pn = placeNotes(dz).place;
  if (pn.length) place.push(kf(t('conflict.about_place'), enText(lk(pn.map(x => x.replace(/^[a-z]/, c => c.toUpperCase()).replace(/([^.])$/, '$1.')).join(' '))), true));
  if (W.town) {
    const year = Number(rec.start.slice(0, 4));
    const then = W.town.then !== W.town.now ? ` <span class="muted">${esc(t('conflict.then_called', { name: W.town.then }))}</span>` : '';
    const later = W.town.founded && year && W.town.founded > year ? ` <span class="muted">${esc(t('conflict.founded_later', { y: W.town.founded }))}</span>` : '';
    place.push(kf(t('conflict.town_today'), `<b>${esc(W.town.now)}</b>${then}${later}`));
  }
  if (W.province) place.push(kf(t('conflict.province'), esc(W.province)));
  if (place.length) out.push(sec(CAT_ICON['borders-symbols'], t('conflict.place'), `<dl class="keyfacts">${place.join('')}</dl>`, 'c-place'));

  // 3. the ground
  const ground = [];
  if (W.town) ground.push(W.town.km < 1.5 ? t('conflict.at_town', { town: W.town.now }) : t('conflict.from_town', { km: km(W.town.km), dir: t(`dir.${W.town.dir}`), town: W.town.now }));
  if (W.river) ground.push(t(W.river.km < 1 ? 'conflict.on_river' : 'conflict.near_river', { river: W.river.name, km: km(W.river.km) }));
  if (W.peak) ground.push(t('conflict.near_peak', { name: W.peak.name, km: km(W.peak.km) }));
  else if (W.range) ground.push(t(W.range.km < 3 ? 'conflict.in_range' : 'conflict.near_range', { name: W.range.name, km: km(W.range.km) }));
  if (W.biome) ground.push(t('conflict.biome', { b: t(`biome.${W.biome}`) }));
  if (b?.terrain || ground.length) out.push(sec(CAT_ICON.landmarks, t('conflict.ground'), `${b?.terrain ? `<p class="detail" style="margin:0 0 8px">${txt(b.terrain)}</p>` : ''}
    ${ground.length ? `<ul class="ground-list">${ground.map(g => `<li>${esc(g)}</li>`).join('')}</ul><p class="muted ground-note">${esc(t('conflict.ground_note'))}</p>` : ''}`, 'c-ground'));

  // 4. modern-day beacons and pinpoints
  if (rec.beacons) out.push(beaconsBox(rec.beacons, cite));
  else if (rec.loc) out.push(pinBox(rec, dz));
  // … and the monuments, memorials and Vow sites that remember it, each with its own pin (owner, 15 Dec 2026)
  const mem = memorialsBox(rec);
  if (mem) out.push(mem);

  // 5. interesting facts
  if (rec.interesting_facts?.length) out.push(interestingBox(rec.interesting_facts, cite));

  // 6. controversy
  (rec.debates ?? []).forEach(d => out.push(debateBox(d, cite)));
  if (rec.perspectives?.length) out.push(`<details class="sec debate-box"><summary><span class="fb-k">${svg(CAT_ICON['culture-faith'], 16)}${esc(t('facts.debate_kicker'))}</span><b>${esc(t('panel.perspectives'))}</b></summary>
    ${rec.perspectives.map(p => `<h4>${esc(trx(p, 'view'))}</h4><p class="db-intro">${lk(trx(p, 'text'))}${cite(p.src)}</p>`).join('')}</details>`);

  // 7. why it happened
  const outL = (rec.links ?? []).filter(l => ctx.getRecord(l.to));
  const inL = (ctx.linksTo?.(rec.id) ?? []).filter(x => ctx.getRecord(x.from));
  const li = (id, label, note, src) => `<li><span class="link-type">${esc(label)}</span> <a href="#${esc(id)}" data-open="${esc(id)}">${esc(tr(ctx.getRecord(id), 'title'))}</a>${note ? `<br><span class="muted">${esc(note)}</span>` : ''}${cite(src ?? [])}</li>`;
  const causeLinks = [...inL.filter(x => CAUSE_IN.has(x.link.type)).map(x => li(x.from, t(`links_in.${x.link.type}`), trx(x.link, 'note'), x.link.src)),
    ...outL.filter(l => CAUSE_OUT.has(l.type)).map(l => li(l.to, t(`links_out.${l.type}`), trx(l, 'note'), l.src))];
  const why = [b?.cause ? `<p class="detail" style="margin:0 0 8px">${txt(b.cause)}</p>` : '',
    dz?.causes?.length ? `<ul class="dz-list">${dz.causes.map(c => `<li>${enText(lk(c))}</li>`).join('')}</ul>` : '',
    b?.negotiations ? `<h5>${esc(t('battle.talks'))}</h5><p class="detail" style="margin:0">${txt(b.negotiations)}</p>` : '',
    causeLinks.length ? `<ul class="link-list">${causeLinks.join('')}</ul>` : ''].filter(Boolean).join('');
  if (why) out.push(sec(CAT_ICON.claims, t('battle.why'), why, 'c-why'));

  // 8. who was involved
  out.push(whoBox(rec, cite));

  // 9. battle plan
  if (b) out.push(sec(CAT_ICON.wars, t('battle.plan'), `<div class="battle-cta">
      <button type="button" class="btn btn-primary" data-action="battle-enter"><span class="keycap" style="border-color:#1a1209">B</span>${esc(t('battle.enter'))}</button>
      ${ctx?.hasModel3d?.(`laager-${rec.id.replace(/^evt-\d+-/, '')}`) ? `<button type="button" class="btn btn-replica" data-action="laager3d"><span class="rc-badge">3D</span> ${esc(t('battle.laager3d'))}</button>` : ''}
      <button type="button" class="btn btn-play" data-action="battle-play">▶ ${esc(t('battle.play_full'))}</button>
      <button type="button" class="btn" data-action="battle-leave" hidden>${esc(t('battle.leave'))}</button></div>
    <p class="schematic-note">${esc(trx(b, 'note'))}</p>`, 'c-plan'));

  // 10. A versus B
  if (b) {
    const sides = b.sides.map(s => { const sd = sideOfText(s.name); return `<div class="force${sd ? ` side-${sd}` : ''}" style="--fc:${sd ? SIDE_COLOR[sd] : s.colour}">
      <h4>${esc(trx(s, 'name'))}</h4><dl>
        <dt>${esc(t('battle.commanders'))}</dt><dd>${esc(trx(s, 'commanders'))}</dd>
        <dt>${esc(t('battle.strength'))}</dt><dd class="big">${esc(trx(s, 'strength'))}</dd>
        <dt>${esc(t('battle.losses'))}</dt><dd class="big">${esc(trx(s, 'losses'))}</dd>
        <dt>${esc(t('battle.position'))}</dt><dd>${esc(trx(s, 'position'))}${cite(s.src)}</dd></dl></div>`; });
    const versus = sides.length === 2 ? `<div class="versus">${sides[0]}<div class="vs"><span>${esc(t('battle.vs'))}</span></div>${sides[1]}</div>` : `<div class="stat-grid">${sides.join('')}</div>`;
    out.push(sec(CAT_ICON.battle ?? CAT_ICON.wars, t('conflict.versus'), `${versus}${forcesChart(b)}`, 'c-versus'));
  } else if (dz) {
    const v = dossierVersus(dz);
    if (v) out.push(sec(CAT_ICON.wars, t('conflict.versus'), v, 'c-versus'));
  }

  // 11. connections
  // people already listed under "Who was involved" are not listed again here
  const shown = new Set([...(rec.people ?? []).map(p => typeof p === 'string' ? p : p.id), ...(rec.involved ?? []).flatMap(g => g.people.map(p => p.id)).filter(Boolean)]);
  const otherIn = inL.filter(x => !CAUSE_IN.has(x.link.type) && !shown.has(x.from)), otherOut = outL.filter(l => !CAUSE_OUT.has(l.type) && !shown.has(l.to));
  const linked = new Set([...outL.map(l => l.to), ...inL.map(x => x.from)]);
  const rel = [...new Set([...(rec.related ?? []), ...(ctx.backlinks?.(rec.id) ?? [])])].filter(id => id !== rec.id && !linked.has(id) && !shown.has(id) && ctx.getRecord(id));
  const conn = [otherIn.length || otherOut.length ? `<ul class="link-list">${[...otherIn.map(x => li(x.from, t(`links_in.${x.link.type}`), trx(x.link, 'note'), x.link.src)),
    ...otherOut.map(l => li(l.to, t(`links_out.${l.type}`), trx(l, 'note'), l.src))].join('')}</ul>` : '',
    rel.length ? `<ul class="rel-list">${rel.map(relItem).join('')}</ul>` : ''].join('');
  if (conn) out.push(sec(CAT_ICON.exploration, t('panel.connections'), conn, 'c-links'));

  // 12. storyline: how it transpired, with numbered markers on the map for battles
  const detail = tr(rec, 'detail');
  const about = placeNotes(dz).about;
  const story = [about.length ? `<p class="detail">${enText(lk(about.join(' ')))}</p>` : '', detail ? `<p class="detail">${lk(detail)}</p>` : '', dz?.story ? `<p class="detail">${enText(lk(dz.story))}</p>` : ''];
  if (b?.phases?.length) {
    story.push(`<p class="muted c-mapnote">${esc(t('conflict.markers_note'))}</p><ol class="battle-steps">${b.phases.map(ph => `<li data-n="${ph.n}"><span class="num"><b>${ph.n}</b></span>
      <button type="button" class="step-btn" data-action="battle-phase" data-n="${ph.n}" aria-label="${esc(t('battle.show_phase', { n: ph.n }))}">
        <div class="when">${esc(trx(ph, 'time'))}</div><div class="what">${esc(trx(ph, 'title'))}</div>
        <div class="story">${esc(trx(ph, 'text'))}${cite(ph.src)}</div></button></li>`).join('')}</ol>`);
  } else if (dz?.steps?.length) {
    story.push(`<ol class="dz-steps">${dz.steps.map(st => `<li>${st.when ? `<span class="dz-when">${enText(esc(st.when))}</span>` : ''}<b>${enText(esc(st.title))}</b>${st.text ? `<br>${enText(lk(st.text))}` : ''}</li>`).join('')}</ol>`);
  }
  if (dz?.result) story.push(`<dl class="keyfacts">${kf(t('dossier.result'), enText(lk(dz.result)), true)}</dl>`);
  if (dz?.aftermath?.length) story.push(`<h5>${esc(t('dossier.aftermath'))}</h5><ul class="dz-list">${dz.aftermath.map(a => `<li>${enText(lk(a))}</li>`).join('')}</ul>`);
  if (rec.anim) story.push(`<p class="anim-note"><strong>${esc(t('panel.animation'))}</strong> ${esc(trx(rec.anim, 'note'))}</p>`);
  const stories = ctx.storiesFor?.(rec.id) ?? [];
  story.push(stories.map(st => `<button type="button" class="story-cta" data-action="story" data-story="${esc(st.id)}"><span class="hud-k">${esc(t('story.follow'))}</span><b>${esc(af ? st.title_af : st.title)}</b><span class="muted">${esc(t('story.n_steps', { n: st.steps.length }))}</span></button>`).join(''));
  const storyHtml = story.filter(Boolean).join('');
  if (storyHtml) out.push(sec(CAT_ICON.exploration, t('conflict.storyline'), storyHtml, 'c-story'));

  if (rec.sources?.includes('src-gariep-diagram')) {
    const caption = rec.id === 'evt-1825-adam-koks-land' || rec.id === 'evt-1846-kok-treaty'
      ? (af ? 'Diagram B uit Adamantia (1873) kyk terug op die grens van 19 Februarie 1846. Die kaart toon die destydse onvervreembare gebied, nie die grense van 1873 nie.' : 'Diagram B in Adamantia (1873) looks back at the boundary of 19 February 1846. It shows the former protected territory as a historical reference.')
      : af ? 'Diagram B uit Adamantia (1873) toon die Kaapkolonie, die Oranje-Vrystaat en Adam Kok se gebied verder oos langs die Gariep. Die veldtogte het wes van hierdie kaartgebied plaasgevind.' : 'Diagram B from Adamantia (1873) shows the Cape Colony, the Orange Free State and Adam Kok’s territory farther east along the Gariep. The campaigns took place west of this map.';
    out.push(`<figure class="sec" style="margin-inline:0"><a href="assets/gariep-1873.svg" target="_blank" rel="noopener"><img loading="lazy" style="display:block;width:100%;height:auto" src="assets/gariep-1873.svg" alt="${esc(caption)}"></a><figcaption>${esc(caption)} ${cite(['src-gariep-diagram'])}</figcaption></figure>`);
  }
  // 13. numbers and figures
  const pics = visuals(rec);
  const nums = [rec.figures?.length ? figureTiles(rec.figures, cite) : '', pics ? `<div class="vis-small">${pics}</div>` : ''].filter(Boolean).join('');
  if (nums) out.push(sec(CAT_ICON.economy, t('conflict.numbers'), nums, 'c-numbers'));
  if (rec.water) out.push(floodSection(rec, cite));
  if (rec.voyage) out.push(voyageSection(rec, cite));

  // 14. notes and annotations (the sources follow at the foot)
  const notes = [];
  (rec.field_notes ?? []).forEach(n => notes.push(`<li>${estTag(n.status)}${lk(trx(n, 'text'))}${cite(n.src)}</li>`));
  if (dz?.confidence) notes.push(`<li><strong>${esc(t('dossier.confidence'))}</strong> ${enText(esc(dz.confidence))}</li>`);
  if (dz) notes.push(`<li class="muted">${esc(dz.origin)}${dz.kind ? ` · ${enText(esc(dz.kind))}` : ''}${dz.v12_status ? ` · ${esc(t('dossier.status'))}: ${enText(esc(dz.v12_status))}` : ''}${dz.sources?.length ? cite(dz.sources) : ''}</li>`);
  if (dz && af && dz.lang !== 'af') notes.push(`<li class="muted">${esc(t('dossier.english_only'))}</li>`);
  if (media?.link_only && media.page) notes.push(`<li><a class="ext" href="${esc(media.page)}" target="_blank" rel="noopener">${esc(t('panel.photo_elsewhere', { site: media.site || '' }))} ↗</a><br><span class="muted">${esc(trx(media, 'note'))} © ${esc(media.author || '')}</span></li>`);
  if (notes.length) out.push(sec(CAT_ICON.discoveries, t('conflict.notes'), `<ul class="notes">${notes.join('')}</ul>`, 'c-notes'));
  return out.filter(Boolean);
}

// ---------------------------------------------------------------- record card
export function openRecord(rec) {
  if (!rec) return;
  LS = linkScope(`rec:${rec.id}`);
  const { cite, order } = makeCiter(rec);
  const lang = getLang();
  const parts = [];

  // hero subtitle: when and where
  const when = rec.kind === 'person' ? ((rec.born && !rec.born.date || rec.tags?.includes('gariep-profile') || rec.tags?.includes('griqua-profile')) ? t('panel.active_from', { when: fmtRange(rec.start, null, 'approx') }) + (rec.died?.date ? ` – ${fmtRange(rec.died.date, null, 'year')}` : '')
      : fmtRange(rec.born?.date ?? rec.start, rec.died?.date ?? rec.end, rec.date_precision))
    : (rec.kind === 'site' || rec.kind === 'place') ? '' : fmtRange(rec.start, rec.end, rec.date_precision);
  const where = rec.kind === 'appearance' ? tr(rec, 'place_label') || '' : (tr(rec, 'loc_note') || '').split(/[;(]/)[0].replace(/\.$/, '');
  const sub = [when, where].filter(Boolean).map(esc).join(' · ');
  const title = tr(rec, 'title');
  const altList = [...new Set([...(rec.alt_titles ?? []), ...(lang === 'af' ? [rec.title] : [])])].filter(a => a !== title);
  const alts = altList.length ? `<div class="hero-alt">${esc(t('panel.alt_titles'))}: ${altList.map(esc).join(' · ')}</div>` : '';
  const media = rec.kind === 'person' || rec.kind === 'appearance' ? null : ctx.getMedia?.(rec.id);
  // a person's portrait: a painting, drawing, engraving or caricature (never a photograph of a real person), framed, labelled and credited
  const portrait = rec.kind === 'person' ? ctx.getMedia?.(rec.id) : null;

  if (isConflict(rec)) {
    // battles, sieges, wars, skirmishes and incidents: the summary stays as the lead, then the owner's fourteen headings in order
    LB = [];
    parts.push(`<p class="summary c-lead">${lk(tr(rec, 'summary'))}</p>`, `<div class="chips">${catChips(rec)}</div>`, ...conflictBody(rec, cite, media));
  } else {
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
      // the place in words; how exact the pin is is said only when it is not exact (owner, 9 Dec 2026)
      const words = tr(rec, 'place_words') || tr(rec, 'loc_note');
      const prec = rec.loc.precision !== 'exact' ? `<span class="muted">${esc(t('panel.precision_label', { p: t(`precision.${rec.loc.precision}`) }))}</span>` : '';
      if (words || prec) facts.push(kf(t('panel.place'), [words ? lk(words) : '', prec].filter(Boolean).join('<br>'), true));
    }
    if (portrait?.thumb) {
      // a person's pictures: click any of them to see it larger with its caption (owner, 9 Dec 2026). AI-made pictures carry
      // no label on or beside the picture; the site says once, in small print, that AI images are used.
      const all = [portrait, ...(portrait.gallery ?? [])];
      const label = (m) => m.kind && m.kind !== 'ai' ? t(`portrait.${m.kind}`) : '';
      const credit = (m) => m.kind === 'ai' ? t('lightbox.ai_credit', { who: m.author || '' }) : [label(m), m.author, m.licence].filter(Boolean).join(' · ');
      LB = all.map(m => ({ src: m.full || m.thumb, alt: tr(rec, 'title'), caption: trx(m, 'caption') || (m.kind !== 'ai' ? trx(m, 'note') : ''), credit: credit(m) }));
      const main = all[0];
      parts.push(`<figure class="portrait"><button type="button" class="pic" data-lightbox="0" aria-label="${esc(t('lightbox.open'))}"><img src="${esc(main.thumb)}" alt="${esc(tr(rec, 'title'))}" loading="lazy"></button>
        ${all.length > 1 ? `<div class="pic-strip">${all.slice(1).map((m, k) => `<button type="button" class="pic sm" data-lightbox="${k + 1}" aria-label="${esc(t('lightbox.open'))}"><img src="${esc(m.thumb)}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
        ${main.kind !== 'ai' ? `<figcaption><b>${esc(label(main) || t('panel.image'))}</b> · ${main.page ? `<a href="${esc(main.page)}" target="_blank" rel="noopener">${esc(main.author || t('panel.unknown_author'))}</a>` : esc(main.author || t('panel.unknown_author'))}, ${esc(main.licence || '')}</figcaption>` : `<figcaption class="pic-hint">${esc(trx(main, 'caption') ? t('lightbox.hint_caption') : t('lightbox.hint'))}</figcaption>`}</figure>`);
    } else LB = [];
    if (rec.family?.length) {
      // fathers, mothers, brothers and sisters, children and spouses, linked when they have a card
      const groups = ['father', 'mother', 'sibling', 'child', 'spouse'].map(rel => {
        const fs = rec.family.filter(f => f.rel === rel); if (!fs.length) return '';
        const names = fs.map(f => { const nm = esc((lang === 'af' && f.name_af) || f.name) + (f.years ? ` <span class="muted">(${esc(f.years)})</span>` : '');
          return f.id && ctx.getRecord(f.id) ? `<a href="#${esc(f.id)}" data-open="${esc(f.id)}">${nm}</a>` : nm; });
        return kf(t(`family.${rel}${fs.length > 1 ? '_n' : ''}`), names.join(', ') + cite([...new Set(fs.flatMap(f => f.src))]), true);
      }).join('');
      facts.push(groups);
    }
    parts.push(`<dl class="keyfacts">${facts.join('')}</dl>`);
    parts.push(`<div class="chips">${catChips(rec)}</div>`);

    // narrative
    parts.push(`<p class="summary">${lk(tr(rec, 'summary'))}</p>`);
    const detail = tr(rec, 'detail');
    if (detail) parts.push(`<p class="detail">${lk(detail)}</p>`);
    if (rec.anim) parts.push(`<p class="anim-note"><strong>${esc(t('panel.animation'))}</strong> ${esc(trx(rec.anim, 'note'))}</p>`);
    if (rec.interesting_facts?.length) parts.push(interestingBox(rec.interesting_facts, cite));
    (rec.debates ?? []).forEach(d => parts.push(debateBox(d, cite)));
    if (rec.beacons) parts.push(beaconsBox(rec.beacons, cite));

    if (rec.involved?.length) parts.push(involvedBox(rec.involved, cite));
    if (rec.water) parts.push(floodSection(rec, cite));
    if (rec.voyage) parts.push(voyageSection(rec, cite));
    const stories = ctx.storiesFor?.(rec.id) ?? [];
    if (stories.length) parts.push(sec(CAT_ICON.exploration, t('story.section'), stories.map(st =>
      `<button type="button" class="story-cta" data-action="story" data-story="${esc(st.id)}"><span class="hud-k">${esc(t('story.follow'))}</span><b>${esc(getLang() === 'af' ? st.title_af : st.title)}</b><span class="muted">${esc(t('story.n_steps', { n: st.steps.length }))}</span></button>`).join('')));

    // the pictures of the left pop-up, here only on screens where the pop-up is hidden while a card is open
    const pics = visuals(rec);
    if (pics) parts.push(`<section class="sec vis-small">${pics}${rec.profile ? `<p class="muted">${cite(rec.profile.src)}</p>` : ''}</section>`);
    // figures as stat tiles: estimates are marked "est.", source differences live in the footer
    if (rec.figures?.length) {
      parts.push(sec(CAT_ICON.economy, t('panel.figures'), figureTiles(rec.figures, cite)));
    }

    if (rec.dossier) parts.push(dossierSection(rec.dossier, cite));

    // person extras
    if (rec.roles?.length) {
      parts.push(sec(CAT_ICON.leaders, t('panel.offices'), `<ul class="plain">${rec.roles.map(r =>
        `<li><strong>${esc(trx(r, 'office'))}</strong>, ${esc(fmtRange(r.from, r.to, 'day'))}${r.note ? `<br><span class="muted">${esc(trx(r, 'note'))}</span>` : ''}${cite(r.src)}</li>`).join('')}</ul>`));
    }
    if (media?.link_only && media.page) {
      parts.push(`<p class="photo-link"><a class="ext" href="${esc(media.page)}" target="_blank" rel="noopener">${esc(t('panel.photo_elsewhere', { site: media.site || '' }))} ↗</a><br><span class="muted">${esc(trx(media, 'note'))} © ${esc(media.author || '')}</span></p>`);
    }
    if (['per-john-philip', 'per-adam-kok-ii', 'per-adam-kok', 'per-abraham-kok'].includes(rec.id)) {
      parts.push('<p><a href="#town:Q2678218" data-link="town:Q2678218">Philippolis</a></p>');
    }
    if (['per-adam-kok', 'per-william-dower'].includes(rec.id)) {
      parts.push('<p><a href="#town:Q1671256" data-link="town:Q1671256">Kokstad</a></p>');
    }
    const names = nameGroups.find(g => g.person === rec.id);
    if (names) parts.push(`<p><b>${lang === 'af' ? 'Verwante plekname' : 'Related place names'}</b><br>${nameLinks(names)}</p>`);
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
      if (ctx?.hasReplica?.(rec.id)) parts.push(`<div class="replica-cta">${ctx?.hasModel3d?.(rec.id) ? `<button type="button" class="btn btn-replica" data-action="model3d"><span class="rc-badge">3D</span> ${esc(t('rv.view3d'))}</button> ` : ''}<button type="button" class="btn btn-replica" data-action="replica"><span class="rc-badge">3D</span> ${esc(t('replica.view'))}</button></div>`);
      if (rec.phases?.length) {
        parts.push(sec(CAT_ICON.landmarks, t('panel.life_story'), `<ol class="phases">${rec.phases.map(p => {
          const who = [...(p.people ?? []).map(pp => (typeof pp === 'string' ? link(pp) : `${link(pp.id)}${pp.role ? ` <span class="muted">(${esc(trx(pp, 'role'))})</span>` : ''}`)),
            ...(p.attendees ?? []).map(a => `${esc(a.name)}${a.role ? ` <span class="muted">(${esc(trx(a, 'role'))})</span>` : ''}`)];
          return `<li><span class="phase-type phase-${p.type}">${esc(t(`phases.${p.type}`))}</span> <strong>${esc(fmtRange(p.date, p.date_to, p.precision ?? (p.date.length > 7 ? 'day' : p.date.length > 4 ? 'month' : 'year')))}</strong>
            ${p.note ? `<br>${lk(trx(p, 'note'))}` : ''}${cite(p.sources)}${who.length ? `<br><span class="who">${esc(t('panel.who_was_there'))}: ${who.join(', ')}</span>` : ''}</li>`;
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
        `<div class="perspective"><h4>${esc(trx(p, 'view'))}</h4><p>${lk(trx(p, 'text'))}${cite(p.src)}</p></div>`).join('')));
    }
    if (rec.field_notes?.length) {
      parts.push(sec(CAT_ICON.discoveries, t('panel.field_notes'), `<ul class="notes">${rec.field_notes.map(n =>
        `<li>${estTag(n.status)}${lk(trx(n, 'text'))}${cite(n.src)}</li>`).join('')}</ul>`));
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
    // connections (D29): typed links from this record and to it
    const outL = (rec.links ?? []).filter(l => ctx.getRecord(l.to));
    const inL = (ctx.linksTo?.(rec.id) ?? []).filter(x => ctx.getRecord(x.from));
    if (outL.length || inL.length) {
      const li = (id, label, note, src) => { const r = ctx.getRecord(id); return `<li><span class="link-type">${esc(label)}</span> <a href="#${esc(id)}" data-open="${esc(id)}">${esc(tr(r, 'title'))}</a>${note ? `<br><span class="muted">${esc(note)}</span>` : ''}${cite(src ?? [])}</li>`; };
      parts.push(sec(CAT_ICON.exploration, t('panel.connections'), `<ul class="link-list">${[
        ...inL.map(x => li(x.from, t(`links_in.${x.link.type}`), trx(x.link, 'note'), x.link.src)),
        ...outL.map(l => li(l.to, t(`links_out.${l.type}`), trx(l, 'note'), l.src))].join('')}</ul>`));
    }
    const linked = new Set([...outL.map(l => l.to), ...inL.map(x => x.from)]);
    const rel = [...new Set([...(rec.related ?? []), ...(ctx.backlinks?.(rec.id) ?? [])])].filter(id => id !== rec.id && !linked.has(id));
    if (rel.length) parts.push(sec(CAT_ICON.exploration, t('panel.related'), `<ul class="rel-list">${rel.map(relItem).join('')}</ul>`));

  }

  // sources, differences and status: small, at the foot
  const differ = rec.discrepancies?.length ? `<h5>${esc(t('panel.sources_differ'))}</h5><div class="differ">${rec.discrepancies.map(d =>
    `<div class="differ-item"><div class="differ-field">${esc(fieldLabel(rec, d))}</div><ul>${d.values.map(v => `<li>${esc(trx(v, 'value'))}${cite(v.src)}</li>`).join('')}</ul>${d.note ? `<p>${esc(trx(d, 'note'))}</p>` : ''}</div>`).join('')}</div>` : '';
  const srcHtml = sourcesList(order); // after every cite() call, so the list is complete
  parts.push(`<details class="sources-foot"><summary>${esc(t('panel.sources_notes', { n: order.length }))}</summary>
    <h5>${esc(t('panel.sources'))}</h5><ol class="sources">${srcHtml}</ol>${differ}
    <p class="status-note">${esc(t('panel.status'))}: ${esc(t(`status.${rec.status}`))}. ${esc(t(`status_ui.note_${rec.status}`))}</p>
    ${portrait?.thumb ? `<p class="status-note">${esc(t('lightbox.site_note'))}</p>` : ''}
    ${media?.thumb ? `<p class="status-note">${esc(t('panel.image'))}: <a href="${esc(media.page)}" target="_blank" rel="noopener">${esc(media.file ?? '')}</a>, ${esc(media.author || t('panel.unknown_author'))}, ${esc(media.licence || '')} (Wikimedia Commons)</p>` : ''}
  </details>`);

  const extra = statusChip(rec.status);
  show(`${hero(rec, { sub, alts, media, extra })}<div class="panel-body">${parts.join('')}</div>${promptBar(rec)}`, rec.id);
}

function floodSection(rec, cite) {
  const w = rec.water;
  const steps = (w.timeline ?? []).map(s => `<li><b class="time">${esc(s.time)}</b> ${esc(trx(s, 'text'))}${cite(s.src)}</li>`).join('');
  const marks = (w.marks ?? []).map(m => `<li>${esc(trx(m, 'label'))}${cite(m.src)}</li>`).join('');
  return sec(CAT_ICON.disasters, t('water.section'), `
    <div class="stat-grid"><div class="stat"><div class="stat-label">${esc(t('water.peak'))}</div><div class="stat-value">${estTag('contested')}${esc(trx(w, 'peak_label'))}${cite(w.peak_src)}</div></div></div>
    ${marks ? `<ul class="plain">${marks}</ul>` : ''}
    ${steps ? `<h4 class="sub">${esc(t('water.hours'))}</h4><ol class="flood-steps">${steps}</ol>` : ''}
    <p class="anim-note"><strong>${esc(t('water.on_map'))}</strong> ${esc(trx(w, 'note'))}</p>`);
}

function voyageSection(rec, cite) {
  const v = rec.voyage;
  const rows = v.vessels.map(s => `<tr><th>${esc(s.name)}</th><td>${esc(trx(s, 'type'))}${s.master ? `<br><span class="muted">${esc(t('ships.master'))}: ${esc(s.master)}</span>` : ''}</td>
    <td>${s.arrived ? esc(fmtDate(s.arrived, 'day')) : '–'}</td><td>${s.left ? `${esc(fmtDate(s.left, 'day'))}${s.left_for ? `<br><span class="muted">${esc(trx(s, 'left_for'))}</span>` : ''}` : '–'}${cite(s.src)}</td></tr>`).join('');
  return sec(CAT_ICON.exploration, t('ships.section'), `<table class="ship-table"><thead><tr><th>${esc(t('ships.ship'))}</th><th>${esc(t('ships.type'))}</th><th>${esc(t('ships.arrived'))}</th><th>${esc(t('ships.left'))}</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="anim-note"><strong>${esc(t('ships.on_map'))}</strong> ${esc(trx(v, 'note'))}</p>`);
}

/** A storyline (D29): the chain of events, the people, the motives in their own recorded words, the findings. */
export function openStory(st) {
  if (!st) return;
  LS = linkScope(`story:${st.id}`);
  const lang = getLang(), af = lang === 'af';
  const { cite, order } = makeCiter({ sources: st.sources });
  const L = (o, k) => (af && o[`${k}_af`]) ? o[`${k}_af`] : o[k];
  const steps = st.steps.map(sp => `<li class="story-step${sp.loc ? ' has-loc' : ''}" data-n="${sp.n}"><button type="button" data-action="story-step" data-n="${sp.n}">
      <span class="step-n">${sp.n}</span><span class="step-when">${esc(fmtDate(sp.date, sp.date.length > 7 ? 'day' : 'month'))}</span><b>${esc(L(sp, 'title'))}</b></button>
      <p>${lk(L(sp, 'text'))}${cite(sp.src)}</p>
      ${sp.record ? `<a class="step-rec" href="#${esc(sp.record)}" data-open="${esc(sp.record)}">${esc(t('story.open_record'))} →</a>` : ''}
      ${sp.discrepancy ? `<p class="step-differ"><strong>${esc(t('panel.sources_differ'))}:</strong> ${esc(L(sp.discrepancy, 'text'))}${cite(sp.discrepancy.src)}</p>` : ''}</li>`).join('');
  const cast = (st.cast ?? []).map(c => `<li><span class="tok-face">${svg(KIND_ICON.person, 14)}</span><span><b>${c.record ? `<a href="#${esc(c.record)}" data-open="${esc(c.record)}">${esc(c.name)}</a>` : esc(c.name)}</b><br><span class="tok-role">${esc(L(c, 'role'))}</span>${cite(c.src ?? [])}</span></li>`).join('');
  const block = (list, k1, k2) => (list ?? []).map(m => `<div class="perspective"><h4>${esc(L(m, k1))}</h4><p>${lk(L(m, k2))}${cite(m.src)}</p></div>`).join('');
  const srcHtml = sourcesList(order);
  show(`<header class="dossier-hero story-hero${st.life ? ' life-hero' : ''}" style="--c:${st.life ? '#d9a43a' : '#e0352b'}">
      <svg class="hero-pattern" viewBox="0 0 24 24" aria-hidden="true"><path d="${CAT_ICON.exploration}" fill="currentColor"/></svg>
      <div class="hero-emblem">${svg(CAT_ICON.exploration, 26)}</div>
      <div class="hero-kicker">${esc(t(st.life ? 'story.life_kicker' : 'story.kicker'))} · ${esc(t('story.n_steps', { n: st.steps.length }))}</div>
      <h2 class="hero-title" tabindex="-1">${esc(L(st, 'title'))}</h2>
    </header>
    <div class="panel-body">
      <p class="summary">${lk(L(st, 'summary'))}</p>
      <p class="anim-note">${esc(t('story.how'))}</p>
      ${sec(CAT_ICON.exploration, t('story.chain'), `<div class="story-nav"><button type="button" class="btn" data-action="story-nav" data-d="-1">◀ ${esc(t('story.back'))}</button><button type="button" class="btn story-fwd" data-action="story-nav" data-d="1">${esc(t('story.forward'))} ▶</button></div><ol class="story-steps">${steps}</ol>`)}
      ${cast ? sec(KIND_ICON.person, t('story.cast'), `<ul class="people-list story-cast">${cast}</ul>`) : ''}
      ${st.motives?.length ? sec(CAT_ICON['crime-justice'], t('story.motives'), `<p class="muted">${esc(t('story.motives_note'))}</p>${block(st.motives, 'who', 'text')}`) : ''}
      ${st.findings?.length ? sec(CAT_ICON.laws, t('story.findings'), block(st.findings, 'by', 'text')) : ''}
      ${st.perspectives?.length ? sec(CAT_ICON['culture-faith'], t('panel.perspectives'), block(st.perspectives, 'view', 'text')) : ''}
      <details class="sources-foot"><summary>${esc(t('panel.sources_notes', { n: order.length }))}</summary><h5>${esc(t('panel.sources'))}</h5><ol class="sources">${srcHtml}</ol></details>
    </div>`, st.id);
  el.dataset.story = st.id;
}

function factsBox(facts, getSource) {
  if (!facts?.length) return '';
  const af = getLang() === 'af';
  return `<section class="facts-box"><h4 class="sub">${esc(t('panel.did_you_know'))}</h4><ul class="notes">${facts.map(f => `<li>${estTag(f.status === 'contested' ? 'contested' : null)}${lk(af ? f.text_af : f.text)}
    <span class="fact-src">${(f.src ?? []).map(id => { const s = getSource?.(id); return s ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.publisher)}</a>` : ''; }).filter(Boolean).join(' · ')}</span></li>`).join('')}</ul></section>`;
}

/** An index entry from the calendar (D35): a dated fact from SAHO or Wikidata, not yet researched. */
export function openEntry(e, getSource) {
  LS = linkScope(null);
  const af = getLang() === 'af';
  const title = (af && e.title_af) ? e.title_af : e.title;
  const typeLabel = t(`calendar.types.${e.type}`);
  const isUrl = /^https?:/.test(e.ref ?? '');
  const credit = e.src === 'saho' ? t('calendar.credit_saho') : t('calendar.credit_wd');
  const issue = `${REPO_URL}/issues/new?labels=suggestion&title=${encodeURIComponent(t('poi.issue_title', { name: e.title }))}&body=${encodeURIComponent(`${e.date}: ${e.title}\n${e.ref ?? ''}`)}`;
  show(`<header class="dossier-hero" style="--c:#8fb2c8">
      <svg class="hero-pattern" viewBox="0 0 24 24" aria-hidden="true"><path d="${CAT_ICON.culture_faith ?? CAT_ICON['culture-faith']}" fill="currentColor"/></svg>
      <div class="hero-emblem">${svg(CAT_ICON['culture-faith'], 26)}</div>
      <div class="hero-kicker">${esc(t('calendar.entry_kicker'))} · ${esc(typeLabel)}</div>
      <h2 class="hero-title" tabindex="-1">${e.type === 'b' ? esc(t('calendar.born_lead')) + ' ' : e.type === 'd' ? esc(t('calendar.died_lead')) + ' ' : ''}${esc(title)}</h2>
      <div class="hero-sub">${esc(fmtDate(e.date, 'day'))}</div>
      <span class="poi-badge">${esc(t(p.src === 'saho' ? 'poi.badge_saho' : 'poi.badge'))}</span>
    </header>
    <div class="panel-body">
      ${e.note ? `<p class="summary">${esc(e.note)}</p>` : ''}${factsBox(e.facts, getSource)}
      ${af && !e.title_af && e.src === 'saho' ? `<p class="muted">${esc(t('calendar.english_only'))}</p>` : ''}
      <p class="wiki-credit">${esc(credit)}${isUrl ? ` · <a href="${esc(e.ref)}" target="_blank" rel="noopener">${esc(t('calendar.read_source'))} ↗</a>` : ''}</p>
      <p class="status-note">${esc(t('calendar.entry_note'))}</p>
    </div>
    <div class="prompt-bar">${e.lng != null ? `<button type="button" class="prompt" data-action="entry-fly" data-e='${esc(JSON.stringify(e))}'><span class="lbl">${esc(t('panel.fly_to'))}</span></button>` : ''}
      <a class="prompt primary" href="${esc(issue)}" target="_blank" rel="noopener"><span class="lbl">${esc(t('poi.suggest'))} ↗</span></a></div>`, '');
}

/** Several records at one spot: let the user pick. */
export function openChooser(recs) {
  const items = recs.map(r => {
    const color = CAT_COLOR[r.cats?.[0]] ?? '#c9a24a';
    const name = r.kind === 'appearance' ? `${tr(ctx.getRecord(r.person) ?? r, 'title')}: ${tr(r, 'activity')}` : tr(r, 'title');
    return `<li><a href="#${esc(r.id)}" data-open="${esc(r.id)}" style="--c:${color}">${svg(iconFor(r), 18)}<span>${esc(name)}</span><span class="when">${esc(r.kind === 'site' ? t('kinds.site') : fmtRange(r.start, r.end, r.date_precision))}</span></a></li>`;
  }).join('');
  show(`<header class="panel-head"><div class="panel-kicker">${esc(t('panel.records_here', { n: recs.length }))}</div>
    <h2 tabindex="-1">${esc(t('panel.choose_record'))}</h2></header>
    <div class="panel-body"><ul class="chooser">${items}</ul></div>`);
}

/** A point of interest from Wikidata/Wikipedia (not yet verified for the atlas). */
const CLOCK = 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm-1 3h2v5.2l3.6 2.1-1 1.7L11 13.4z';
/** Blue chips under a place's title: the region it lay in at the viewer's date, the province today, the town outline. */
function whereChips(w) {
  if (!w) return '';
  const chips = [];
  if (w.region) chips.push(t('poi.where_region', { n: w.region }));
  if (w.province) chips.push(t('poi.where_province', { n: w.province }));
  if (w.outline) chips.push(w.outline_early ? t('poi.where_outline_early') : t('poi.where_outline', { y: w.outline }));
  return chips.length ? `<div class="where-chips">${chips.map(c => `<span class="where-chip"><i></i>${esc(c)}</span>`).join('')}</div>` : '';
}

// Reuse the cited profile facts on both town and heritage POI cards.
const nameGroups = [
  { person: 'per-benjamin-durban', places: [
    ['town:Q5468', 'Durban'], ['poi:saho:P-0065915', 'Durbanville']
  ], also: ['saho:P-0150230', 'Q3041548'], sources: ['port', 'village', 'post', 'rail'] },
  { person: 'per-sir-harry-smith', places: [
    ['town:Q1586262', 'Harrismith'], ['town:Q820535', 'Smithfield'],
    ['town:Q1027839', 'Whittlesea'], ['town:Q2143142', 'Aliwal North / Maletswai', 'Aliwal-Noord / Maletswai'],
    ['town:Q995615', 'Mossel Bay', 'Mosselbaai'], ['town:Q874262', 'Ladysmith'], ['town:Q1800028', 'Ladismith']
  ], sources: ['names', 'aliwal', 'lady'] }
];
function nameLinks(group, active) {
  return group.places.map(([key, en, af]) => {
    const label = esc(getLang() === 'af' && af ? af : en);
    return key.endsWith(':' + active) ? label : `<a href="#" data-link="${esc(key)}">${label}</a>`;
  }).join(' · ');
}
function namingHistory(p) {
  const group = nameGroups.find(g => g.also?.includes(p.qid) || g.places.some(([key, en]) =>
    key.endsWith(':' + p.qid) || en === p.name));
  if (!group) return '';
  const facts = ctx.getRecord(group.person)?.interesting_facts?.filter(f =>
    group.sources.some(k => f.src.includes('src-cape-' + k)));
  if (!facts?.length) return '';
  const af = getLang() === 'af';
  const items = facts.map(f => {
    const refs = f.src.map(id => ctx.getSource(id)).filter(Boolean).map(s =>
      `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.publisher)}</a>`).join(' · ');
    return `<li>${esc(af ? f.text_af : f.text)} <span class="fact-src">${refs}</span></li>`;
  }).join('');
  return `<details class="sec facts-box" open><summary><span class="fb-k">${esc(t('facts.title'))}</span><span class="fb-n">${facts.length}</span></summary>
    <p>${link(group.person)} · ${link(nameGroups.find(g => g !== group).person)}</p>
    <ul class="facts-list">${items}</ul><p>${nameLinks(group, p.qid)}</p>
    <a href="#" data-link="story:story-trek-tregardt">${af ? 'Volg Louis Tregardt se trek' : 'Follow Louis Tregardt’s trek'} (1834–1839)</a></details>`;
}

export function openPoi(p) {
  const lang = getLang();
  LS = linkScope(`${p.kind === 'town' ? 'town' : 'poi'}:${p.qid}`);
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
      ${p.year ? `<div class="hero-sub">${p.qid === 'Q5468' ? (lang === 'af' ? 'Durban genoem in 1835 · Stadstatus in 1935' : 'Named Durban in 1835 · City status in 1935') : p.kind === 'town' ? esc(t('poi.founded', { y: p.year })) : esc(p.year < 0 ? fmtRange(String(p.year), null, 'year') : String(p.year))}</div>` : ''}
      <span class="poi-badge">${esc(t(p.src === 'saho' ? 'poi.badge_saho' : 'poi.badge'))}</span>
      
    </header>
    <div class="panel-body">
      ${whereChips(p.where)}
      ${isDurban(p) ? durbanHistory(lang === 'af', esc, link) : ''}
      ${namingHistory(p)}
      ${p.qid === 'Q2678218' ? `<p class="poi-extract">${lang === 'af' ? 'Die sendingstasie is vernoem na' : 'The mission was named after'} ${link('per-john-philip')}. ${lang === 'af' ? 'Philippolis het die setel geword van' : 'Philippolis became the seat of'} ${link('evt-1825-adam-koks-land')}.</p>` : ''}
      ${p.qid === 'Q1671256' ? `<p class="poi-extract">${lang === 'af' ? 'Kokstad is vernoem na' : 'Kokstad was named after'} ${link('per-adam-kok')}. ${link('evt-1861-griqua-trek')} · ${link('evt-1869-kokstad-mission')}</p>` : ''}
      ${p.qid === 'Q7538646' ? `<p class="poi-extract">${lang === 'af' ? 'Die jaartal 1914 bo die deur verwys na die vervaardiging van die toring. Die Eerste Wêreldoorlog het die amptelike opening tot 4 Maart 1919 vertraag.' : 'The date 1914 above the entrance marks the manufacture of the tower. The First World War delayed official commissioning until 4 March 1919.'}</p>
      <div class="replica-cta"><a class="btn btn-replica" href="./slangkop.html#${lang}" target="_blank" rel="noopener"><span class="rc-badge">3D</span> ${lang === 'af' ? 'Verken die model en geskiedenis' : 'Explore the 3D model and history'} ↗</a></div>` : ''}
      <div class="poi-actions">${p.year != null ? `<button type="button" class="btn btn-primary" data-action="poi-time">${svg(CLOCK, 16)}<span>${esc(t('poi.take_me'))}</span></button>` : ''}<button type="button" class="btn" data-action="poi-fly"><span>${esc(t('poi.show_on_map'))}</span></button></div>
      ${p.coast ? `<p class="poi-extract">${lightHistory(p,lang==='af').map(esc).join('<br>')}</p>
        <p class="wiki-credit"><a href="https://en.wikipedia.org/wiki/List_of_lighthouses_in_South_Africa" target="_blank" rel="noopener">${lang==='af'?'Kusregister':'Coastal directory'} ↗</a>
        ${p.reference ? ` · <a href="${esc(p.reference)}" target="_blank" rel="noopener">${lang==='af'?'Plaaslike bron':'Site reference'} ↗</a>` : ''}</p>` : ''}
      ${p.coast && !extract ? '' : p.src === 'saho' ? `<p class="poi-extract">${esc(t('poi.saho_intro'))}</p>
      <p class="wiki-credit">${esc(t('poi.saho_credit'))} · <a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(t('poi.saho_read'))} ↗</a></p>` : `${extract ? `<p class="poi-extract">${lk(extract)}</p>` : `<p class="poi-extract muted">${esc(t('poi.no_summary'))}</p>`}${factsBox(p.facts, p.getSource)}
      <p class="wiki-credit">${esc(t('poi.text_credit'))}${wiki ? ` · <a href="${esc(wiki)}" target="_blank" rel="noopener">${esc(t('poi.read_more'))} ↗</a>` : ''}</p>`}
      ${p.saho_url ? `<p class="wiki-credit">${esc(t('poi.saho_town'))} <a href="${esc(p.saho_url)}" target="_blank" rel="noopener">${esc(t('poi.saho_read'))} ↗</a></p>` : ''}
      ${p.kind === 'town' ? `<p class="status-note">${esc(p.year ? t(`poi.year_${p.year_src ?? 'wikidata'}`) : t('poi.year_unknown'))}${p.year_evidence ? ` (“${esc(p.year_evidence)}”)` : ''}</p>` : ''}
      <p class="status-note">${esc(t(p.src === 'saho' ? 'poi.note_saho' : 'poi.note'))}</p>
    </div>
    <div class="prompt-bar"><a class="prompt primary" href="${esc(issue)}" target="_blank" rel="noopener"><span class="lbl">${esc(t('poi.suggest'))} ↗</span></a></div>`, '');
}
