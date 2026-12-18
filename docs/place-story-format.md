# The place-story format

*The one standard for the story of a place in the atlas (owner, 18 Dec 2026: "each POI needs to unfold in a story, likeness, how places got their names, interesting facts on almost every POI is a must. A reader must gain insight when reading any part.").*

Every town, point of interest, SAHO place, lighthouse or site gets **one** story in `data/place-stories.json`. The card for that place shows it (`js/placestory.js`). The validator checks it (`node scripts/validate-data.mjs`), and the coverage report counts it (`python3 scripts/coverage.py`).

Working examples: `ps-durban` (periods), `ps-slangkop` (hook, numbers, name, steps, facts, visit, 3D model).

## File rules (from AGENTS.md)

- `[` on its own line, **one complete story per line** (comma after every line except the last), `]` on its own line.
- Every text field comes in English **and** Afrikaans (`text` + `text_af`, `title` + `title_af` …). Both must be original writing; never paste Wikipedia or any other site's sentences.
- Each text field is at most **400 characters** per language (titles 90, numbers 40). If a field runs longer, split it at the same point in both languages.
- Never invent a fact, a date or an access date. When sources disagree, say so in the text or use a `status`.

## The fields

```jsonc
{"id": "ps-kommetjie-slangkop",            // ps- + lower-case words joined by hyphens; unique
 "match": {"qid": ["Q7538646"]},           // which card shows the story: qid (Wikidata id of the town/POI), saho (SAHO place id),
                                            // records (atlas record ids, e.g. a site), names (exact place names); at least one
 "title": "…", "title_af": "…",
 "sub": "…", "sub_af": "…",                  // optional: the line under the card title, e.g. "Named Durban in 1835 · City status in 1935"
 "hook": "…", "hook_af": "…",                // optional but wanted: one question or surprising line that makes the reader read on
 "numbers": [{"value": "33 m", "value_af": "33 m", "label": "tall", "label_af": "hoog"}],   // optional: 2–4 key figures
 "heading": "…", "heading_af": "…",          // optional: a heading over the intro
 "intro": "…", "intro_af": "…",              // optional: 2–3 sentences: what and where it is, why it matters
 "intro_links": ["evt-…"],                   // optional: cards to link under the intro
 "name": {                                   // HOW IT GOT ITS NAME: required for Bronze
   "title": "…", "title_af": "…",            //   optional: replaces the heading "How it got its name"
   "text": "…", "text_af": "…",              //   meaning, who or what it is named after, earlier names in other languages, when it changed
   "refs": [["Publisher", "https://…"]],      //   sources (see Sources below)
   "links": ["per-…"]},                       //   optional: the cards of the people or events named
 "likeness": [{                              // THEN AND NOW: what it looked like / looks like
   "url": "https://upload.wikimedia.org/…/800px-….jpg",   // the image address (Commons thumbnail is best)
   "page": "https://commons.wikimedia.org/wiki/File:…",    // the file page (credit and licence live there)
   "year": 1895, "caption": "…", "caption_af": "…",
   "credit": "Photographer or holder", "licence": "Public domain"}],
 "periods": [{                               // THE STORY: dated steps, grouped in periods
   "title": "…", "title_af": "…",
   "items": [{"date": "1835", "date_af": "1835", "title": "…", "title_af": "…", "text": "…", "text_af": "…",
              "refs": [["…", "https://…"]], "links": ["per-…", {"to": "poi:saho:P-0065915", "label": "Durbanville", "label_af": "Durbanville"}]}]}],
 "facts": [{"title": "…", "title_af": "…", "text": "…", "text_af": "…", "refs": [...], "status": "single-source"}],  // DID YOU KNOW?
 "people": ["per-…"],                         // people connected to the place (person cards)
 "visit": {"text": "…", "text_af": "…", "refs": [...]},   // VISITING TODAY: heritage status, who looks after it, how to see it
 "replica": {"viewer": "Q7538646", "note": "…", "note_af": "…"},   // only if it has a 3D model in the atlas viewer
 "refs": [["…", "https://…"]]                  // optional: sources for the whole story (a fallback; per-item refs are better)
}
```

*(The comments after // explain the fields; the file itself is plain JSON without comments.)*

**Dates** are written as text: `"1835"`, `"23·06·1835"` (day·month·year), `"1950s–1960s"`, or `""` for no date. Steps go in date order within a period.

**Sources (`refs`)** are either `["Publisher or site", "https://exact page"]` or the id of a source in `data/sources.json` (`"src-…"`). Every name, step, fact and visit text needs its own refs, or links to atlas cards that carry the sources. The validator rejects text with neither, and warns when text relies only on the story's general refs. Prefer Tier A sources (archives, universities, museums, SAHRA, government, peer-reviewed work) for the name and the main dates. Wikipedia is acceptable only for minor facts and never as the only source of an important claim.

**Links**: atlas record ids (`per-…`, `evt-…`, `site-…`) work as they are. For a place without a record, write `{"to": "poi:Q…" | "town:Q…" | "poi:saho:P-…", "label": "…", "label_af": "…"}`.

**Status** for a fact: leave it out when two independent sources agree. Use `"single-source"` when only one source supports it, `"contested"` when sources differ (say how in the text), and `"claim"` for a tradition or claim that can't be checked.

**Pictures**: only free-licence images (public domain or Creative Commons), always linked with credit and licence. **No photographs of real people**, copied or linked (atlas rule). Prefer an old picture ("then") and a current one ("now"). Archive items are links only.

## Levels (what "done" means)

| Level | Needs |
|---|---|
| Bronze | how it got its name, plus at least one fact or dated step |
| Silver | Bronze, at least three dated steps, and a likeness (a picture, or a 3D model) |
| Gold | Silver, at least two "did you know" facts, visiting today, and people or links to cards |

The aim is Silver for every place and Gold for the best-known. `docs/coverage.md` shows the count per level and per province.

## Writing so the reader gains insight

- Open with the hook: the date over the door that's five years early, the name that means Christmas.
- Explain the name properly. Give the meaning in the original language, who named it and why, and the older names in isiZulu, isiXhosa, Sesotho, Setswana, Khoekhoegowab and the other languages. When the name changed and why belongs here too; the facts are enough, no opinions.
- Tell each step as cause and consequence, not a list of years: why it was founded there, what changed it, what it is now.
- Prefer a surprising, checkable fact over a superlative.
- Write in short, plain sentences in both languages. The Afrikaans must be natural Afrikaans, not a word-for-word copy.
