#!/usr/bin/env node
// Unit tests for the time model and lifecycle rules, run against the real seed data.
// Usage: node scripts/test-engine.mjs
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { tToFrac, fracToT, snap, T_MIN, T_MAX, fromYearMonth, recordSpan, tokenToT, tToToken, roundYearsAgo } from '../js/time.js';
import { visualState, nameAt, eventTimes } from '../js/lifecycle.js';
import { parseDate as readTypedDate } from '../js/minical.js';
import { buildIndex, search, norm } from '../js/search.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const index = JSON.parse(readFileSync(join(ROOT, 'data/index.json'), 'utf8'));
const records = index.files.flatMap(f => JSON.parse(readFileSync(join(ROOT, 'data', f), 'utf8')));
const byId = new Map(records.map(r => [r.id, r]));
const ym = fromYearMonth;
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log(`✓ ${name}`); };
const vs = (id, t, mode = 'upto') => visualState(byId.get(id), t, { mode, lang: 'en' });

test('track mapping is monotonic and invertible', () => {
  let prev = -Infinity;
  for (let f = 0; f <= 1.0000001; f += 0.0025) {
    const t = fracToT(f);
    assert.ok(t > prev - 1e-9, `monotonic at ${f}`);
    assert.ok(Math.abs(tToFrac(t) - f) < 1e-9, `invertible at ${f}`);
    prev = t;
  }
  assert.equal(tToFrac(1488), 0.2);
  assert.equal(tToFrac(T_MIN), 0);
});

test('snapping: months from 1488, years before, coarser in the deep past', () => {
  assert.equal(snap(ym(1891, 12) + 0.01), ym(1891, 12));
  assert.equal(snap(1220.4), 1220);
  assert.equal(snap(-71040), -71000);
  assert.equal(snap(-2_345_678), -2_350_000);
  assert.equal(snap(9999), T_MAX);
});

test('URL date tokens round-trip', () => {
  assert.equal(tToToken(ym(1891, 12)), '1891-12');
  assert.equal(tokenToT('1891-12'), ym(1891, 12));
  assert.equal(tokenToT('-71000'), -71000);
  assert.equal(tokenToT('nonsense'), null);
  assert.equal(roundYearsAgo(73_000), 73_000);
  assert.equal(roundYearsAgo(73_456), 73_000);
});

test('record spans cover the whole month of a dated event', () => {
  const { s, e } = recordSpan(byId.get('evt-1838-ncome'));
  assert.equal(s, ym(1838, 12));
  assert.ok(Math.abs(e - 1839) < 1e-9);
});

test('prominence 5: hidden before, active (pulsing) in its month, landmark forever after', () => {
  assert.equal(vs('evt-1838-ncome', ym(1838, 11)), null);
  const during = vs('evt-1838-ncome', ym(1838, 12));
  assert.equal(during.style, 'active'); assert.equal(during.pulse, true);
  assert.equal(vs('evt-1838-ncome', ym(1990, 1)).style, 'landmark');
  assert.equal(vs('evt-1838-ncome', ym(1838, 12), 'period').style, 'active');
  assert.equal(vs('evt-1838-ncome', ym(1839, 1), 'period'), null);
});

test('prominence 3: ghost for 50 years, then hidden', () => {
  assert.equal(vs('evt-1497-da-gama-natal', ym(1540, 1)).style, 'ghost');
  assert.equal(vs('evt-1497-da-gama-natal', ym(1560, 1)), null);
});

test('multi-day events stay active across their span', () => {
  assert.equal(vs('evt-1880-paardekraal-gathering', ym(1880, 12)).style, 'active');
  assert.equal(vs('evt-1994-election', ym(1994, 4)).style, 'active');
  assert.equal(vs('law-1834-cape-emancipation', ym(1836, 6)).style, 'active');
  assert.equal(vs('law-1834-cape-emancipation', ym(1839, 1)).style, 'landmark');
});

test('sites: hidden before construction, scaffold while building, ceremony pulse, standing after', () => {
  assert.equal(vs('site-paardekraal-monument', ym(1889, 12)), null);
  assert.equal(vs('site-paardekraal-monument', ym(1890, 6)).style, 'scaffold');
  const unveil = vs('site-paardekraal-monument', ym(1891, 12));
  assert.equal(unveil.style, 'standing'); assert.equal(unveil.pulse, true);
  assert.equal(vs('site-paardekraal-monument', ym(1950, 1)).pulse, false);
  assert.equal(vs('site-castle-of-good-hope', ym(1670, 1)).style, 'scaffold');
  assert.equal(vs('site-castle-of-good-hope', ym(1679, 5)).style, 'standing');
  assert.equal(vs('site-fort-harlech', ym(1901, 1)).style, 'scaffold');
  assert.equal(vs('site-fort-harlech', ym(1903, 1)).style, 'standing');
  assert.equal(vs('site-castle-of-good-hope', ym(1950, 1), 'period'), null);
});

