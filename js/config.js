// Shared constants: categories and their colours, eras, repository links.
import { fromYearMonth } from './time.js';

export const REPO = 'divan-vdb/sa-history-atlas';
export const REPO_URL = `https://github.com/${REPO}`;

/** The 16 category layers of plan §9, in order, with map colours. */
export const CATEGORIES = [
  { id: 'deep-past', color: '#8c6d3f' },
  { id: 'exploration', color: '#2a7f9e' },
  { id: 'african-kingdoms', color: '#b5651d' },
  { id: 'settlers-slavery-migration', color: '#7a5195' },
  { id: 'wars', color: '#b3282d' },
  { id: 'camps', color: '#455a64' },
  { id: 'leaders', color: '#1f4e79' },
  { id: 'laws', color: '#4f6d2f' },
  { id: 'borders-symbols', color: '#c08a00' },
  { id: 'economy', color: '#2e8b57' },
  { id: 'disasters', color: '#e0662d' },
  { id: 'landmarks', color: '#6b4f3a' },
  { id: 'infrastructure', color: '#5c6bc0' },
  { id: 'discoveries', color: '#0097b2' },
  { id: 'nature', color: '#7cb342' },
  { id: 'sport', color: '#f2a900' },
  { id: 'crime-justice', color: '#3e2723' },
  { id: 'resistance', color: '#c2185b' },
  { id: 'culture-faith', color: '#00897b' },
  { id: 'families', color: '#8d6e63' },
  { id: 'claims', color: '#8e24aa' },
];
export const CAT_COLOR = Object.fromEntries(CATEGORIES.map(c => [c.id, c.color]));

/** Era chips (plan §6). `start` is where the chip jumps to. */
export const ERAS = [
  { id: 'deep-past', start: -3_000_000 },
  { id: 'first-contacts', start: 1488 },
  { id: 'voc-cape', start: fromYearMonth(1652, 4) },
  { id: 'british-cape', start: fromYearMonth(1795, 9) },
  { id: 'mfecane-trek', start: 1820 },
  { id: 'republics-minerals', start: 1854 },
  { id: 'anglo-boer-war', start: fromYearMonth(1899, 10) },
  { id: 'union', start: fromYearMonth(1910, 5) },
  { id: 'apartheid', start: fromYearMonth(1948, 5) },
  { id: 'democracy', start: fromYearMonth(1994, 4) },
];

export const SPEEDS = [
  { id: '1m', monthsPerSec: 1 },
  { id: '6m', monthsPerSec: 6 },
  { id: '1y', monthsPerSec: 12 },
  { id: '5y', monthsPerSec: 60 },
  { id: '10y', monthsPerSec: 120 },
  { id: '25y', monthsPerSec: 300 },
];

export const DEFAULT_T = fromYearMonth(1891, 12);
export const INK = '#2b2620';
export const PAPER = '#f6f0e1';
