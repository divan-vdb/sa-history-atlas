// Links inside the text, like Wikipedia (owner, 8 Dec 2026: "make the whole system inter linkable like wikipedia
// with keyword links inside each point of interest"). Every record, storyline, point of interest and town is
// indexed by its names; when a card's text names one of them, the name becomes a link that opens it. Each target
// is linked once per card (its first mention) and a card never links to itself.
//
// Names come from the data itself: titles, alternative titles and Afrikaans titles, both halves of titles such as
// "Battle of Blood River / Ncome", a person's first and last name without the middle names, a surname or a battle's
// place when only one record carries it, plus a short list of topics that have no record of their own but a
// storyline or a main record (data/links/aliases.json, e.g. "Great Trek" → the Great Trek storyline).

let RX = null;                 // one regular expression over every name, longest first
const TARGET = new Map();      // name → { t: 'rec' | 'story' | 'poi' | 'town', id }

const STOP = new Set(['Union', 'Republic', 'Kingdom', 'Peace', 'Colony', 'Company', 'Council', 'Government', 'Parliament', 'Senate', 'Natal', 'Cape',
  'Transvaal', 'Free State', 'South Africa', 'Africa', 'England', 'Britain', 'London', 'Europe', 'President', 'General', 'King', 'Queen', 'Church',
  'Mpumalanga', 'Limpopo', 'Gauteng', 'North West', 'KwaZulu-Natal', 'Eastern Cape', 'Western Cape', 'Northern Cape', 'Zululand', 'Transkei', 'Ciskei',
  'George', 'Hope', 'Alice', 'Victoria', 'Ceres', 'Elim', 'Bethlehem', 'Mercury', 'Leeu', 'Smith', 'Sterling']);

// surnames shared by many people in this history: never linked on their own
const COMMON = new Set(['Botha', 'Pretorius', 'Joubert', 'Erasmus', 'Fourie', 'Venter', 'Smit', 'Steyn', 'Kruger', 'Viljoen', 'Potgieter', 'Uys', 'Maritz',
  'Cronje', 'Cronjé', 'Prinsloo', 'Grobler', 'Coetzee', 'Nel', 'Burger', 'Meyer', 'Malan', 'Muller', 'Reitz', 'Smith', 'Brown', 'Jones', 'Williams',
  'Wilson', 'White', 'Wood', 'French', 'Roberts', 'Retief', 'Celliers', 'Cilliers', 'Ferreira', 'Olivier', 'Theron', 'Wessels', 'Kemp', 'Beyers',
  'Hertzog', 'Smuts', 'Schoeman', 'Snyman', 'Bezuidenhout', 'Engelbrecht', 'Liebenberg', 'Marais', 'Rousseau', 'de Wet', 'van Rensburg', 'de Villiers']);
const norm = (s) => s.replace(/[’‘]/g, "'").trim();
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function titleForms(n) {
  const out = [n];
  const plain = n.replace(/^(The|Die) /, '');
  if (plain !== n) out.push(plain);
  if (plain.includes(' / ')) {
    const [a, b] = plain.split(' / ').map(s => s.trim());
    const m = a.match(/^(Battle of|Siege of|Slag van|Slag by|Beleg van) (.+)$/);
    out.push(a, m ? `${m[1]} ${b}` : b);
  }
  return out;
}

/**
 * Build the index. records: all records and people; stories; pois: point-of-interest properties (qid, name,
 * name_af); towns: town properties (qid, name_en, name_af, pop); aliases: { name: "rec:id" | "story:id" }.
 */
