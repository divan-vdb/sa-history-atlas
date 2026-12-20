#!/usr/bin/env node
// Validates every data file against schema/record.schema.json plus the accuracy
// rules of the master plan (§7) and the bilingual rule (D16).
// Usage: node scripts/validate-data.mjs        (exit code 1 on any error)
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { stamps } from './stamp-data.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'data');
const errors = [];
const warnings = [];
const err = (where, msg) => errors.push(`✗ ${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`! ${where}: ${msg}`);

const schema = JSON.parse(readFileSync(join(ROOT, 'schema/record.schema.json'), 'utf8'));
const ajv = new Ajv2020({ allErrors: true, strict: false });
ajv.addSchema(schema);
const validateRecord = ajv.getSchema(schema.$id);
const validateSource = ajv.getSchema(`${schema.$id}#/$defs/source`);

// ---------------------------------------------------------------- file format
function readLines(file) {
  const path = join(DATA, file);
  const text = readFileSync(path, 'utf8');
  const lines = text.replace(/\n$/, '').split('\n');
  if (lines[0] !== '[' || lines[lines.length - 1] !== ']') {
    err(file, 'must start with a line "[" and end with a line "]" (one record per line)');
  }
  const body = lines.slice(1, -1);
  body.forEach((line, i) => {
    const last = i === body.length - 1;
    const trimmed = last ? line : line.replace(/,$/, '');
    if (!last && !line.endsWith(',')) err(`${file}:${i + 2}`, 'record line must end with a comma');
    if (last && line.endsWith(',')) err(`${file}:${i + 2}`, 'last record must not end with a comma');
    try {
      const v = JSON.parse(trimmed);
      if (typeof v !== 'object' || Array.isArray(v)) err(`${file}:${i + 2}`, 'each line must be one JSON object');
    } catch (e) {
      err(`${file}:${i + 2}`, `not one JSON object per line (${e.message})`);
    }
  });
  try { return JSON.parse(text); } catch (e) { err(file, `invalid JSON: ${e.message}`); return []; }
}

const index = JSON.parse(readFileSync(join(DATA, 'index.json'), 'utf8'));
// auxiliary files that are not record files: images for records, text for the points of interest
const AUX = new Set(['media.json', 'poi-text.json', 'stories.json', 'town-text.json', 'facts.json', 'saho-links.json', 'factions.json', 'regions.json', 'british-presence.json', 'headlines.json', 'place-stories.json', 'lighthouses.json', 'model-specs.json']);
const onDisk = readdirSync(DATA).filter(f => f.endsWith('.json') && f !== 'index.json' && f !== index.sources && !AUX.has(f));
for (const f of onDisk) if (!index.files.includes(f)) err('data/index.json', `${f} exists but is not listed`);
for (const f of index.files) if (!existsSync(join(DATA, f))) err('data/index.json', `${f} is listed but missing`);
// content stamps (scripts/stamp-data.mjs): a stale stamp only means visitors revalidate that file, so it is a warning
{ const now = stamps(), old = index.rev ?? {};
  const stale = Object.keys(now).filter(f => old[f] !== now[f]);
  if (stale.length) warn('data/index.json', `content stamps out of date for ${stale.length} file(s) (${stale.slice(0, 4).join(', ')}${stale.length > 4 ? ' …' : ''}); run node scripts/stamp-data.mjs`); }

// ---------------------------------------------------------------- sources
const sources = readLines(index.sources);
const srcById = new Map();
for (const s of sources) {
  if (!validateSource(s)) for (const e of validateSource.errors) err(`sources/${s.id}`, `${e.instancePath} ${e.message}`);
  if (srcById.has(s.id)) err(`sources/${s.id}`, 'duplicate source id');
  srcById.set(s.id, s);
}

// ---------------------------------------------------------------- records
const FILE_KINDS = {
  'people.json': ['person'], 'appearances.json': ['appearance'], 'places.json': ['place'], 'sites.json': ['site'],
  'laws.json': ['law'], 'polities.json': ['polity'], 'offices.json': ['office-term'], 'symbols.json': ['symbol'],
  'claims.json': ['claim'], 'routes.json': ['route'],
};
const EVENT_KINDS = ['event', 'battle', 'war', 'disaster', 'ceremony', 'economy'];
const ERA_RANGES = { '00': [-4e6, 1487], '01': [1488, 1652], '02': [1652, 1795], '03': [1795, 1836], '04': [1815, 1854],
  '05': [1854, 1899], '06': [1899, 1902], '07': [1902, 1948], '08': [1948, 1994], '09': [1994, 2023] };

const records = [];
const byId = new Map();
for (const file of index.files) {
  const list = readLines(file);
  for (const r of list) {
    const where = `${file}/${r.id ?? '?'}`;
    if (!validateRecord(r)) {
      for (const e of validateRecord.errors) {
        if (e.keyword === 'if') continue;
        err(where, `${e.instancePath || '(record)'} ${e.message}${e.params?.missingProperty ? ` (${e.params.missingProperty})` : ''}${e.params?.allowedValues ? ` ${JSON.stringify(e.params.allowedValues)}` : ''}`);
      }
    }
    const allowed = FILE_KINDS[file] ?? (file.startsWith('events-') ? EVENT_KINDS : null);
    if (allowed && !allowed.includes(r.kind)) err(where, `kind "${r.kind}" does not belong in ${file}`);
    if (byId.has(r.id)) err(where, `duplicate id (also in ${byId.get(r.id).__file})`);
    Object.defineProperty(r, '__file', { value: file, enumerable: false });
    byId.set(r.id, r);
    records.push(r);
  }
}

// ---------------------------------------------------------------- deeper checks
function parseDate(s) {
  const neg = s.startsWith('-');
  const [y, m, d] = s.replace(/^-/, '').split('-').map(Number);
  return { y: neg ? -y : y, m, d };
}
function validCalendar(s) {
  const { y, m, d } = parseDate(s);
  if (!d) return true;
  const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return d >= 1 && d <= dim;
}
function sortKey(s) { const { y, m = 0, d = 0 } = parseDate(s); return y * 10000 + m * 100 + d; }
function checkDate(where, s) { if (s && !validCalendar(s)) err(where, `${s} is not a real calendar date`); }
function checkSrc(where, list = []) {
  for (const id of list) if (!srcById.has(id)) err(where, `unknown source ${id}`);
}
function hasTierA(list = []) { return list.some(id => srcById.get(id)?.tier === 'A'); }
function checkRef(where, id) { if (id && !byId.has(id)) err(where, `reference to unknown record ${id}`); }

// D20: animation geometry lives in geo/anim.geojson, one feature per `geom` id.
let animIds = new Set();
try {
  const anim = JSON.parse(readFileSync(join(ROOT, 'geo/anim.geojson'), 'utf8'));
  animIds = new Set(anim.features.map(f => f.properties.geom));
} catch { /* no animation geometry yet */ }

const usedSources = new Set();
let waterIds = new Set();
try { waterIds = new Set(JSON.parse(readFileSync(join(ROOT, 'geo/water.geojson'), 'utf8')).features.map(f => f.properties.id)); } catch { /* no water file yet */ }
for (const r of records) {
  const where = `${r.__file}/${r.id}`;
  const walk = (v) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    else if (typeof v === 'string' && v.startsWith('src-')) usedSources.add(v);
  };
  walk(r);

  checkDate(where, r.start); checkDate(where, r.end);
  if (r.anim) {
    checkDate(`${where} anim`, r.anim.from); checkDate(`${where} anim`, r.anim.to);
    if (sortKey(r.anim.to) < sortKey(r.anim.from)) err(where, 'anim.to is before anim.from');
    if (!animIds.has(r.anim.geom)) err(where, `anim.geom ${r.anim.geom} not found in geo/anim.geojson`);
    if (r.anim.type === 'fill' && r.kind !== 'site') err(where, 'anim type "fill" is for dam sites');
  }

  if (r.end && sortKey(r.end) < sortKey(r.start)) err(where, `end ${r.end} is before start ${r.start}`);
  checkSrc(where, r.sources);

  // links (D29): targets exist, sources exist
  (r.links ?? []).forEach((l, i) => { checkRef(`${where} links[${i}]`, l.to); checkSrc(`${where} links[${i}]`, l.src); if ((l.note && !l.note_af) || (!l.note && l.note_af)) err(where, `links[${i}] needs note and note_af together`); });
  // flood water (D31): the outline exists in geo/water.geojson
  if (r.water) {
    if (!waterIds.has(r.water.geom)) err(where, `water.geom: ${r.water.geom} not found in geo/water.geojson`);
    checkSrc(`${where} water.peak`, r.water.peak_src);
    (r.water.timeline ?? []).forEach((t, i) => checkSrc(`${where} water.timeline[${i}]`, t.src));
    (r.water.marks ?? []).forEach((m, i) => checkSrc(`${where} water.marks[${i}]`, m.src));
  }
  // ships at sea (D30)
  if (r.voyage) {
    r.voyage.vessels.forEach((v, i) => checkSrc(`${where} voyage.vessels[${i}]`, v.src));
    const ds = r.voyage.track.map(p => p.date);
    if (ds.some((d, i) => i && d < ds[i - 1])) err(where, 'voyage.track dates must be in order');
  }

  // strategic battle layout: overlay file exists, every cited source exists, phases numbered 1..n
  if (r.battle) {
    const b = r.battle;
    if (r.kind !== 'battle') err(where, 'battle layout on a record that is not kind "battle"');
    if (!existsSync(join(ROOT, 'geo/battles', `${b.geom}.geojson`))) err(where, `battle.geom: geo/battles/${b.geom}.geojson not found`);
    b.sides.forEach((sd, i) => checkSrc(`${where} battle.sides[${i}]`, sd.src));
    b.phases.forEach((ph, i) => { checkSrc(`${where} battle.phases[${i}]`, ph.src); if (ph.n !== i + 1) err(where, `battle.phases[${i}].n should be ${i + 1}`); });
    for (const k of ['time_of_day', 'duration', 'weather', 'terrain', 'cause', 'negotiations']) if (b[k]) checkSrc(`${where} battle.${k}`, b[k].src);
  }

  // accuracy protocol §7.1: verified needs two independent sources, at least one Tier A
  if (r.status === 'verified') {
    if ((r.sources ?? []).length < 2) err(where, 'status "verified" needs at least two sources');
    if (!hasTierA(r.sources)) err(where, 'status "verified" needs at least one Tier-A source (else use "single-source")');
  }
  (r.figures ?? []).forEach((f, i) => {
    checkSrc(`${where} figures[${i}]`, f.src);
    if (!f.status && !(f.src.length >= 2 && hasTierA(f.src))) {
      err(`${where} figures[${i}]`, 'a figure needs two sources incl. one Tier A, or status "single-source"');
    }
  });
  (r.discrepancies ?? []).forEach((d, i) => d.values.forEach(v => checkSrc(`${where} discrepancies[${i}]`, v.src)));
  (r.perspectives ?? []).forEach((p, i) => checkSrc(`${where} perspectives[${i}]`, p.src));
  // interesting facts, debates, people involved and modern-day beacons (owner, 9 Dec 2026)
  (r.interesting_facts ?? []).forEach((f, i) => checkSrc(`${where} interesting_facts[${i}]`, f.src));
  (r.debates ?? []).forEach((d, i) => { if (d.intro_src) checkSrc(`${where} debates[${i}]`, d.intro_src); if (!!d.intro !== !!d.intro_af) err(where, `debates[${i}] needs intro and intro_af together`);
    d.parts.forEach((pt, j) => pt.points.forEach((f, k) => checkSrc(`${where} debates[${i}].parts[${j}].points[${k}]`, f.src))); });
  (r.involved ?? []).forEach((g, i) => g.people.forEach((pp, j) => { checkSrc(`${where} involved[${i}].people[${j}]`, pp.src); if (pp.id) checkRef(`${where} involved[${i}].people[${j}]`, pp.id); }));
  if (r.beacons) checkSrc(`${where} beacons`, r.beacons.src);
  if (r.place_words && !r.i18n?.af?.place_words) err(where, 'place_words needs i18n.af.place_words');
  (r.field_notes ?? []).forEach((n, i) => checkSrc(`${where} field_notes[${i}]`, n.src));
  (r.phases ?? []).forEach((p, i) => {
    checkSrc(`${where} phases[${i}]`, p.sources); checkDate(`${where} phases[${i}]`, p.date); checkDate(`${where} phases[${i}]`, p.date_to);
    if (p.date_to && sortKey(p.date_to) < sortKey(p.date)) err(`${where} phases[${i}]`, 'date_to is before date');
    (p.people ?? []).forEach(pp => checkRef(`${where} phases[${i}]`, typeof pp === 'string' ? pp : pp.id));
  });
  (r.roles ?? []).forEach((ro, i) => { checkSrc(`${where} roles[${i}]`, ro.src); checkDate(where, ro.from); checkDate(where, ro.to); });
  for (const k of ['born', 'died', 'buried']) if (r[k]) checkDate(`${where} ${k}`, r[k].date);
  (r.family ?? []).forEach((f, i) => { checkSrc(`${where} family[${i}]`, f.src); if (f.id) checkRef(`${where} family[${i}]`, f.id); });
  for (const k of ['builders_src']) if (r[k]) checkSrc(where, r[k]);
  for (const k of ['dimensions', 'status_today', 'heritage']) if (r[k]) checkSrc(`${where} ${k}`, r[k].src);
  (r.names_over_time ?? []).forEach(n => { checkDate(where, n.from); checkDate(where, n.to); });

  checkRef(where, r.person); checkRef(where, r.event);
  (r.people ?? []).forEach(p => checkRef(where, typeof p === 'string' ? p : p.id));
  (r.related ?? []).forEach(id => checkRef(where, id));
  (r.commemorates ?? []).forEach(id => checkRef(where, id));
  if (r.person && byId.get(r.person)?.kind !== 'person') err(where, `person ${r.person} is not a person record`);

  // era file check
  const m = r.__file.match(/^events-(\d\d)-/);
  if (m) {
    const [lo, hi] = ERA_RANGES[m[1]];
    const y = parseDate(r.start).y;
    if (y < lo || y > hi) warn(where, `starts in ${y}, outside the era of ${r.__file} (${lo}–${hi})`);
  }
  // translation sanity
  const af = r.i18n?.af ?? {};
  if (af.summary && af.summary === r.summary) err(where, 'Afrikaans summary is identical to English (untranslated?)');
  if (r.detail && af.detail === r.detail) err(where, 'Afrikaans detail is identical to English (untranslated?)');
  if ((r.summary ?? '').length > 700) warn(where, `summary is long (${r.summary.length} chars)`);
}

