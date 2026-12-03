// Time model for the atlas.
// A moment is a decimal year `t`. From 1488 on, the slider snaps to whole months
// (t = year + (month-1)/12); before that it snaps to years, centuries or 10,000-year
// steps. Deep-past dates are astronomical years (negative = BCE); "years ago" is
// counted from PRESENT_REF.

export const PRESENT_REF = 2000;
export const T_MIN = -3_000_000;
export const T_MAX = 2023 + 11 / 12; // December 2023

// Piecewise, non-linear track (plan §6): 6% + 6% + 8% for the deep past, 80% for 1488–2023.
export const SEGMENTS = [
  { t0: -3_000_000, t1: -100_000, f0: 0.00, f1: 0.06, unit: 10_000 },
  { t0: -100_000, t1: 1, f0: 0.06, f1: 0.12, unit: 100 },
  { t0: 1, t1: 1488, f0: 0.12, f1: 0.20, unit: 1 },
  { t0: 1488, t1: 2024, f0: 0.20, f1: 1.00, unit: 1 / 12 },
];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function segForT(t) {
  for (const s of SEGMENTS) if (t < s.t1) return s;
  return SEGMENTS[SEGMENTS.length - 1];
}
function segForFrac(f) {
  for (const s of SEGMENTS) if (f < s.f1) return s;
  return SEGMENTS[SEGMENTS.length - 1];
}

export function tToFrac(t) {
  t = clamp(t, T_MIN, 2024);
  const s = segForT(t);
  return s.f0 + ((t - s.t0) / (s.t1 - s.t0)) * (s.f1 - s.f0);
}

export function fracToT(f) {
  f = clamp(f, 0, 1);
  const s = segForFrac(f);
  return s.t0 + ((f - s.f0) / (s.f1 - s.f0)) * (s.t1 - s.t0);
}

/** Snapping unit (in years) at time t. */
export function unitAt(t) { return segForT(t).unit; }

/** Snap to the slider's resolution: months from 1488, else years / centuries / 10 ka. */
export function snap(t) {
  t = clamp(t, T_MIN, T_MAX);
  if (t >= 1488) return Math.round(t * 12) / 12;
  const u = unitAt(t);
  return clamp(Math.round(t / u) * u, T_MIN, T_MAX);
}

export function monthIndex(t) { return Math.floor(t * 12 + 1e-6); }
export function yearMonth(t) {
  const mi = monthIndex(t);
  return { y: Math.floor(mi / 12), m: ((mi % 12) + 12) % 12 + 1 };
}
export function fromYearMonth(y, m = 1) { return y + (m - 1) / 12; }

/** Parse "YYYY", "YYYY-MM", "YYYY-MM-DD" or "-NNNNN" (astronomical year). */
export function parseDate(s) {
  if (s == null) return null;
  const str = String(s);
  const neg = str.startsWith('-');
  const [y, m, d] = str.replace(/^-/, '').split('-').map(Number);
  return { y: neg ? -y : y, m: m || null, d: d || null };
}

/** Start of the period a date string names, as decimal year. */
export function dateStartT(s) {
  const p = parseDate(s);
  return p.y + (p.m ? (p.m - 1) / 12 : 0);
}
/** End (exclusive) of the period a date string names. */
export function dateEndT(s) {
  const p = parseDate(s);
  return p.m ? p.y + p.m / 12 : p.y + 1;
}

/** Time span [s, e) of a record, at month resolution for dated records. */
export function recordSpan(rec) {
  const s = dateStartT(rec.start);
  const e = dateEndT(rec.end ?? rec.start);
  return { s, e: Math.max(e, s + (s >= 1488 ? 1 / 12 : 1)) };
}

export function yearsAgo(t) { return PRESENT_REF - t; }

/** Round a large "years ago" figure to two significant figures for display. */
export function roundYearsAgo(n) {
  if (n < 1000) return Math.round(n);
  const mag = 10 ** (Math.floor(Math.log10(n)) - 1);
  return Math.round(n / mag) * mag;
}

/** Slider value for a date-token like "1891-12", "1220" or "-71000". */
export function tokenToT(tok) {
  if (!/^-?\d{1,7}(-\d{1,2})?$/.test(tok)) return null;
  return dateStartT(tok);
}
export function tToToken(t) {
  if (t >= 1488) { const { y, m } = yearMonth(t); return `${y}-${String(m).padStart(2, '0')}`; }
  return String(Math.round(t));
}