export function buildLinkIndex({ records = [], stories = [], pois = [], towns = [], aliases = {} }) {
  TARGET.clear();
  const strong = new Map(), weak = new Map();     // name → Set of target keys
  const put = (m, name, key) => {
    name = norm(name || '');
    if (name.length < 4 || STOP.has(name) || !/^[A-ZÀ-ÖØ-Þ'’]|^(ka|u|e|o)[A-Z]/.test(name)) return;
    if (!m.has(name)) m.set(name, new Set());
    m.get(name).add(key);
  };
  const townNames = new Set(towns.flatMap(p => [p.name_en, p.name_af, p.label].filter(Boolean).map(norm)));
  const surnames = new Map();
  for (const r of records) {
    if (!r?.id || r.kind === 'appearance') continue;
    const key = `rec:${r.id}`;
    for (const n of [r.title, ...(r.alt_titles ?? []), ...(r.aliases ?? []), r.i18n?.af?.title]) if (n) for (const f of titleForms(n)) put(strong, f, key);
    if (r.kind === 'person') {
      const tk = norm(r.title).replace(/\s*\(.*\)$/, '').split(/\s+/);
      if (tk.length >= 3 && !/^(de|van|du|le|la)$/i.test(tk[tk.length - 2])) put(weak, `${tk[0]} ${tk[tk.length - 1]}`, key);
      // surname, with its particle ("Van Riebeeck"), for people the atlas has only one of
      let sn = tk[tk.length - 1];
      if (tk.length >= 3 && /^(de|van|du|le|la|von|der|den)$/i.test(tk[tk.length - 2])) sn = tk.slice(/^(der|den)$/i.test(tk[tk.length - 2]) && tk.length >= 4 ? -3 : -2).join(' ');
      // (only for people written up by hand: a surname alone is too risky for the short cards from Wikidata)
      // placeholder people (10 Dec 2026): a surname of at least six letters that is no town's name ("Cradock" stays the town)
      const ph = (r.tags ?? []).includes('placeholder');
      const phOk = !ph || (sn.length >= 6 && !townNames.has(sn) && !STOP.has(sn));
      if (tk.length >= 2 && sn.replace(/^\w+ /, '').length >= 5 && !COMMON.has(sn)) {
        if (!surnames.has(sn)) surnames.set(sn, new Set());
        surnames.get(sn).add((r.tags ?? []).includes('wikidata-card') || !phOk ? `card:${key}` : key);   // counted, but a card's surname is never linked
      }
    } else {
      const m = norm(r.title).replace(/ \/ .*/, '').match(/^(?:The )?(?:Battle of|Siege of|Slag van|Beleg van) (?:the )?(.+)$/);
      if (m && !/\s(and|en)\s/.test(m[1]) && !townNames.has(norm(m[1]))) put(weak, m[1], key);   // not a town's name: "Ladysmith" stays the town
    }
  }
  for (const [sn, keys] of surnames) if (keys.size === 1 && !keys.values().next().value.startsWith('card:')) { const k = [...keys][0]; put(weak, sn, k); if (/^(de|van|du|le|la|von)\s/.test(sn)) put(weak, sn[0].toUpperCase() + sn.slice(1), k); }
  for (const st of stories) { for (const n of [st.title, st.title_af]) if (n) put(strong, n.replace(/[,:]\s*\d{4}.*$/, ''), `story:${st.id}`); }
  for (const [n, key] of Object.entries(aliases)) put(strong, n, key);
  const third = new Map();
  for (const p of pois) for (const n of [p.name, p.name_af]) if (n && (n.includes(' ') || n.length >= 8)) put(third, n, `poi:${p.qid}`);
  for (const p of towns) for (const n of [p.name_en, p.name_af, p.label]) if (n && n.length >= 5) put(third, n, `town:${p.qid}`);
  // strong names win; a weak or third-tier name is used only if nothing stronger has it and it is unambiguous
  const final = new Map();
  for (const [n, keys] of strong) if (keys.size === 1) final.set(n, [...keys][0]);
  // a name that points at different things in different tiers ("Lyttelton": the general, and Centurion's old name) is left unlinked
  const clash = (n, k) => [strong, weak].some(m => m.has(n) && [...m.get(n)].some(x => x !== k));
  for (const n of [...final.keys()]) if (weak.has(n) && clash(n, final.get(n))) final.delete(n);
  for (const [n, keys] of weak) if (keys.size === 1 && !strong.has(n)) final.set(n, [...keys][0]);
  for (const [n, keys] of third) if (keys.size === 1 && !strong.has(n) && !weak.has(n)) final.set(n, [...keys][0]);
  for (const [n, k] of final) { const [t, ...id] = k.split(':'); TARGET.set(n, { t, id: id.join(':') }); }
  const names = [...TARGET.keys()].sort((a, b) => b.length - a.length)
    .map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, "['’]").replace(/ /g, '\\s+'));
  RX = names.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${names.join('|')})(?![\\p{L}\\p{N}])`, 'gu') : null;
  return TARGET.size;
}

/** A fresh "already linked" set for one card; pass it to every linkify call for that card. */
export function linkScope(selfKey) { const s = new Set(); if (selfKey) s.add(selfKey); return s; }

/** Escape text and turn names of other records, storylines, points and towns into links (first mention only). */
export function linkify(text, scope) {
  const s = String(text ?? '');
  if (!RX || !s) return esc(s);
  let out = '', last = 0;
  RX.lastIndex = 0;
  for (let m; (m = RX.exec(s));) {
    const name = norm(m[0]).replace(/\s+/g, ' ');
    const tg = TARGET.get(name);
    const key = tg && `${tg.t}:${tg.id}`;
    if (!tg || scope?.has(key)) continue;
    scope?.add(key);
    out += esc(s.slice(last, m.index)) + `<a href="#" class="xlink xl-${tg.t}" data-link="${esc(key)}">${esc(m[0])}</a>`;
    last = m.index + m[0].length;
  }
  return out + esc(s.slice(last));
}
