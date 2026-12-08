// A person's life as a storyline (owner, 8 Dec 2026: "go into story-mode and display the info in a magical way").
// Built on the fly from what the atlas already holds: where the person was born, every event on the map that names
// them (with their role there), and where they died. Story mode then flies the map and moves the timeline from
// step to step, drawing the path of the life across the country, with Back and Forward. Nothing plays by itself.

const cache = new Map();

const first = (s) => { const m = String(s ?? '').match(/^.*?[.!?](\s|$)/); return (m ? m[0] : String(s ?? '')).trim(); };
const yearOf = (d) => (d ? parseInt(String(d).replace(/^-/, ''), 10) * (String(d).startsWith('-') ? -1 : 1) : null);

function relText(p, af) {
  const fam = p.family ?? [];
  const pick = (rel) => fam.filter(f => f.rel === rel).map(f => (af && f.name_af) || f.name);
  const fa = pick('father'), mo = pick('mother');
  if (!fa.length && !mo.length) return '';
  if (af) return ` Sy ouers: ${[...fa, ...mo].join(' en ')}.`;
  return ` Parents: ${[...fa, ...mo].join(' and ')}.`;
}

/** The life story of person p, or null when fewer than two of its moments can be placed on the map. */
export function lifeStory(p, records) {
  if (!p || p.kind !== 'person') return null;
  if (cache.has(p.id)) return cache.get(p.id);
  const nameEn = p.title, nameAf = p.i18n?.af?.title || p.title;
  const steps = [];
  if (p.born?.loc) {
    const at = p.born.place && !/^Place not/.test(p.born.place) ? ` at ${p.born.place}` : '';
    const atAf = p.born.place_af && !/^Plek nie/.test(p.born.place_af) ? ` in ${p.born.place_af}` : '';
    steps.push({ date: p.born.date || p.start, title: 'Born', title_af: 'Gebore',
      text: `${nameEn} is born${at}.${relText(p, false)}`, text_af: `${nameAf} word gebore${atAf}.${relText(p, true)}`,
      loc: [p.born.loc.lng, p.born.loc.lat], src: (p.sources ?? []).slice(0, 2) });
  }
  for (const r of records) {
    if (!r || r.kind === 'person' || r.kind === 'appearance' || !r.loc || !r.start) continue;
    const hit = (r.people ?? []).find(x => (typeof x === 'string' ? x : x.id) === p.id);
    if (!hit) continue;
    const role = typeof hit === 'object' ? hit.role : '', roleAf = typeof hit === 'object' ? (hit.role_af || hit.role) : '';
    steps.push({ date: r.start, title: r.title, title_af: r.i18n?.af?.title || r.title,
      text: [role ? `${role}.` : '', first(r.summary)].filter(Boolean).join(' '),
      text_af: [roleAf ? `${roleAf}.` : '', first(r.i18n?.af?.summary || r.summary)].filter(Boolean).join(' '),
      loc: [r.loc.lng, r.loc.lat], record: r.id, src: (r.sources ?? []).slice(0, 1) });
  }
  if (p.died?.loc) {
    const at = p.died.place && !/^Place not/.test(p.died.place) ? ` at ${p.died.place}` : '';
    const atAf = p.died.place_af && !/^Plek nie/.test(p.died.place_af) ? ` in ${p.died.place_af}` : '';
    const by = yearOf(p.born?.date), dy = yearOf(p.died.date);
    const age = by != null && dy != null ? dy - by : null;
    steps.push({ date: p.died.date || p.end, title: 'Dies', title_af: 'Sterf',
      text: `${nameEn} dies${at}${age ? `, aged about ${age}` : ''}.`, text_af: `${nameAf} sterf${atAf}${age ? `, sowat ${age} jaar oud` : ''}.`,
      loc: [p.died.loc.lng, p.died.loc.lat], src: (p.sources ?? []).slice(0, 2) });
  }
  const ok = steps.filter(s => s.date);
  ok.sort((a, b) => (yearOf(a.date) - yearOf(b.date)) || String(a.date).localeCompare(String(b.date)));
  if (ok.length < 2) { cache.set(p.id, null); return null; }
  ok.forEach((s, i) => { s.n = i + 1; });
  const st = { id: `life-${p.id}`, life: true, person: p.id,
    title: `The life of ${nameEn}`, title_af: `Die lewe van ${nameAf}`,
    summary: p.summary, summary_af: p.i18n?.af?.summary || p.summary,
    records: [p.id, ...ok.map(s => s.record).filter(Boolean)], steps: ok, sources: p.sources ?? [] };
  cache.set(p.id, st);
  return st;
}