test('places relabel as names change (Lyttelton → Verwoerdburg → Centurion)', () => {
  const c = byId.get('plc-centurion');
  assert.equal(nameAt(c, ym(1950, 1)), 'Lyttelton');
  assert.equal(nameAt(c, ym(1980, 1)), 'Verwoerdburg');
  assert.equal(nameAt(c, ym(1995, 5)), 'Verwoerdburg');
  assert.equal(nameAt(c, ym(1995, 6)), 'Centurion');
  assert.equal(vs('plc-centurion', ym(1900, 1)), null);
  assert.equal(vs('plc-centurion', ym(1967, 1)).label, 'Verwoerdburg');
});

test('people appear only in the months their appearances cover', () => {
  assert.equal(vs('app-kruger-1891-12-paardekraal', ym(1891, 11)), null);
  assert.equal(vs('app-kruger-1891-12-paardekraal', ym(1891, 12)).style, 'person');
  assert.equal(vs('app-kruger-1891-12-paardekraal', ym(1892, 1)), null);
  assert.equal(vs('app-mandela-1962-08-howick', ym(1962, 8)).style, 'person');
  assert.equal(vs('per-paul-kruger', ym(1891, 12)), null, 'person records are not map markers');
});

test('deep past: Blombos becomes visible around 73,000 years ago', () => {
  assert.equal(vs('evt-blombos-drawing', -80000), null);
  assert.equal(vs('evt-blombos-drawing', -71000).style, 'active');
  assert.equal(vs('evt-blombos-drawing', 1500).style, 'muted');
});

test('event stepping list is sorted and includes site phases', () => {
  const times = eventTimes(records);
  for (let i = 1; i < times.length; i++) assert.ok(times[i] > times[i - 1]);
  assert.ok(times.includes(ym(1891, 12)), 'Paardekraal unveiling month is a step target');
});

test('the mini calendar reads typed dates in English and Afrikaans', () => {
  assert.deepEqual(readTypedDate('16 Dec 1838'), { y: 1838, m: 12, d: 16 });
  assert.deepEqual(readTypedDate('16 Desember 1838'), { y: 1838, m: 12, d: 16 });
  assert.deepEqual(readTypedDate('1838-12-16'), { y: 1838, m: 12, d: 16 });
  assert.deepEqual(readTypedDate('16/12/1838'), { y: 1838, m: 12, d: 16 });
  assert.deepEqual(readTypedDate('Mei 1902'), { y: 1902, m: 5 });
  assert.deepEqual(readTypedDate('1652'), { y: 1652 });
  assert.deepEqual(readTypedDate('1000 BCE'), { y: -999 });
  assert.deepEqual(readTypedDate('100 ka'), { y: -98000 });
  assert.equal(readTypedDate('31 Feb 1900'), null);
  assert.equal(readTypedDate('29 Feb 1900'), null);
  assert.deepEqual(readTypedDate('29 Feb 2000'), { y: 2000, m: 2, d: 29 });
  assert.equal(readTypedDate('hello'), null);
});

test('search finds records by any word of the name, in both languages, as the viewer types', () => {
  const recs = [
    { id: 'evt-1880-siege-of-standerton', kind: 'event', title: 'Siege of Standerton', start: '1880-12-30', i18n: { af: { title: 'Beleg van Standerton' } } },
    { id: 'evt-1838-ncome', kind: 'battle', title: 'Battle of Blood River / Ncome', start: '1838-12-16', i18n: { af: { title: 'Slag van Bloedrivier / Ncome' } } },
    { id: 'per-nelson-mandela', kind: 'person', title: 'Nelson Mandela', start: '1918-07-18', summary: 'President of South Africa.' },
    { id: 'evt-1962-mandela-arrested', kind: 'event', title: 'Mandela arrested near Howick', start: '1962-08-05' },
  ];
  const ix = buildIndex({ records: recs, stories: [], towns: [{ qid: 'Q1', name_en: 'Standerton' }], pois: [] });
  const ids = (q) => search(ix, q).map(r => r.key);
  assert.ok(ids('standerton').includes('rec:evt-1880-siege-of-standerton'));
  assert.ok(ids('Siege of Standerton')[0] === 'rec:evt-1880-siege-of-standerton');
  assert.ok(ids('stander').includes('rec:evt-1880-siege-of-standerton'), 'part of a word is enough');
  assert.equal(ids('bloedrivier')[0], 'rec:evt-1838-ncome', 'Afrikaans names are searched');
  assert.equal(ids('mandela')[0], 'rec:per-nelson-mandela', 'a person comes before events that mention them');
  assert.ok(ids('president south').includes('rec:per-nelson-mandela'), 'summary words are searched at a lower rank');
  assert.equal(norm("Cronjé's"), 'cronjes');
  assert.deepEqual(ids('x'), []);
});

console.log(`\n${passed} test groups passed.`);
