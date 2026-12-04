// Shared constants: categories and their colours, eras, repository links.
import { fromYearMonth } from './time.js';

export const REPO = 'divan-vdb/sa-history-atlas';
export const REPO_URL = `https://github.com/${REPO}`;
// Donations: paste the owner's own payment link here (a PayFast "Pay Now" or payment-request link, a GitHub
// Sponsors page, etc.). While it is empty the Support button stays hidden. Never put bank details here.
export const DONATE_URL = '';

/** The 16 category layers of plan §9, in order, with map colours. */
export const CATEGORIES = [
  { id: 'deep-past', color: '#c09a5b' },
  { id: 'exploration', color: '#2f9bd6' },
  { id: 'african-kingdoms', color: '#f08c00' },
  { id: 'settlers-slavery-migration', color: '#9c5ec2' },
  { id: 'wars', color: '#e0352b' },
  { id: 'camps', color: '#8a9aa3' },
  { id: 'leaders', color: '#3a6fd9' },
  { id: 'laws', color: '#a6b830' },
  { id: 'borders-symbols', color: '#d4ad2a' },
  { id: 'economy', color: '#1fa37a' },
  { id: 'disasters', color: '#ff6b35' },
  { id: 'landmarks', color: '#b0825e' },
  { id: 'infrastructure', color: '#7b8cf0' },
  { id: 'discoveries', color: '#00bcd4' },
  { id: 'nature', color: '#5fbf3a' },
  { id: 'sport', color: '#ffcc00' },
  { id: 'crime-justice', color: '#b8c4cc' },
  { id: 'resistance', color: '#e91e63' },
  { id: 'culture-faith', color: '#26a69a' },
  { id: 'families', color: '#d2a184' },
  { id: 'claims', color: '#d05ce3' },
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
