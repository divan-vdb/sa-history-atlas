import { addLights } from './coastal-lights.js?v=ps1';
import { loadPlaceStories } from './placestory.js?v=ps1';
// Boot, shared state and URL hash (#y1891-12/site-paardekraal-monument/af).
import { loadLang, getLang, t, tr, applyStatic, LANGS } from './i18n.js';
import { initSearch, relabelSearch } from './search.js?v=coast53';
import { snap, tokenToT, tToToken, recordSpan, dateStartT } from './time.js';
import { polityNameFor } from './polities.js';
import { loadSides } from './sides.js';
import { eventTimes, visualState } from './lifecycle.js';
import { initCatWidget, render as renderCatWidget } from './catwidget.js';
import { initPeopleWidget, render as renderPeopleWidget } from './peoplewidget.js';
import * as insight from './insight.js';
import * as regionPanel from './regionpanel.js?v=philippolis1861';
import * as ocean from './ocean.js?v=nooverlap1';
import { initWhereabouts } from './whereabouts.js';
import * as replicas from './replicas.js?v=vm6';
import { CATEGORIES, DEFAULT_T, REPO_URL, DONATE_URL } from './config.js';
import * as mapView from './map.js?v=vegkop1984';
import { initTimeline } from './timeline.js';
import { relabelWorld } from './world.js';
import { initPanels, openRecord, openChooser, openPoi, openStory, openEntry, close as closePanel, currentId, markPhase, markStoryStep } from './panels.js?v=ps1';
import { initCalendar, openCalendar, indexDays } from './calendar.js';
import { initMiniCal, render as renderMiniCal } from './minical.js?v=nooverlap1';
import * as story from './story.js';
import * as battle from './battle.js';
import * as sound from './sound.js';
import { hasViewer, openViewer } from './replica-viewer.js?v=vm6';
import { buildLinkIndex } from './autolink.js';
import { lifeStory } from './lifestory.js';
import { initFilters, toggle as toggleFilters, render as renderFilters, setCount } from './filters.js';
let ctxRef = null; // the panel callbacks, also used by the storyline bar
let replicaUi = null; // the 3D replica chip (relabelled on language change)

const topojson = window.topojson;
const REC_ID = /^(evt|pol|site|per|app|plc|law|sym|clm|rte|off|auto)-[a-z0-9-]+$/;

const state = {
  t: DEFAULT_T,
  lang: 'en',
  mode: 'upto',
  cats: new Set(CATEGORIES.map(c => c.id)),
  showPeople: true,
  ref: { regions: true, catchments: false, borders: true, provinces: true, physical: true, places: true, poi: true },
  sound: false,
  selected: null,
};

const db = { records: [], byId: new Map(), sources: new Map(), people: new Map(), backlinks: new Map(), mapRecords: [], times: [], starts: [] };
let timeline;

// ---------------------------------------------------------------- preferences & hash
/** The categories that existed when preferences stored the visible set (before D20). */
const LEGACY_CATS = ['deep-past', 'exploration', 'african-kingdoms', 'settlers-slavery-migration', 'wars', 'camps', 'leaders', 'laws',
  'borders-symbols', 'economy', 'disasters', 'landmarks', 'resistance', 'culture-faith', 'families', 'claims'];
function readPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem('atlas.prefs') || '{}');
    if (p.mode) state.mode = p.mode;
    if (typeof p.showPeople === 'boolean') state.showPeople = p.showPeople;
    if (p.ref) Object.assign(state.ref, p.ref);
    if (typeof p.sound === 'boolean') state.sound = p.sound;
    // Hidden categories are stored, so categories added later start visible.
    if (Array.isArray(p.hiddenCats)) state.cats = new Set(CATEGORIES.map(c => c.id).filter(id => !p.hiddenCats.includes(id)));
    else if (Array.isArray(p.cats)) state.cats = new Set(CATEGORIES.map(c => c.id).filter(id => p.cats.includes(id) || !LEGACY_CATS.includes(id)));
    if (LANGS.includes(p.lang)) state.lang = p.lang;
    else state.lang = 'en';   // English by default (owner, 9 Dec 2026); Afrikaans when the viewer picks it
  } catch { /* storage can be unavailable; defaults stay */ }
}
function savePrefs() {
  try {
    localStorage.setItem('atlas.prefs', JSON.stringify({ mode: state.mode, showPeople: state.showPeople, ref: state.ref, sound: state.sound, hiddenCats: CATEGORIES.map(c => c.id).filter(id => !state.cats.has(id)), lang: state.lang }));
  } catch { /* ignore */ }
}
function parseHash() {
  const out = {};
  for (const tok of decodeURIComponent(location.hash.slice(1)).split('/').filter(Boolean)) {
    if (tok.startsWith('y')) { const tv = tokenToT(tok.slice(1)); if (tv != null) out.t = snap(tv); }
    else if (LANGS.includes(tok)) out.lang = tok;
    else if (REC_ID.test(tok)) out.rec = tok;
  }
  return out;
}
function hashFor(id = state.selected) {
  return `#${[`y${tToToken(state.t)}`, id, state.lang].filter(Boolean).join('/')}`;
}
let hashTimer = 0;
function writeHash() {
  clearTimeout(hashTimer);
  hashTimer = setTimeout(() => {
    const h = hashFor();
    if (h !== location.hash) history.replaceState(null, '', h);
  }, timeline?.isPlaying() ? 1200 : 250);
}
export function permalink(id) { return `${location.origin}${location.pathname}${hashFor(id)}`; }

