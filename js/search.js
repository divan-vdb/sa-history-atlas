// Search bar (owner, 9 Dec 2026): "If I want to read up about the Siege of Standerton I must be able to type
// 'Siege of Standerton' or even just 'standerton' and it must come up as I type." One box in the top bar searches
// every record (events, battles, people, sites, laws), every storyline, every town and every point of interest, in
// English and Afrikaans names, alternative names and, at a lower rank, the words of each summary. Results appear as
// the viewer types; arrow keys and Enter (or a click) open one; Esc closes; "/" jumps to the box from anywhere.
import { t, getLang } from './i18n.js';

const MAX = 14;
let ctx = null, index = null, box, input, list, results = [], active = -1;

/** Lower case, no accents or apostrophes, words separated by single spaces. */
export function norm(s) {
  return (s ?? '').toString().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/['’`ʼ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

const KIND_ORDER = { battle: 6, event: 5, person: 5, site: 5, law: 5, route: 4, place: 4, story: 4, town: 3, poi: 2 };

function entry(key, kind, names, text, year, weight, label, label_af) {
  const n = [...new Set(names.filter(Boolean).map(norm).filter(Boolean))];
  if (!n.length) return null;
  return { key, kind, n, w: n.map(x => ` ${x}`), text: text ? ` ${norm(text)}` : '', year, weight, label, label_af };
}

function yearOf(s) {
  if (!s) return '';
  const v = String(s);
  if (v.startsWith('-')) { const y = -parseInt(v, 10); return y >= 10000 ? `${Math.round((y + 2000) / 1000)} ka` : `${y} BCE`; }
  return v.slice(0, 4);
}

/** Build the index the first time the viewer uses the box (records, storylines, towns, points of interest). */
export function buildIndex(src) {
  const out = [];
  for (const r of src.records) {
    if (r.kind === 'appearance' || !r.title) continue;
    const af = r.i18n?.af ?? {};
    const e = entry(`rec:${r.id}`, r.kind, [r.title, af.title, ...(r.alt_titles ?? [])], [r.summary, af.summary].filter(Boolean).join(' '),
      yearOf(r.start), (r.prominence ?? 1), r.title, af.title);
    if (e) out.push(e);
  }
  for (const s of src.stories ?? []) {
    const e = entry(`story:${s.id}`, 'story', [s.title, s.title_af], [s.summary, s.summary_af].filter(Boolean).join(' '), '', 3, s.title, s.title_af);
    if (e) out.push(e);
  }
  for (const p of src.towns ?? []) {
    const name = p.name_en ?? p.label ?? p.name;
    const e = entry(`town:${p.qid}`, 'town', [name, p.name_af, ...(p.names ?? []).map(x => x.name ?? x)], '', p.from ? String(p.from) : '', 2, name, p.name_af);
    if (e) out.push(e);
  }
  const seenPoi = new Set();
  for (const p of src.pois ?? []) {
    if (!p.qid || seenPoi.has(p.qid)) continue; seenPoi.add(p.qid);
    const e = entry(`poi:${p.qid}`, 'poi', [p.name, p.name_af, p.place], '', p.year ? String(p.year) : '', 1, p.name, p.name_af);
    if (e) out.push(e);
  }
  return out;
}

/** Score one entry against the query; 0 means no match. Names count far more than summary words. */
function score(e, q, toks) {
  let s = 0;
  for (let i = 0; i < e.n.length; i++) {
    const nm = e.n[i], w = e.w[i];
    let v = 0;
    if (nm === q) v = 100;
    else if (nm.startsWith(q)) v = 85;
    else if (toks.every(tk => w.includes(` ${tk}`))) v = 70;   // every word of the query starts a word of the name
    else if (nm.includes(q)) v = 55;
    else if (toks.every(tk => nm.includes(tk))) v = 45;
    // a person whose name holds every word of the query ("mandela", "winsloe") comes before events that mention them
    if (toks.every(tk => ` ${nm} `.includes(` ${tk} `))) v = Math.max(v, e.kind === 'person' ? 92 : 72);
    if (v) { v += i === 0 ? 2 : 0; v -= Math.min(nm.length, 80) / 40; }
    s = Math.max(s, v);
  }
  if (!s && e.text && toks.every(tk => e.text.includes(` ${tk}`))) s = 20;
  if (!s) return 0;
  if (e.kind === 'poi') s -= 10;   // unverified places of interest after the atlas's own records
  return s + (KIND_ORDER[e.kind] ?? 3) * 0.6 + Math.min(e.weight, 5) * 0.5;
}

export function search(entries, query, max = MAX) {
  const q = norm(query); if (q.length < 2) return [];
  const toks = q.split(' ').filter(Boolean);
  const hits = [];
  for (const e of entries) { const s = score(e, q, toks); if (s) hits.push([s, e]); }
  hits.sort((a, b) => b[0] - a[0] || a[1].n[0].length - b[1].n[0].length);
  return hits.slice(0, max).map(h => ({ ...h[1], score: h[0] }));
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function kindLabel(kind) {
  const k = `search.kind_${kind}`; const v = t(k);
  return v === k ? t('search.kind_event') : v;
}

function render() {
  const af = getLang() === 'af';
  if (!results.length) {
    list.innerHTML = input.value.trim().length >= 2 ? `<li class="sr-none" role="option" aria-disabled="true">${esc(t('search.none'))}</li>` : '';
    list.hidden = input.value.trim().length < 2; input.setAttribute('aria-expanded', String(!list.hidden));
    return;
  }
  list.innerHTML = results.map((r, i) => {
    const title = (af && r.label_af) || r.label || r.n[0];
    const via = r.score < 30 ? `<span class="sr-via">${esc(t('search.in_text'))}</span>` : '';
    return `<li id="sr-${i}" class="sr-item${i === active ? ' active' : ''}" role="option" aria-selected="${i === active}" data-i="${i}">
      <span class="sr-kind sr-${esc(r.kind)}">${esc(kindLabel(r.kind))}</span>
      <span class="sr-title">${esc(title)}</span>${via}
      ${r.year ? `<span class="sr-year">${esc(r.year)}</span>` : ''}</li>`;
  }).join('');
  list.hidden = false; input.setAttribute('aria-expanded', 'true');
  if (active >= 0) input.setAttribute('aria-activedescendant', `sr-${active}`); else input.removeAttribute('aria-activedescendant');
}

function run() {
  if (!index) index = buildIndex(ctx.data());
  results = search(index, input.value);
  active = results.length ? 0 : -1;
  render();
}

function choose(i) {
  const r = results[i]; if (!r) return;
  close(); input.blur();
  ctx.open(r.key);
}

function close() { list.hidden = true; input.setAttribute('aria-expanded', 'false'); }

/** Wire the search box. ctx: { data() → {records, stories, towns, pois}, open(key) }. */
export function initSearch(root, context) {
  ctx = context; box = root;
  input = root.querySelector('input'); list = root.querySelector('.search-results');
  let timer = 0;
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 60); });
  input.addEventListener('focus', () => { if (input.value.trim().length >= 2) run(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && results.length) { e.preventDefault(); active = (active + 1) % results.length; render(); }
    else if (e.key === 'ArrowUp' && results.length) { e.preventDefault(); active = (active - 1 + results.length) % results.length; render(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (results.length) choose(Math.max(0, active)); }
    else if (e.key === 'Escape') { if (!list.hidden) { close(); } else { input.value = ''; input.blur(); } }
    e.stopPropagation();   // keep the timeline's arrow-key shortcuts out of the box
  });
  list.addEventListener('mousedown', (e) => { const li = e.target.closest('[data-i]'); if (li) { e.preventDefault(); choose(+li.dataset.i); } });
  document.addEventListener('mousedown', (e) => { if (!box.contains(e.target)) close(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '') && !document.activeElement?.isContentEditable) {
      e.preventDefault(); input.focus(); input.select();
    }
  });
}

/** Re-render the open list in the new language. */
export function relabelSearch() { if (list && !list.hidden) render(); }
