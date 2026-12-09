// Side colours (owner, 9 Dec 2026): Boers, Afrikaners, Voortrekkers and burghers in blue; British, Canadian,
// Australian and New Zealand soldiers in red (#e10000); the Khoikhoi, Zulu, Xhosa, Ndebele and the other African
// peoples of the historical conflicts in orange. Everything else keeps its usual colours.
//
// People get their side from data/factions.json (scripts/build-factions.py, checked by hand); group headings such as
// "Transvaal burghers" or "British garrison" get theirs from their words; mentions in a card's text are tinted.

export const SIDE_COLOR = { boer: '#2f8cff', british: '#e10000', african: '#ff8a1f' };

let personSide = {};
/** Load the people's sides once (quietly empty if the file is missing). */
export async function loadSides(base = '') {
  try { personSide = await (await fetch(`${base}data/factions.json`)).json(); } catch { personSide = {}; }
}
/** 'boer' | 'british' | 'african' | null for a person record id. */
export const sideOfPerson = (id) => personSide[id] ?? null;

// Words that name a side. English and Afrikaans; the earliest mention in a heading decides ("British column and
// Griqua allies" is British).
const WORDS = {
  boer: /\b(Boers?|Boere|burghers?|burgers?|Voortrekkers?|[Tt]rekkers?|Afrikaners?|[Cc]ommandos?|[Kk]ommando'?s?|Wenkommando|republicans?|republikeine|Transvaalers?|Free Staters?|Vrystaters?|bittereinders?|ZARPs?)\b/,
  british: /\b(British|Britain|United Kingdom|UK|Britse|Brittanje|Verenigde Koninkryk|Canadians?|Kanadese|Australians?|Australiërs|New Zealanders?|Nieu-Seelanders?|imperial (?:troops|forces|army)|redcoats?|Highlanders?|garrison|garnisoen|regiments? of foot|Royal (?:Scots|Irish|Engineers|Artillery|Navy|Welsh|Dragoons|Marines)|Hussars|Lancers|Fusiliers|Rifle Brigade|Cape Mounted Rifles|Cape Corps|Kaapse Korps|Natal Carbineers|Natal Mounted Police|colonial (?:troops|forces)|koloniale troepe)\b/,
  african: /\b(Zulus?|amaZulu|Xhosa|amaXhosa|Khoikhoi|Khoi|Khoe|Ndebele|Matabele|Basotho|Sotho|Bapedi|Pedi|Swazis?|Batswana|Tswana|Barolong|Griquas?|Griekwas?|Venda|Mpondo|Thembu|Hlubi|Mfengu|Fingo|Mthethwa|Ndwandwe|Gcaleka|Rharhabe|Ngqika|Tsonga|Shangaan|Korana|Nama|impis?|amabutho|uSuthu|Mandlakazi|abaQulusi|Ndzundza|Bahananwa|Batlou|Marota|Goringhaicona|Goringhaiqua|Cochoqua)\b/,
};
// headings only: "The colony" is the British side of a frontier fight, but "the Cape Colony" in running text is a place
const HEAD_ONLY = { boer: null, british: /\b(colony|kolonie|colonial government)\b/i, african: /\b(kingdom|koninkryk)\b/i };
/** The side a heading or group name speaks of, or null. */
export function sideOfText(s, heading = true) {
  if (!s) return null;
  let best = null, at = Infinity;
  for (const [side, re] of Object.entries(WORDS)) {
    const m = re.exec(s);
    if (m && m.index < at) { at = m.index; best = side; }
  }
  if (heading) for (const [side, re] of Object.entries(HEAD_ONLY)) {
    if (!re) continue;
    const m = re.exec(s);
    if (m && m.index < at) { at = m.index; best = side; }
  }
  return best;
}

/**
 * Colour the people tokens in a card by their side (owner, 9 Dec 2026, 15:54: colours go on boxes, frames and
 * headings, never on the words inside a sentence, so running text is left plain).
 */
export function tintMentions(root) {
  if (!root) return;
  for (const a of root.querySelectorAll('.people-list a[data-open^="per-"], .people-list a[href^="#per-"]')) {
    const id = a.dataset.open ?? a.getAttribute('href').slice(1);
    const side = sideOfPerson(id);
    if (side) a.classList.add(`side-${side}`, 'side-link');
  }
}