// ---------------------------------------------------------------- storylines (D29)
let stories = [];
try { stories = JSON.parse(readFileSync(join(DATA, 'stories.json'), 'utf8')); } catch (e) { if (existsSync(join(DATA, 'stories.json'))) err('data/stories.json', `invalid JSON: ${e.message}`); }
for (const st of stories) {
  const where = `stories/${st.id}`;
  for (const k of ['id', 'title', 'title_af', 'summary', 'summary_af', 'steps', 'sources']) if (!st[k]) err(where, `missing ${k}`);
  (st.records ?? []).forEach(id => checkRef(where, id));
  checkSrc(where, st.sources); (st.sources ?? []).forEach(id => usedSources.add(id));
  (st.steps ?? []).forEach((sp, i) => {
    if (sp.n !== i + 1) err(where, `steps[${i}].n should be ${i + 1}`);
    if (!sp.title_af || !sp.text_af) err(where, `steps[${i}] needs Afrikaans`);
    if (sp.record) checkRef(`${where} steps[${i}]`, sp.record);
    checkSrc(`${where} steps[${i}]`, sp.src); (sp.src ?? []).forEach(id => usedSources.add(id));
    if (sp.discrepancy) { checkSrc(`${where} steps[${i}].discrepancy`, sp.discrepancy.src); sp.discrepancy.src.forEach(id => usedSources.add(id)); }
    if (i && sp.date < st.steps[i - 1].date) err(where, `steps[${i}] is earlier than the step before it`);
  });
  for (const k of ['motives', 'findings', 'perspectives', 'cast']) (st[k] ?? []).forEach((m, i) => { checkSrc(`${where} ${k}[${i}]`, m.src); (m.src ?? []).forEach(id => usedSources.add(id)); if (m.record) checkRef(`${where} ${k}[${i}]`, m.record); });
}

