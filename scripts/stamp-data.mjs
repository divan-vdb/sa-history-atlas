// Stamp every data file's content into data/index.json ("rev": {file: hash}) so that browsers fetch a data file
// again only when it has changed (owner's go-ahead for a lighter site, 18 Dec 2026). Run after changing data:
//   node scripts/stamp-data.mjs
// A stale or missing stamp is harmless: that file is then revalidated with the server on each visit, as before.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';

const DATA = new URL('../data/', import.meta.url).pathname;
export function stamps() {
  const out = {};
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) { walk(p); continue; }
      const rel = relative(DATA, p).split('\\').join('/');
      if (!rel.endsWith('.json') || rel === 'index.json') continue;
      out[rel] = createHash('sha1').update(readFileSync(p)).digest('hex').slice(0, 10);
    }
  };
  walk(DATA);
  return out;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const path = join(DATA, 'index.json');
  const index = JSON.parse(readFileSync(path, 'utf8'));
  const before = JSON.stringify(index.rev ?? {});
  index.rev = stamps();
  writeFileSync(path, JSON.stringify(index, null, 2) + '\n');
  console.log(before === JSON.stringify(index.rev) ? 'stamps already current' : `stamped ${Object.keys(index.rev).length} data files`);
}