// ---------------------------------------------------------------- data
// Data files carry a stamp of their content (data/index.json "rev", written by scripts/stamp-data.mjs), so a browser
// downloads a file again only when it has changed, not after every release (owner's go-ahead, 18 Dec 2026). The index
// itself is tiny and always fetched fresh. A file without a current stamp is revalidated with the server instead, and
// ?v=anything in the page address still forces fresh copies of everything.
let revs = null;
async function getJSON(url) {
  const isData = url.startsWith('data/');
  const force = new URL(location.href).searchParams.get('v');
  let target = url, opts;
  if (url === 'data/index.json') { target = `${url}?t=${Date.now()}`; opts = { cache: 'no-store' }; }
  else if (isData) {
    const rev = force || revs?.[url.slice(5)];
    if (rev) { target = new URL(url, document.baseURI); target.searchParams.set('r', rev); }
    opts = rev && !force ? undefined : { cache: 'no-cache' };
  }
  const res = await fetch(target, opts);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

async function loadData() {
  const index = await getJSON('data/index.json');
  revs = index.rev ?? null;
  const [sources, ...files] = await Promise.all([getJSON(`data/${index.sources}`), ...index.files.map(f => getJSON(`data/${f}`))]);
  for (const s of sources) db.sources.set(s.id, s);
  for (const list of files) for (const r of list) { db.records.push(r); db.byId.set(r.id, r); }
  for (const r of db.records) if (r.kind === 'person') db.people.set(r.id, r);
  // backlinks: records that reference this one
  const addBack = (from, to) => { if (!db.backlinks.has(to)) db.backlinks.set(to, new Set()); db.backlinks.get(to).add(from); };
  for (const r of db.records) {
    for (const id of [...(r.related ?? []), ...(r.commemorates ?? [])]) addBack(r.id, id);
    for (const p of r.people ?? []) addBack(r.id, typeof p === 'string' ? p : p.id);
    if (r.kind === 'appearance' && r.person) addBack(r.id, r.person);
  }
  // typed links (D29): reverse index, so each record can show what led to it
  db.linksIn = new Map();
  for (const r of db.records) for (const l of r.links ?? []) {
    if (!db.linksIn.has(l.to)) db.linksIn.set(l.to, []);
    db.linksIn.get(l.to).push({ from: r.id, link: l });
  }
  // storylines (D29)
  try { db.stories = await getJSON('data/stories.json'); } catch { db.stories = []; }
  try { db.facts = await getJSON('data/facts.json'); } catch { db.facts = {}; }   // "did you know" (D37), by Wikipedia title
  // checked summaries and facts for the region panel (owner, 15 Dec 2026), by region id or group
  db.regions = new Map(); try { for (const x of await getJSON('data/regions.json')) db.regions.set(x.id, x); } catch { /* none yet */ }
  // milestones of the British presence, over the ocean (owner, 15 Dec 2026)
  try { db.british = await getJSON('data/british-presence.json'); } catch { db.british = []; }
  // the treks and other major happenings over the ocean (owner, 15 Dec 2026, request 45)
  try { db.headlines = await getJSON('data/headlines.json'); } catch { db.headlines = []; }
  db.storiesByRec = new Map();
  for (const st of db.stories) for (const id of new Set([...(st.records ?? []), ...st.steps.map(s => s.record).filter(Boolean)])) {
    if (!db.storiesByRec.has(id)) db.storiesByRec.set(id, []);
    db.storiesByRec.get(id).push(st);
  }
  db.mapRecords = [...db.records, ...syntheticAppearances()].filter(r => r.loc);
  db.times = eventTimes(db.records);
  db.starts = db.records.filter(r => !['person', 'appearance'].includes(r.kind)).map(r => recordSpan(r).s);
}

/** Events list their participants; each becomes an appearance on the map (plan §5). */
function syntheticAppearances() {
  const explicit = new Set(db.records.filter(r => r.kind === 'appearance').map(r => `${r.person}|${Math.floor(dateStartT(r.start) * 12)}`));
  const out = [];
  const make = (src, pref, date, endDate, loc) => {
    const pid = typeof pref === 'string' ? pref : pref.id;
    if (!db.people.has(pid) || !loc) return;
    const key = `${pid}|${Math.floor(dateStartT(date) * 12)}`;
    if (explicit.has(key)) return;
    explicit.add(key);
    out.push({
      id: `auto-${src.id}-${pid}`, kind: 'appearance', synthetic: true, person: pid,
      title: `${db.people.get(pid).title}: ${src.title}`, start: date, end: endDate ?? date, date_precision: src.date_precision ?? 'day',
      loc, activity: (typeof pref === 'object' && pref.role) || src.title, role: undefined, event: src.id,
      cats: src.cats, prominence: src.prominence, summary: src.summary, status: src.status, sources: src.sources,
      i18n: { af: { title: `${tr(db.people.get(pid), 'title')}: ${src.i18n?.af?.title ?? src.title}`, summary: src.i18n?.af?.summary ?? src.summary,
        activity: (typeof pref === 'object' && pref.role_af) || src.i18n?.af?.title || src.title } },
    });
  };
  for (const r of db.records) {
    if (r.kind === 'appearance' || r.kind === 'person') continue;
    // a site's own people are linked to it, not dated (a monument outlives the people it honours); its phases place them
    if (r.kind !== 'site') for (const p of r.people ?? []) make(r, p, r.start, r.end, r.loc);
    for (const ph of r.phases ?? []) for (const p of ph.people ?? []) make(r, p, ph.date, ph.date_to, r.loc);
  }
  return out;
}

async function loadGeo() {
  const topo = await getJSON('geo/base.topo.json');
  const out = {};
  for (const name of Object.keys(topo.objects)) out[name] = topojson.feature(topo, topo.objects[name]);
  try { out.anim = await getJSON('geo/anim.geojson'); } catch { out.anim = null; } // dams and routes that animate (D20)
  try { out.places = await getJSON('geo/places.geojson'); } catch { out.places = null; } // towns and cities
  try { out.biomes = await getJSON('geo/biomes.geojson'); } catch { out.biomes = null; } // biome boundaries for the board texture
  try { out.poi = await getJSON('geo/poi.geojson'); } catch { out.poi = null; } // points of interest (Wikipedia, unverified)
  try { const saho = await getJSON('geo/saho-places.geojson'); if (out.poi) out.poi.features.push(...saho.features); } catch { /* optional: SAHO places (D36) */ }
  try { db.media = await getJSON('data/media.json'); } catch { db.media = {}; } // open-licence images for records
  try { out.sea = await getJSON('geo/sea.geojson'); } catch { out.sea = null; }               // depth, currents, oceans (D30)
  try { out.mountains = await getJSON('geo/mountains.geojson'); } catch { out.mountains = null; } // ranges and peaks (D33)
  try { out.water = await getJSON('geo/water.geojson'); } catch { out.water = null; }         // flood outlines (D31)
  try { out.polities = await getJSON('geo/polities.geojson'); } catch { out.polities = null; } // historical regions (owner, 8 Dec 2026)
  return out;
}

// ---------------------------------------------------------------- actions
function refresh() {
  mapView.update(db.mapRecords, state);
  ocean.updateOcean(state.t, state.lang);
  replicaUi?.refresh();
  renderCatWidget();
  renderPeopleWidget();
  timeline?.render();
  renderMiniCal();
  writeHash();
}

// atlas records by month and day, for the mini calendar (built once; titles follow the language)
let dayIdx = null;
function monthDays(y, m) {
  if (!dayIdx) {
    dayIdx = new Map();
    const add = (date, r, k) => {
      if (!date || date.length < 10 || date.startsWith('-')) return;
      const key = date.slice(0, 7);
      if (!dayIdx.has(key)) dayIdx.set(key, []);
      dayIdx.get(key).push({ d: +date.slice(8, 10), r, k });
    };
    for (const r of db.records) {
      if (r.kind === 'appearance') continue;
      if (r.kind === 'person') { add(r.born?.date, r, 'born'); add(r.died?.date, r, 'died'); } else add(r.start, r, '');
    }
  }
  const out = new Map();
  for (const e of dayIdx.get(`${y}-${String(m).padStart(2, '0')}`) ?? []) {
    const title = e.k ? `${tr(e.r, 'title')} ${t(`calendar.${e.k}_tail`)}` : tr(e.r, 'title');
    if (!out.has(e.d)) out.set(e.d, []);
    out.get(e.d).push({ id: e.r.id, cat: e.r.cats?.[0], title });
  }
  return out;
}
/** Open a storyline: its card on the right and its numbered markers and path on the map. */
function showStoryById(id) {
  const st = db.stories.find(s => s.id === id); if (!st) return;
  navPush(`story:${st.id}`, state.lang === 'af' && st.title_af ? st.title_af : st.title);
  state.selected = null; mapView.setCallout(null); battle.hideBattle();
  openStory(st); story.showStory(st); insight.hide(); sound.sfx('open'); refresh();
}

function openFromCalendar(id) {
  const r = db.byId.get(id); if (!r) return;
  timeline.pause(); if (r.kind !== 'person') setTime(recordSpan(r).s); selectRecord(id, { fly: !!r.loc });
}

function setTime(tv, opts = {}) {
  const s = snap(tv);
  if (s === state.t && !opts.force) return;
  state.t = s;
  refresh();
}

// ---- reading history for the cards (Back / Forward at the top of the panel, like a browser)
const nav = { stack: [], i: -1, moving: false };
function navPush(key, title) {
  if (nav.moving) return;
  if (nav.stack[nav.i]?.key === key) return;
  nav.stack = nav.stack.slice(0, nav.i + 1); nav.stack.push({ key, title });
  if (nav.stack.length > 80) nav.stack.shift();
  nav.i = nav.stack.length - 1;
}
function navState() {
  return { back: nav.i > 0, fwd: nav.i < nav.stack.length - 1, backTitle: nav.stack[nav.i - 1]?.title, fwdTitle: nav.stack[nav.i + 1]?.title };
}
function navGo(d) {
  const e = nav.stack[nav.i + d]; if (!e) return;
  nav.i += d; nav.moving = true;
  try { openKey(e.key, { fly: true }); } finally { nav.moving = false; }
}
/** Open a search result (js/search.js): a record at its own date, a storyline, a town or a point of interest. */
function openSearchResult(key) {
  const [kind, ...rest] = key.split(':'); const id = rest.join(':');
  if (kind === 'rec') { openFromCalendar(id); return; }
  if (kind === 'town') {
    const p = mapView.townByQid(id), c = mapView.townPoint(id); if (!p) return;
    if (p.from && state.t < recordSpan({ start: String(p.from) }).s) { timeline.pause(); setTime(recordSpan({ start: String(p.from) }).s); }
    openTownCard(p, { fit: true });
    return;
  }
  openKey(key, { fly: true });
}

/** Open whatever a link points at: a record, a storyline, a point of interest or a town. */
// Confirmed duplicate generic POIs: keep canonical dated records and redirect legacy links.
const canonicalPoi = new Map([['saho:P-0066081', 'site-voortrekker-monument']]);
// Explicit identity matches; imported SAHO positions for these two monuments are erroneous.
const genericPoiAliases = new Map([["saho:P-0150449","Q3642870"],["saho:P-0124682","light-jesser-point"],["saho:P-0066116","Q3642870"],['saho:P-0066118', 'Q5905499'], ['saho:P-0066247', 'Q2507848']]);

function openKey(key, opts = {}) {
  const [kind, ...rest] = key.split(':'); const id = rest.join(':');
  if (kind === 'rec') { const r = db.byId.get(id) ?? db.mapRecords.find(x => x.id === id); selectRecord(id, { fly: !!(opts.fly && r?.loc) }); }
  else if (kind === 'story') ctxRef.onStory(id);
  else if (kind === 'poi') { const canonical = canonicalPoi.get(id); if (canonical && db.byId.has(canonical)) { selectRecord(canonical, { fly: !!opts.fly }); return; } const p = mapView.poiByQid(genericPoiAliases.get(id) ?? id) ?? mapView.poiByQid(id); if (p) { if (p.coast && state.t < p.year) { timeline.pause(); setTime(recordSpan({start:String(p.year)}).s); } openPoiCard(p); if (opts.fly) mapView.flyTo({ loc: { lng: p.lng, lat: p.lat, precision: 'town' } }); } }
  else if (kind === 'town') { const p = mapView.townByQid(id); if (p) openTownCard(p); }
}

/** Where a place is: the region it lay in at the viewer's date, the province today, and (towns) the outline's epoch. */
function whereFor(lng, lat, town) {
  const reg = polityNameFor({ loc: { lng, lat } }, state.t, state.lang);
  const prov = mapView.provinceAt(lng, lat);
  const ep = town ? mapView.outlineEpoch(state.t) : null;
  return { region: reg?.name ?? null, province: prov ? (state.lang === 'af' ? prov.properties.name_af : prov.properties.name_en) : null,
    outline: ep, outline_early: town && state.t < 1975 };
}
let openPlace = null;   // the point of interest or town whose card is open: { kind, p }

async function openTownCard(p, opts = {}) {
  navPush(`town:${p.qid}`, state.lang === 'af' && p.name_af ? p.name_af : (p.name_en ?? p.label));
  const c = mapView.townPoint(p.qid);
  openPlace = { kind: 'town', p };
  mapView.setFocus(c ? { lng: c[0], lat: c[1], qid: p.qid, town: true, fit: opts.fit !== false } : null);
      if (!db.townText) { try { db.townText = await getJSON('data/town-text.json'); } catch { db.townText = {}; } }
      const tx = db.townText[p.qid] ?? {};
      const key = tx.url?.includes('/wiki/') ? decodeURIComponent(tx.url.split('/wiki/')[1]) : null;
      if (!db.sahoLinks) { try { db.sahoLinks = await getJSON('data/saho-links.json'); } catch { db.sahoLinks = {}; } }
      const town = { qid: p.qid, name: p.name_en ?? p.label, name_af: p.name_af, kind: 'town', cat: 'landmarks', year: p.from ?? null, year_src: p.from_src ?? (p.from ? 'wikidata' : null), ...tx, saho_url: db.sahoLinks[p.qid] ?? null, facts: (key && db.facts[key]) || [], getSource: (id) => db.sources.get(id),
        where: c ? whereFor(c[0], c[1], true) : null };
      await loadPlaceStories(getJSON);
      openPoi(town); insight.showPoi(town);
      state.selected = null; mapView.setCallout(null); battle.hideBattle(); sound.sfx('select'); refresh();
    }

async function openPoiCard(p) {
  if (!p) return;
  navPush(`poi:${p.qid}`, state.lang === 'af' && p.name_af ? p.name_af : p.name);
  openPlace = { kind: 'poi', p };
  mapView.setFocus({ lng: p.lng, lat: p.lat, qid: p.qid, town: false });
      if (!db.poiText) { try { db.poiText = await getJSON('data/poi-text.json'); } catch { db.poiText = {}; } }
      await loadPlaceStories(getJSON);
      openPoi({ ...p, ...(db.poiText[p.qid] ?? {}), where: whereFor(p.lng, p.lat, false) }); insight.showPoi({ ...p, ...(db.poiText[p.qid] ?? {}) });
      state.selected = null; mapView.setCallout(null); battle.hideBattle(); sound.sfx('select'); refresh();
    }

function selectRecord(id, opts = {}) {
  const rec = db.byId.get(id) ?? db.mapRecords.find(r => r.id === id);
  if (!rec) return;
  navPush(`rec:${rec.id}`, tr(rec, 'title'));
  openPlace = null; mapView.setFocus(null);
  state.selected = rec.kind === 'person' ? null : rec.id;
  openRecord(rec);
  mapView.setCallout(rec.kind === 'person' ? null : rec);
  if (rec.battle) battle.showBattle(rec); else battle.hideBattle();
  insight.showRecord(rec);
  sound.sfx('select');
  if (opts.fly) mapView.flyTo(rec);
  refresh();
}

/** Era banner over the map: the era and the date, like a game HUD. */
function updateHud(tv, label, era) {
  const hud = document.getElementById('hud-era');
  if (!hud) return;
  hud.querySelector('.era-name').textContent = t(`eras.${era}`);
  hud.querySelector('.era-date').textContent = label;
}

function setSound(on) {
  state.sound = on;
  sound.setOn(on);
  const b = document.getElementById('btn-sound');
  if (b) {
    b.setAttribute('aria-pressed', String(on));
    b.title = t(on ? 'nav.sound_off' : 'nav.sound_on');
    b.querySelector('.snd-on').hidden = !on; b.querySelector('.snd-off').hidden = on;
  }
  savePrefs();
}

function onMapSelect(ids) {
  if (ids.length === 1) { selectRecord(ids[0]); return; }
  const recs = ids.map(id => db.mapRecords.find(r => r.id === id)).filter(Boolean);
  openChooser(recs);
}

async function setLang(lang) {
  state.lang = lang;
  const sl = document.getElementById('sel-lang'); if (sl) sl.value = lang;
  await loadLang(lang);
  applyStatic();
  document.title = `${t('app.title')} · ${t('app.tagline')}`;
  mapView.setLanguage(lang);
  battle.relabel();
  relabelWorld(); relabelSearch(); regionPanel.relabelRegion(); ocean.relabelOcean(); story.relabelStory(); renderPeopleWidget(); renderMiniCal(true); replicaUi?.relabel(lang); if (state.selected) insight.showRecord(db.byId.get(state.selected) ?? db.mapRecords.find(r => r.id === state.selected));
  timeline.applyLang();
  renderFilters();
  const open = currentId();
  if (open) openRecord(db.byId.get(open) ?? db.mapRecords.find(r => r.id === open));
  refresh();
  savePrefs();
}

function initChrome() {
  const selLang = document.getElementById('sel-lang');
  selLang.value = state.lang;
  selLang.addEventListener('change', () => { if (selLang.value !== state.lang) setLang(selLang.value); });
  document.getElementById('btn-filters').addEventListener('click', () => toggleFilters());
  const about = document.getElementById('about');
  document.getElementById('btn-about').addEventListener('click', () => about.showModal());
  about.addEventListener('click', (e) => { if (e.target === about || e.target.closest('[data-action="close"]')) about.close(); });
  document.getElementById('about-repo').href = REPO_URL;
  // Support button: shown only once the owner has set a payment link in js/config.js
  if (DONATE_URL) {
    for (const id of ['btn-donate', 'about-donate-link']) { const a = document.getElementById(id); if (a) { a.href = DONATE_URL; a.hidden = false; } }
    const p = document.getElementById('about-donate'); if (p) p.hidden = false;
  }
  const contrib = document.getElementById('contribute');
  const openContrib = () => { about.close(); contrib.showModal(); };
  document.getElementById('btn-contribute')?.addEventListener('click', openContrib);
  document.getElementById('about-contribute')?.addEventListener('click', (e) => { e.preventDefault(); openContrib(); });
  contrib.addEventListener('click', (e) => { if (e.target === contrib || e.target.closest('[data-action="close"]')) contrib.close(); });
  contrib.querySelector('#c-issues').href = `${REPO_URL}/issues`;
  contrib.querySelector('#c-guide').href = `${REPO_URL}/blob/main/docs/CONTRIBUTING.md`;
  contrib.querySelector('#c-new').href = `${REPO_URL}/issues/new?labels=suggestion`;
  document.getElementById('btn-sound').addEventListener('click', () => setSound(!state.sound));
  window.addEventListener('hashchange', () => {
    const h = parseHash();
    if (h.lang && h.lang !== state.lang) setLang(h.lang);
    if (h.t != null) setTime(h.t);
    if (h.rec && h.rec !== state.selected) selectRecord(h.rec, { fly: true });
  });
}

// ---------------------------------------------------------------- boot
async function boot() {
  readPrefs();
  const fromHash = parseHash();
  if (fromHash.lang) state.lang = fromHash.lang;
  if (fromHash.t != null) state.t = fromHash.t;
  await loadLang(state.lang);
  applyStatic();
  document.title = `${t('app.title')} · ${t('app.tagline')}`;

  const [geo, , , lights] = await Promise.all([loadGeo(), loadData(), loadSides(), getJSON('data/lighthouses.json').catch(() => [])]);
  if (geo.poi) {
    addLights(geo.poi, lights);
    const poiIds = new Set(geo.poi.features.map(f => f.properties.qid));
    geo.poi.features = geo.poi.features.filter(f => !db.byId.has(canonicalPoi.get(f.properties.qid)) && !poiIds.has(genericPoiAliases.get(f.properties.qid)));
  }
  initWhereabouts(geo);
  // the card runs from just under the top bar to the bottom of the window (owner, 15 Dec 2026)
  const topbar = document.querySelector('.topbar');
  const setTopH = () => document.documentElement.style.setProperty('--top-h', `${Math.round(topbar.getBoundingClientRect().bottom + 10)}px`);
  new ResizeObserver(setTopH).observe(topbar); addEventListener('resize', setTopH); setTopH();   // nearest town, river, mountains and province for the battle and incident cards

  initPanels(document.getElementById('panel'), ctxRef = {
    getRecord: (id) => db.byId.get(id) ?? db.mapRecords.find(r => r.id === id),
    getSource: (id) => db.sources.get(id),
    backlinks: (id) => [...(db.backlinks.get(id) ?? [])],
    onOpen: (id) => selectRecord(id),
    onLink: (key) => openKey(key, { fly: true }),
    onNav: (d) => navGo(d),
    navState,
    onClose: () => { state.selected = null; openPlace = null; mapView.setFocus(null); mapView.setCallout(null); battle.hideBattle(); story.hideStory(); insight.hide(); refresh(); },
    // [X] or Esc: back to the default map, the whole country with nothing highlighted (owner, 9 Dec 2026)
    onDismiss: () => mapView.fitBoard({ animate: true }),
    // "Take me to this time period" on a point of interest or a town: the year it was founded, built or dated
    onPoiTime: () => {
      const o = openPlace; const y = o?.kind === 'town' ? o.p.from : o?.p.year; if (y == null) return;
      timeline.pause(); setTime(recordSpan({ start: String(y) }).s);
      if (o.kind === 'town') openTownCard(o.p, { fit: false }); else openPoiCard(o.p);
    },
    onPoiFly: () => {
      const o = openPlace; if (!o) return;
      if (o.kind === 'town') { mapView.setFocus(null); openTownCard(o.p, { fit: true }); }
      else mapView.flyTo({ loc: { lng: o.p.lng, lat: o.p.lat, precision: 'exact' } });
    },
    storiesFor: (id) => {
      const list = db.storiesByRec.get(id) ?? [];
      const r = db.byId.get(id);
      if (r?.kind !== 'person') return list;
      const ls = lifeStory(r, db.records);            // the person's life as a storyline, built on the fly
      if (!ls) return list;
      if (!db.stories.includes(ls)) db.stories.push(ls);
      return [ls, ...list];
    },
    linksTo: (id) => db.linksIn.get(id) ?? [],
    onStory: (id) => showStoryById(id),
    onStoryStep: (id, n) => {
      const st = db.stories.find(s => s.id === id); const sp = st?.steps.find(s => s.n === n); if (!sp) return;
      timeline.pause(); setTime(dateStartT(sp.date));
      story.showStory(st, n); markStoryStep(n);
      if (sp.loc) mapView.flyTo({ loc: { lng: sp.loc[0], lat: sp.loc[1], precision: 'town' } });
      sound.sfx('phase');
    },
    onStoryNav: (d) => {
      const a = story.activeStory(); const st = a && db.stories.find(s => s.id === a.id); if (!st) return;
      const n = Math.max(1, Math.min(st.steps.length, (a.n || 0) + d));
      if (n !== a.n) ctxRef.onStoryStep(st.id, n);
    },
    onEntryFly: (e) => { if (e.lng != null) mapView.flyTo({ loc: { lng: e.lng, lat: e.lat, precision: 'town' } }); },
    getMedia: (id) => db.media?.[id] ?? null,
    onBattle: (rec, act, n) => { if (act === 'play') { insight.hide(); battle.play(rec); return; } if (act === 'enter') { insight.hide(); battle.enter(rec); return; } else if (act === 'leave') battle.leave(); else if (act === 'phase') { if (!battle.currentPhase()) battle.enter(rec); battle.setPhase(n); } },
    sfx: (name) => sound.sfx(name),
    hasReplica: (id) => !!replicas.replicaFor(id),
    hasModel3d: (id) => hasViewer(id),
    onModel3d: (rec) => { insight.hide(); openViewer(rec.id, { lang: state.lang, tr: (k, fb) => { const v = t(k); return v === k ? fb : v; } }); },
    onViewer: (id) => { insight.hide(); openViewer(id, { lang: state.lang, tr: (k, fb) => { const v = t(k); return v === k ? fb : v; } }); },
    onReplica: (rec) => {
      if (rec.id === 'site-vegkop-monument' && state.t < replicas.replicaFor(rec.id).from) {
        timeline.pause(); setTime(recordSpan({start:'1984-10-10'}).s);
      }
      insight.hide(); if (window.matchMedia('(max-width: 760px)').matches) closePanel(); replicas.viewReplica(rec.id); }, // on phones the sheet would hide it
    goToDate: (rec) => { timeline.pause(); setTime(recordSpan(rec).s); },
    flyTo: (rec) => mapView.flyTo(rec),
    permalink,
  });
  insight.initInsight(document.querySelector('.stage'), {
    getRecord: (id) => db.byId.get(id) ?? db.mapRecords.find(r => r.id === id),
    storiesFor: (id) => db.storiesByRec.get(id) ?? [],
    linksTo: (id) => db.linksIn.get(id) ?? [],
    getMedia: (id) => db.media?.[id] ?? null,
    onOpen: (id) => selectRecord(id, { fly: true }),
    onStory: (id) => ctxRef.onStory(id),
  });
  initCatWidget(document.querySelector('.stage'), state, () => { renderFilters(); savePrefs(); refresh(); }, () => {
    // markers of each category on the map at the current date (whatever the filters say)
    const n = {};
    for (const r of db.mapRecords) {
      if (!r.loc || r.kind === 'appearance') continue;
      if (!visualState(r, state.t, { mode: state.mode, lang: state.lang })) continue;
      for (const c of r.cats) n[c] = (n[c] ?? 0) + 1;
    }
    return n;
  });
  // people in the order they first appear on the timeline (owner, 8 Dec 2026)
  initPeopleWidget(document.querySelector('.stage'), {
    people: db.people,
    appearances: () => db.mapRecords.filter(r => r.kind === 'appearance'),
    getT: () => state.t,
    onOpen: (id) => selectRecord(id),
    onGoTo: (id, tv, ev) => { timeline?.pause(); setTime(tv); selectRecord(ev && db.byId.has(ev) ? ev : id, { fly: !!ev }); },
  });
  initFilters(document.getElementById('filters'), state, () => {
    mapView.setReference(state.ref);
    mapView.setPoiVisible(state.ref.poi);
    refresh();
    savePrefs();
  });

  timeline = initTimeline(document.getElementById('timeline'), {
    getT: () => state.t,
    setT: (tv) => setTime(tv),
    eventTimes: () => db.times,
    recordStarts: () => db.starts,
    onPlayStop: () => writeHash(),
    onRender: updateHud,
    onCalendar: (y, m, mode) => { timeline.pause(); openCalendar(y, m, mode); },
  });
  initCalendar({
    getJSON,
    recordDays: (prefix) => {
      const out = [];
      for (const r of db.records) {
        if (r.kind === 'appearance') continue;
        const add = (date, title) => { if (date?.startsWith(prefix) && date.length >= 10) out.push({ date: date.slice(0, 10), type: 'rec', id: r.id, title, cat: r.cats?.[0] }); };
        if (r.kind === 'person') { add(r.born?.date, `${tr(r, 'title')} ${t('calendar.born_tail')}`); add(r.died?.date, `${tr(r, 'title')} ${t('calendar.died_tail')}`); }
        else add(r.start, tr(r, 'title'));
      }
      return out;
    },
    onRecord: (id) => openFromCalendar(id),
    onEntry: (e) => {
      timeline.pause(); setTime(dateStartT(e.date));
      state.selected = null; mapView.setCallout(null); battle.hideBattle(); story.hideStory();
      const key = /wikipedia\.org\/wiki\//.test(e.ref ?? '') ? decodeURIComponent(e.ref.split('/wiki/')[1]) : null;
      openEntry({ ...e, facts: (key && db.facts[key]) || [] }, (id) => db.sources.get(id)); refresh();
    },
  });
  // the month of days in the map's corner, always showing (owner, 9 Dec 2026)
  initMiniCal(document.querySelector('.stage'), {
    getT: () => state.t,
    setT: (tv) => setTime(tv),
    pause: () => timeline.pause(),
    monthDays,
    indexDays,
    catOn: (c) => !c || state.cats.has(c),
    catsKey: () => [...state.cats].sort().join(','),
    selectedId: () => state.selected,
    onRecord: (id) => openFromCalendar(id),
    onFull: (y, m, d) => openCalendar(y, m, 'month', d),
  });
  await mapView.initMap(document.getElementById('map'), geo, {
    getRecord: (id) => db.byId.get(id) ?? db.mapRecords.find(r => r.id === id),
    onSelect: onMapSelect,
    onReplicaHit: point => {
      const id=replicas.vegkopAt(point);
      if (!id || !ctxRef) return false;
      ctxRef.onModel3d(db.byId.get(id));
      return true;
    },
    onCount: setCount,
    people: db.people,
    animRecords: [...db.byId.values()].filter(r => r.anim),
    worldRecords: [...db.byId.values()].filter(r => r.voyage || r.water),
    placeRecords: db.records.filter(r => r.kind === 'place'),
    onTown: (p) => openTownCard(p),
    onPoi: (p) => openPoiCard(p),
    onRegion: (id) => regionPanel.showRegion(id),
  });
  regionPanel.initRegionPanel(document.querySelector('.stage'), {
    records: () => db.records,
    openRecord: (id) => openFromCalendar(id),
    setYear: (y) => { timeline.pause(); setTime(y, { force: true }); },
    fitBounds: (b) => mapView.fitRegion(b),
    regionText: (id, group) => db.regions.get(id) ?? db.regions.get(group) ?? null,
    getSource: (id) => db.sources.get(id),
  });
  ocean.initOcean(mapView.getMap(), { british: db.british, headlines: db.headlines, records: db.mapRecords, stories: db.stories },
    { openRecord: (id) => openFromCalendar(id), openStory: (id) => showStoryById(id) });
  mapView.setReference(state.ref);
  mapView.setPoiVisible(state.ref.poi);
  // links inside card text (Wikipedia-style): every record, storyline, point of interest and town by name
  { let aliases = {}; try { aliases = await getJSON('data/links/aliases.json'); } catch { /* none */ }
    const ld = mapView.linkData(), recs = new Map();
    for (const r of [...db.records, ...db.byId.values(), ...db.people.values()]) if (r?.id) recs.set(r.id, r);
    buildLinkIndex({ records: [...recs.values()], stories: db.stories, pois: ld.pois, towns: ld.towns, aliases }); }
  replicaUi = replicas.initReplicas(mapView.getMap(), document.querySelector('.stage'), { t: (k, fb) => { const v = t(k); return v === k ? fb : v; }, getLang: () => state.lang, getT: () => state.t });
  story.initStory(mapView.getMap(), document.querySelector('.stage'), (n) => {
    const a = story.activeStory(); if (!a) return;
    if (n < 0) { story.hideStory(); closePanel(); refresh(); return; }
    ctxRef.onStoryStep(a.id, n);
  });
  battle.initBattle(mapView.getMap(), document.querySelector('.stage'), {
    onPhase: (n) => markPhase(n),
    sfx: (name) => sound.sfx(name),
    battleMood: (on) => sound.battleMood(on),
  });

  initChrome();
  initSearch(document.querySelector('.topbar .search'), {
    data: () => { const ld = mapView.linkData(); return { records: db.records, stories: db.stories, towns: ld.towns, pois: ld.pois }; },
    open: (key) => openSearchResult(key),
  });
  applyStatic();
  setSound(false); // browsers allow sound only after a click; the viewer turns it on
  document.body.classList.remove('loading');
  refresh();
  if (fromHash.rec) selectRecord(fromHash.rec, { fly: true });
  window.atlas = { state, db, setTime, selectRecord, openKey, map: mapView.getMap() }; // handy for debugging in the console
}

boot().catch((e) => {
  console.error(e);
  document.body.classList.remove('loading');
  const msg = document.getElementById('boot-error');
  msg.hidden = false;
  msg.textContent = `${t('app.load_error')} (${e.message})`;
});
