// Interface strings (assets/i18n/*.json) and bilingual record content (plan D16).
import { parseDate, yearMonth, yearsAgo, roundYearsAgo } from './time.js';

export const LANGS = ['en', 'af'];
let dict = {};
let lang = 'en';
const cache = {};

export async function loadLang(l) {
  lang = LANGS.includes(l) ? l : 'en';
  if (!cache[lang]) {
    const res = await fetch(`assets/i18n/${lang}.json`);
    if (!res.ok) throw new Error(`i18n ${lang}: HTTP ${res.status}`);
    cache[lang] = await res.json();
  }
  dict = cache[lang];
  document.documentElement.lang = lang;
  return dict;
}

export function getLang() { return lang; }

/** t('panel.tier', {t: 'A'}) */
export function t(key, vars) {
  let v = key.split('.').reduce((o, k) => (o == null ? o : o[k]), dict);
  if (v == null) return key;
  if (vars && typeof v === 'string') v = v.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`));
  return v;
}

/** Fill every element carrying data-i18n / data-i18n-attr="attr:key;attr:key". */
export function applyStatic(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-attr]').forEach(el => {
    for (const pair of el.dataset.i18nAttr.split(';')) {
      const [attr, key] = pair.split(':');
      if (attr && key) el.setAttribute(attr.trim(), t(key.trim()));
    }
  });
}

// ---------------------------------------------------------------- record content
/** Localised top-level field of a record (title, summary, detail, loc_note, activity, role). */
export function tr(rec, field) {
  if (lang === 'af') {
    const af = rec?.i18n?.af;
    if (field === 'loc_note') return af?.loc_note ?? rec?.loc?.note;
    if (af && af[field] != null) return af[field];
  }
  return field === 'loc_note' ? rec?.loc?.note : rec?.[field];
}
/** Localised nested field: obj.label / obj.label_af */
export function trx(obj, field) {
  if (!obj) return '';
  if (lang === 'af' && obj[`${field}_af`] != null) return obj[`${field}_af`];
  return obj[field] ?? '';
}

// ---------------------------------------------------------------- numbers & dates
export function fmtNumber(n) {
  return new Intl.NumberFormat(lang === 'af' ? 'af' : 'en-GB').format(n);
}

function yearLabel(y) {
  if (y < 1) return t('dates.years_ago', { n: fmtNumber(roundYearsAgo(yearsAgo(y))) });
  if (y < 1000) return t('dates.ce', { y });
  return String(y);
}

/** Full date for cards: "16 December 1838" / "16 Desember 1838", per precision. */
export function fmtDate(str, precision) {
  const p = parseDate(str);
  if (!p) return '';
  let out;
  if (p.y < 1) out = yearLabel(p.y);
  else if (p.d && (precision === 'day' || !precision)) out = `${p.d} ${t('months.long')[p.m - 1]} ${yearLabel(p.y)}`;
  else if (p.m && precision !== 'year' && precision !== 'decade' && precision !== 'century') out = `${t('months.long')[p.m - 1]} ${yearLabel(p.y)}`;
  else out = yearLabel(p.y);
  if (precision === 'approx' || precision === 'decade' || precision === 'century') out = t('dates.approx', { d: out });
  return out;
}

export function fmtRange(start, end, precision) {
  const a = fmtDate(start, precision);
  if (!end || end === start) return a;
  return t('dates.range', { a, b: fmtDate(end, precision) });
}

/** Slider readout: "December 1891", "1220", "73,000 years ago" (months in full, owner 4 Dec). */
export function fmtSlider(tv) {
  if (tv >= 1488) {
    const { y, m } = yearMonth(tv);
    return `${t('months.long')[m - 1]} ${y}`;
  }
  return yearLabel(Math.round(tv));
}