// "did you know" facts (D37)
try {
  const facts = JSON.parse(readFileSync(join(DATA, 'facts.json'), 'utf8'));
  for (const [key, list] of Object.entries(facts)) list.forEach((f, i) => {
    if (!f.text || !f.text_af) err(`facts/${key}[${i}]`, 'needs text and text_af');
    checkSrc(`facts/${key}[${i}]`, f.src); (f.src ?? []).forEach(id => usedSources.add(id));
  });
} catch (e) { if (existsSync(join(DATA, 'facts.json'))) err('data/facts.json', e.message); }
// region panel texts (owner, 15 Dec 2026): keyed by a region id or group in geo/polities.geojson, both languages, sourced
const polityKeys = new Set();
try { for (const f of JSON.parse(readFileSync(join(ROOT, 'geo/polities.geojson'), 'utf8')).features) { polityKeys.add(f.properties.id); polityKeys.add(f.properties.group); } }
catch (e) { err('geo/polities.geojson', e.message); }
const NOTE_MAX = 400;
const checkPair = (where, o, k, max) => {
  if (!o?.[k] || !o?.[`${k}_af`]) err(where, `needs ${k} and ${k}_af`);
  else if (max && (o[k].length > max || o[`${k}_af`].length > max)) err(where, `${k} longer than ${max} characters in one language`);
};
if (existsSync(join(DATA, 'regions.json'))) {
  const regions = readLines('regions.json'); const seen = new Set();
  for (const r of regions) {
    const w = `regions/${r.id}`;
    if (!polityKeys.has(r.id)) err(w, 'not a region id or group in geo/polities.geojson');
    if (seen.has(r.id)) err(w, 'duplicate id'); seen.add(r.id);
    if (r.summary || r.summary_af) checkPair(w, r, 'summary', 900);
    (r.facts ?? []).forEach((f, i) => {
      checkPair(`${w}/facts[${i}]`, f, 'title', 120); checkPair(`${w}/facts[${i}]`, f, 'text', NOTE_MAX);
      if (f.status && !['verified', 'single-source', 'contested', 'claim'].includes(f.status)) err(`${w}/facts[${i}]`, `unknown status ${f.status}`);
      if (!f.src?.length) err(`${w}/facts[${i}]`, 'needs a source'); else { checkSrc(`${w}/facts[${i}]`, f.src); f.src.forEach(id => usedSources.add(id)); }
      if ((f.status ?? 'verified') === 'verified' && (f.src?.length < 2 || !hasTierA(f.src))) err(`${w}/facts[${i}]`, 'a verified fact needs two sources incl. one Tier A (else give a status)');
    });
    (r.discrepancies ?? []).forEach((d, i) => { checkPair(`${w}/discrepancies[${i}]`, d, 'text', NOTE_MAX); checkSrc(`${w}/discrepancies[${i}]`, d.src); (d.src ?? []).forEach(id => usedSources.add(id)); });
    checkSrc(w, r.src ?? []); (r.src ?? []).forEach(id => usedSources.add(id));
  }
}
// milestones of the British presence shown over the ocean (owner, 15 Dec 2026)
if (existsSync(join(DATA, 'british-presence.json'))) {
  const items = readLines('british-presence.json'); let prev = '';
  for (const m of items) {
    const w = `british-presence/${m.id}`;
    if (!/^\d{4}(-\d{2}(-\d{2})?)?$/.test(m.date ?? '')) err(w, 'date must be YYYY, YYYY-MM or YYYY-MM-DD');
    if (m.date < prev) err(w, 'milestones must be in date order'); prev = m.date;
    checkPair(w, m, 'title', 90); checkPair(w, m, 'line', 260); checkPair(w, m, 'date_label', 60);
    if (m.record && !byId.has(m.record)) err(w, `record ${m.record} not found`);
    if (!m.src?.length) err(w, 'needs a source'); else { checkSrc(w, m.src); m.src.forEach(id => usedSources.add(id)); }
    if (m.status && !['verified', 'single-source', 'contested', 'claim'].includes(m.status)) err(w, `unknown status ${m.status}`);
    if ((m.status ?? 'verified') === 'verified' && (m.src?.length < 2 || !hasTierA(m.src))) err(w, 'a verified milestone needs two sources incl. one Tier A (else give a status)');
  }
}
// white headings over the ocean for the treks and other major happenings (owner, 15 Dec 2026, request 45)
if (existsSync(join(DATA, 'headlines.json'))) {
  const items = readLines('headlines.json'); const seen = new Set();
  const storyIds = new Set(stories.map(st => st.id));
  for (const m of items) {
    const w = `headlines/${m.id}`;
    if (seen.has(m.id)) err(w, 'duplicate id'); seen.add(m.id);
    if (!['trek', 'major'].includes(m.series)) err(w, `unknown series ${m.series}`);
    for (const k of ['date', 'until']) if (m[k] != null && !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(m[k])) err(w, `${k} must be YYYY, YYYY-MM or YYYY-MM-DD`);
    if (!m.date) err(w, 'needs a date');
    if (m.until && m.until < m.date) err(w, 'until is before date');
    checkPair(w, m, 'title', 90); checkPair(w, m, 'line', 260); checkPair(w, m, 'date_label', 60);
    if (m.record && !byId.has(m.record)) err(w, `record ${m.record} not found`);
    if (m.story && !storyIds.has(m.story)) err(w, `storyline ${m.story} not found`);
    if (!m.src?.length) err(w, 'needs a source'); else { checkSrc(w, m.src); m.src.forEach(id => usedSources.add(id)); }
    if (m.status && !['verified', 'single-source', 'contested', 'claim'].includes(m.status)) err(w, `unknown status ${m.status}`);
    if ((m.status ?? 'verified') === 'verified' && (m.src?.length < 2 || !hasTierA(m.src))) err(w, 'a verified heading needs two sources incl. one Tier A (else give a status)');
  }
}
// place stories: the one standard for the story of a place (owner, 18 Dec 2026; docs/place-story-format.md)
if (existsSync(join(DATA, 'place-stories.json'))) {
  const list = readLines('place-stories.json'); const seen = new Set(); const claimed = new Map();
  const isUrl = (u) => typeof u === 'string' && /^https:\/\/[^\s]+$/.test(u);
  const checkRefs = (w, refs) => {
    for (const r of refs ?? []) {
      if (typeof r === 'string') { checkSrc(w, [r]); usedSources.add(r); }
      else if (!Array.isArray(r) || r.length !== 2 || !r[0] || !isUrl(r[1])) err(w, `a ref must be a source id or ["label", "https://…"], not ${JSON.stringify(r).slice(0, 80)}`);
    }
  };
  const checkLinks = (w, links) => {
    for (const l of links ?? []) {
      const to = typeof l === 'string' ? l : l?.to;
      if (!to) { err(w, 'a link needs a target'); continue; }
      if (/^(poi|town|story):/.test(to)) { if (typeof l === 'string') warn(w, `link ${to} has no label; write {"to": "${to}", "label": …, "label_af": …}`); else checkPair(w, l, 'label', 90); }
      else if (!byId.has(to)) err(w, `link ${to}: no such record`);
    }
  };
  // each piece of text needs its own refs or links to cards (which carry sources); the story's general refs are a fallback
  const sourced = (w, o, st) => {
    checkRefs(w, o.refs); checkLinks(w, o.links);
    if (!o.refs?.length && !o.links?.length) { if (st.refs?.length) warn(w, 'no refs of its own; relies on the story\'s sources'); else err(w, 'needs refs or links'); }
  };
  for (const st of list) {
    const w = `place-stories/${st.id}`;
    if (!/^ps-[a-z0-9-]+$/.test(st.id ?? '')) err(w, 'id must look like ps-place-name');
    if (seen.has(st.id)) err(w, 'duplicate id'); seen.add(st.id);
    const m = st.match ?? {};
    const keys = [...(m.qid ?? []).map(q => `qid:${q}`), ...(m.saho ?? []).map(q => `saho:${q}`), ...(m.records ?? []).map(q => `rec:${q}`), ...(m.names ?? []).map(q => `name:${q.toLowerCase()}`)];
    if (!keys.length) err(w, 'match needs a qid, saho id, record id or name');
    for (const k of keys) { if (claimed.has(k)) err(w, `${k} is already matched by ${claimed.get(k)}`); claimed.set(k, st.id); }
    for (const r of m.records ?? []) if (!byId.has(r)) err(w, `match record ${r} not found`);
    checkPair(w, st, 'title', 90);
    for (const [k, max] of [['sub', 120], ['heading', 90], ['hook', 300], ['intro', 400], ['place', 90]]) if (st[k] != null || st[`${k}_af`] != null) checkPair(w, st, k, max);
    checkLinks(`${w}/intro`, st.intro_links);
    for (const n of st.numbers ?? []) { checkPair(`${w}/numbers`, n, 'value', 40); checkPair(`${w}/numbers`, n, 'label', 40); }
    checkRefs(`${w}/refs`, st.refs);
    if (st.name) { checkPair(`${w}/name`, st.name, 'text', 400); if (st.name.title || st.name.title_af) checkPair(`${w}/name`, st.name, 'title', 90); sourced(`${w}/name`, st.name, st); }
    for (const [gi, g] of (st.periods ?? []).entries()) {
      checkPair(`${w}/periods/${gi}`, g, 'title', 120);
      if (!g.items?.length) err(`${w}/periods/${gi}`, 'a period needs items');
      for (const [ii, x] of (g.items ?? []).entries()) {
        const wi = `${w}/periods/${gi}/${ii}`;
        if (typeof (x.date ?? '') !== 'string') err(wi, 'date must be text, e.g. "1835", "23·06·1835" or "1950s–1960s"');
        checkPair(wi, x, 'title', 90); checkPair(wi, x, 'text', 400); sourced(wi, x, st);
      }
    }
    for (const [fi, f] of (st.facts ?? []).entries()) {
      const wf = `${w}/facts/${fi}`;
      checkPair(wf, f, 'text', 400); if (f.title || f.title_af) checkPair(wf, f, 'title', 90); sourced(wf, f, st);
      if (f.status && !['single-source', 'contested', 'claim'].includes(f.status)) err(wf, `unknown status ${f.status}`);
    }
    for (const [li, x] of (st.likeness ?? []).entries()) {
      const wl = `${w}/likeness/${li}`;
      if (!isUrl(x.url)) err(wl, 'url must be an https image address'); if (x.page && !isUrl(x.page)) err(wl, 'page must be https');
      checkPair(wl, x, 'caption', 200); if (!x.credit) err(wl, 'needs a credit (author or holder)'); if (!x.licence) err(wl, 'needs a licence');
      if (x.year != null && !Number.isInteger(x.year)) err(wl, 'year must be a whole number');
    }
    if (st.visit) { checkPair(`${w}/visit`, st.visit, 'text', 400); sourced(`${w}/visit`, st.visit, st); }
    if (st.replica) { if (st.replica.viewer) { if (!/^[A-Za-z0-9-]+$/.test(st.replica.viewer)) err(`${w}/replica`, 'viewer must be a 3D viewer id'); } else if (!existsSync(join(ROOT, st.replica.url ?? ''))) err(`${w}/replica`, `${st.replica.url} not found`); if (st.replica.note || st.replica.note_af) checkPair(`${w}/replica`, st.replica, 'note', 300); }
    for (const id of st.people ?? []) if (byId.get(id)?.kind !== 'person') err(w, `people: ${id} is not a person record`);
  }
}
// coastal lighthouses (moved out of js/coastal-lights.js, 18 Dec 2026)
if (existsSync(join(DATA, 'lighthouses.json'))) {
  const seen = new Set();
  for (const l of readLines('lighthouses.json')) {
    const w = `lighthouses/${l.id}`;
    if (!l.id || seen.has(l.id)) err(w, 'missing or duplicate id'); seen.add(l.id);
    if (!l.title || !l.place) err(w, 'needs title and place');
    if (!(l.lat < -21.5 && l.lat > -35.5 && l.lng > 16 && l.lng < 33.5)) err(w, 'coordinates outside South Africa');
    if (!Number.isInteger(l.first_light) || l.first_light < 1600 || l.first_light > 2030) err(w, 'first_light must be a year');
    if (l.end != null && !(l.end >= l.first_light)) err(w, 'end is before first light');
    if (l.ref && !/^https:\/\//.test(l.ref)) err(w, 'ref must be an https address');
    if (l.note || l.note_af) checkPair(w, l, 'note', 300);
  }
}
// 3D model specs: one per monument or heritage site; js/replicas.js turns each into a map model (docs/model-specs.md)
if (existsSync(join(DATA, 'model-specs.json'))) {
  const typesJs = (readFileSync(join(ROOT, 'js/replicas.js'), 'utf8').match(/export const SPEC_TYPES = \[([^\]]+)\]/) || [])[1] || '';
  const TYPES = new Set([...typesJs.matchAll(/'([a-z-]+)'/g)].map(m => m[1]));
  if (!TYPES.size) err('js/replicas.js', 'SPEC_TYPES not found');
  const STUFF = new Set(['sandstone', 'granite', 'marble', 'bronze', 'brick', 'concrete', 'whitewash', 'stone', 'iron', 'steel', 'wood', 'thatch', 'tile', 'slate', 'paving']);
  const DATE = /^-?\d{1,4}(-\d{2}(-\d{2})?)?$/, num = (v, lo, hi) => typeof v === 'number' && v > lo && v <= hi;
  const sitesById = new Map(records.filter(r => r.kind === 'site').map(r => [r.id, r]));
  const lightIds = new Set(existsSync(join(DATA, 'lighthouses.json')) ? readLines('lighthouses.json').map(l => l.id) : []);
  const seen = new Set();
  for (const m of readLines('model-specs.json')) {
    const w = `model-specs/${m.id}`;
    if (!m.id || seen.has(m.id)) err(w, 'missing or duplicate id'); seen.add(m.id);
    if (!/^(site|light)-[a-z0-9-]+$/.test(m.id || '') && !/^Q\d+$/.test(m.id || '')) err(w, 'id must be a site record id, a coastal light id (light-…) or a Wikidata id (Q…)');
    if (/^site-/.test(m.id || '') && !sitesById.has(m.id)) err(w, 'no site record with this id');
    if (/^light-/.test(m.id || '') && !lightIds.has(m.id)) err(w, 'no coastal light with this id in data/lighthouses.json');
    if (!m.name || !m.name_af) err(w, 'needs name and name_af');
    for (const k of ['name', 'name_af', 'notes', 'notes_af']) if (m[k] != null && String(m[k]).length > 400) err(w, `${k} is longer than 400 characters`);
    if (!TYPES.has(m.type)) err(w, `type must be one of ${[...TYPES].join(', ')}`);
    if (!(m.lat < -21.5 && m.lat > -35.5 && m.lng > 15.5 && m.lng < 33.5)) err(w, 'coordinates outside South Africa, Lesotho and Eswatini');
    if (!['exact', 'approx'].includes(m.loc_precision)) err(w, 'loc_precision must be exact or approx');
    if (!m.built && !m.unveiled && !m.known_by) err(w, 'needs built, unveiled or known_by (the map model appears from that date)');
    if (m.known_by && (m.built || m.unveiled)) err(w, 'known_by is only for objects whose building date is not known');
    for (const k of ['built', 'unveiled', 'removed', 'known_by']) if (m[k] != null && !DATE.test(String(m[k]))) err(w, `${k} must be YYYY, YYYY-MM or YYYY-MM-DD`);
    if (m.removed && String(m.removed) < String(m.unveiled || m.built || m.known_by)) err(w, 'removed is before it was built');
    if (!num(m.height_m, 0, 400)) err(w, 'height_m must be a number of metres (0–400)');
    for (const k of ['width_m', 'depth_m', 'pedestal_m']) if (m[k] != null && !num(m[k], 0, 1000)) err(w, `${k} must be metres`);
    if (m.pedestal_m != null && !(m.pedestal_m < m.height_m)) err(w, 'pedestal_m must be less than height_m');
    if (m.facing_deg != null && !(Number.isInteger(m.facing_deg) && m.facing_deg >= 0 && m.facing_deg < 360)) err(w, 'facing_deg must be a whole compass bearing 0–359');
    for (const k of ['material', 'trim', 'roof', 'figure_material', 'ground', 'band_material']) if (m[k] != null && !STUFF.has(m[k])) err(w, `${k} must be one of ${[...STUFF].join(', ')}`);
    if (m.figure != null && !['man', 'woman'].includes(m.figure)) err(w, 'figure must be man or woman');
    for (const k of ['bands', 'spans', 'graves', 'wagons']) if (m[k] != null && !(Number.isInteger(m[k]) && m[k] > 0 && m[k] <= 500)) err(w, `${k} must be a whole number`);
    if (m.depth_below_m != null && !num(m.depth_below_m, 0, 1000)) err(w, 'depth_below_m must be metres');
    if (m.centre != null && m.centre !== 'cairn') err(w, 'centre can only be "cairn"');
    if (m.tower != null && typeof m.tower !== 'boolean') err(w, 'tower must be true or false');
    if (m.shape != null && m.shape !== 'round') err(w, 'shape can only be "round"');
    if (m.style != null && m.style !== 'cape-dutch') err(w, 'style can only be "cape-dutch"');
    if (m.arch != null && !['above', 'below'].includes(m.arch)) err(w, 'arch must be "above" or "below" (the deck)');
    for (const k of ['arch_rise_m', 'pylon_m']) if (m[k] != null && !num(m[k], 0, 400)) err(w, `${k} must be metres`);
    if ((m.arch || m.arch_rise_m || m.pylon_m) && m.type !== 'bridge') err(w, 'arch, arch_rise_m and pylon_m are for bridges');
    if (!['awaiting-photos', 'photos-received', 'built'].includes(m.detail)) err(w, 'detail must be awaiting-photos, photos-received or built');
    if (m.photo_needs != null && !(Array.isArray(m.photo_needs) && m.photo_needs.every(x => typeof x === 'string' && x.length <= 120))) err(w, 'photo_needs must be a list of short strings');
    if (!Array.isArray(m.sources) || !m.sources.length || !m.sources.every(u => /^https:\/\//.test(u))) err(w, 'needs sources: a list of https addresses');
    const r = sitesById.get(m.id);
    if (r?.loc?.lat != null) {
      const dy = (m.lat - r.loc.lat) * 110.54, dx = (m.lng - r.loc.lng) * 111.32 * Math.cos(r.loc.lat * Math.PI / 180);
      if (Math.hypot(dx, dy) > 0.5) warn(w, `${Math.hypot(dx, dy).toFixed(1)} km from its site record; correct one of them`);
    }
  }
}
for (const id of srcById.keys()) if (!usedSources.has(id)) warn(`sources/${id}`, 'not cited by any record');

// ---------------------------------------------------------------- interface strings
const en = JSON.parse(readFileSync(join(ROOT, 'assets/i18n/en.json'), 'utf8'));
const af = JSON.parse(readFileSync(join(ROOT, 'assets/i18n/af.json'), 'utf8'));
const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v)) ? flat(v, `${p}${k}.`) : [[`${p}${k}`, v]]);
const enKeys = new Map(flat(en)); const afKeys = new Map(flat(af));
for (const [k, v] of enKeys) {
  if (!afKeys.has(k)) err('assets/i18n/af.json', `missing key ${k}`);
  else if (afKeys.get(k) === '' || afKeys.get(k) == null) err('assets/i18n/af.json', `empty value for ${k}`);
  if (v === '' || v == null) err('assets/i18n/en.json', `empty value for ${k}`);
}
for (const k of afKeys.keys()) if (!enKeys.has(k)) err('assets/i18n/en.json', `missing key ${k}`);

// ---------------------------------------------------------------- report
const kinds = records.reduce((a, r) => (a[r.kind] = (a[r.kind] ?? 0) + 1, a), {});
console.log(`Checked ${records.length} records in ${index.files.length} files and ${sources.length} sources.`);
console.log('By kind:', JSON.stringify(kinds));
if (warnings.length) console.log(`\n${warnings.length} warning(s):\n${warnings.join('\n')}`);
if (errors.length) { console.error(`\n${errors.length} error(s):\n${errors.join('\n')}`); process.exit(1); }
console.log('\nAll data valid ✓');
