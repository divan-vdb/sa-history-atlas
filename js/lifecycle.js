// Visibility & persistence rules for markers at the selected time (plan §6, §6.1, §6.2).
// Pure functions: given a record, a time t and options, return how it should look,
// or null when it is hidden.
import { recordSpan, dateStartT, dateEndT, unitAt, parseDate } from './time.js';

/**
 * @typedef {Object} Visual
 * @property {'active'|'landmark'|'muted'|'ghost'|'fading'|'scaffold'|'standing'|'damaged'|'ruin'|'place'|'person'} style
 * @property {number} opacity   0..1
 * @property {boolean} pulse    true in the month a prominent record begins or a ceremony happens
 * @property {0|1|2} labelTier  0 = label at every zoom, 1 = mid zoom, 2 = close zoom
 * @property {string} [label]   label override (e.g. a place's name at time t)
 */

const tolerance = (t) => (t < 1488 ? unitAt(t) / 2 : 0);
const tierFor = (prom, active) => {
  if (prom >= 5) return 0;
  if (prom >= 4) return active ? 0 : 1;
  if (prom >= 3) return active ? 1 : 2;
  return 2;
};

/** Is t inside the record's own span? */
export function isActive(rec, t) {
  const { s, e } = recordSpan(rec);
  const tol = tolerance(t);
  return t >= s - tol && t < e + tol;
}

/** Name of a place (or site) at time t, from names_over_time. */
export function nameAt(rec, t, lang = 'en') {
  const list = rec.names_over_time;
  if (!list?.length) return null;
  let current = list[0];
  for (const n of list) {
    const from = dateStartT(n.from);
    const to = n.to ? dateStartT(n.to) : Infinity;
    if (t >= from && t < to) { current = n; break; }
    if (t >= from) current = n;
  }
  return (lang === 'af' && current.name_af) || current.name;
}

function persistOverride(rec, t, since) {
  const p = rec.persist ?? 'auto';
  if (p === 'auto') return undefined;
  if (p === 'never') return null;
  if (p === 'always') return { style: 'landmark', opacity: 0.85, pulse: false, labelTier: tierFor(rec.prominence, false) };
  if (p.startsWith('until:')) {
    const until = dateStartT(p.slice(6));
    return t < until ? { style: 'muted', opacity: 0.6, pulse: false, labelTier: tierFor(rec.prominence, false) } : null;
  }
  return undefined;
}

/** Generic rule table for events, battles, laws, polities, … */
function genericState(rec, t, mode) {
  const { s, e } = recordSpan(rec);
  const tol = tolerance(t);
  if (t < s - tol) return null;
  const prom = rec.prominence ?? 3;
  if (t < e + tol) {
    const firstUnit = t < s + Math.max(tol, 1 / 12) + 1e-9;
    return { style: 'active', opacity: 1, pulse: prom >= 4 && firstUnit, labelTier: tierFor(prom, true) };
  }
  if (mode === 'period') return null;
  const since = t - e;
  const o = persistOverride(rec, t, since);
  if (o !== undefined) return o;
  switch (prom) {
    case 5: return { style: 'landmark', opacity: 0.9, pulse: false, labelTier: 0 };
    case 4: return { style: 'muted', opacity: 0.6, pulse: false, labelTier: 1 };
    case 3: return since < 50 ? { style: 'ghost', opacity: 0.35, pulse: false, labelTier: 2 } : null;
    case 2: return since < 10 ? { style: 'fading', opacity: Math.max(0.08, 0.6 * (1 - since / 10)), pulse: false, labelTier: 2 } : null;
    default: return null;
  }
}

/** Landmarks: appear at construction, solid on completion, ruin after removal (plan §6.2). */
export function siteState(rec, t, mode) {
  const phases = [...(rec.phases ?? [])].sort((a, b) => dateStartT(a.date) - dateStartT(b.date));
  const tol = tolerance(t);
  let current = null;
  for (const p of phases) {
    if (p.type === 'planned') continue;
    if (dateStartT(p.date) <= t + tol) current = p;
  }
  if (!current) return null;
  const prom = rec.prominence ?? 3;
  const ceremony = phases.some(p => ['unveiled', 'opened', 'completed'].includes(p.type) &&
    t >= dateStartT(p.date) - tol && t < dateEndT(p.date) + tol);
  let style;
  switch (current.type) {
    case 'construction':
      style = current.date_to && t >= dateEndT(current.date_to) ? 'standing' : 'scaffold';
      break;
    case 'damaged': style = 'damaged'; break;
    case 'removed': case 'destroyed': style = 'ruin'; break;
    default: style = 'standing';
  }
  if (mode === 'period' && style !== 'scaffold' && !ceremony) return null;
  const opacity = style === 'ruin' ? 0.45 : style === 'scaffold' ? 0.8 : 1;
  const label = nameAt(rec, t);
  return { style, opacity, pulse: ceremony, labelTier: tierFor(prom, ceremony), ...(label ? { label } : {}) };
}

/** Places exist from their founding; their label follows names_over_time. */
export function placeState(rec, t, mode, lang) {
  const { s } = recordSpan(rec);
  if (t < s) return null;
  const changedNow = (rec.names_over_time ?? []).some(n => {
    const f = dateStartT(n.from); return t >= f && t < dateEndT(n.from);
  });
  return { style: 'place', opacity: 1, pulse: changedNow, labelTier: tierFor(rec.prominence ?? 3, changedNow), label: nameAt(rec, t, lang) };
}

/** People appear only while a dated appearance or stay covers the month (plan §6.1). */
export function appearanceState(rec, t) {
  if (!isActive(rec, t)) return null;
  return { style: 'person', opacity: 1, pulse: false, labelTier: 1 };
}

/**
 * Main entry point.
 * @param {object} rec
 * @param {number} t      selected time (decimal year, snapped)
 * @param {object} opts   { mode: 'upto' | 'period', lang }
 * @returns {Visual|null}
 */
export function visualState(rec, t, opts = {}) {
  const mode = opts.mode ?? 'upto';
  switch (rec.kind) {
    case 'person': case 'office-term': case 'symbol': case 'claim': case 'route':
      return null; // not drawn as map markers (yet)
    case 'site': return siteState(rec, t, mode);
    case 'place': return placeState(rec, t, mode, opts.lang);
    case 'appearance': return appearanceState(rec, t);
    default: return genericState(rec, t, mode);
  }
}

/** Sorted list of record start times, for ±1 event stepping and the density strip. */
export function eventTimes(records) {
  const set = new Set();
  for (const r of records) {
    if (['person', 'appearance'].includes(r.kind)) continue;
    set.add(recordSpan(r).s);
    for (const p of r.phases ?? []) set.add(dateStartT(p.date));
  }
  return [...set].sort((a, b) => a - b);
}

export { parseDate };
