# Person cards and "tie" cards

*Owner, 18 Dec 2026: "Personal profiles must be added of all interesting people with South African ties like J. R. R. Tolkien in 1892."*

A person enters the atlas in two steps.

1. **A tie card first.** This is a person record (`data/people.json`) plus one appearance record (`data/appearances.json`) for each tie to South Africa. It says who they were and how, where and when they're tied to South Africa, with sources. It's cheap enough to do many per session, and it puts the person on the map at the right place and year.
2. **A full profile later** for the best-known people: the life story (`detail`), interesting facts, family and links. Model it on a full card such as `per-sir-harry-smith` or `per-louis-tregardt`.

## Kinds of tie

Born here · grew up here · lived or worked here · studied here · fought or served here · visited (only a notable visit, e.g. a royal tour or a famous speech) · wrote or made something here or about here · died here · buried here.

Every tie needs a source that states it. If the register lists someone without a real tie, skip them and add a line to the batch's notes.

## The person record (one line in data/people.json)

Copy the shape of a complete card such as `per-francis-rhodes`. The minimum:

```jsonc
{"id": "per-firstname-lastname", "kind": "person", "title": "Name as best known",
 "start": "YYYY-MM-DD", "end": "YYYY-MM-DD", "date_precision": "day",          // birth and death
 "cats": ["…"], "prominence": 1-5, "persist": "auto", "tier": 1-3,
 "born": {"date": "YYYY-MM-DD", "place": "Town, Country", "place_af": "Dorp, Land"},
 "died": {"date": "…", "place": "…", "place_af": "…"},
 "portrait_link": "https://…",          // a LINK to a page with a portrait; never an image file of the person
 "summary": "One or two sentences: who they were and their tie to South Africa (max 400 characters).",
 "status": "verified",                  // verified needs two sources incl. one Tier A; otherwise "single-source"
 "sources": ["src-…", "src-…"],         // ids that exist in data/sources.json (add new sources there, one per line)
 "related": ["app-…"],                  // the appearance(s) below
 "i18n": {"af": {"title": "…", "summary": "…"}},
 "updated": "YYYY-MM-DD"}
```

For `cats`, use the categories that already exist in the data (`leaders`, `wars`, `culture-faith`, `resistance`, `exploration`, `discoveries`, `economy` …). The validator lists the allowed ones if one is wrong.

## The appearance (one line per tie in data/appearances.json)

Copy the shape of `app-baartman-1810-cape-town`:

```jsonc
{"id": "app-lastname-YYYY-place", "kind": "appearance", "person": "per-…",
 "title": "Tolkien is born in Bloemfontein",         // a short sentence-style title
 "start": "YYYY-MM-DD", "end": "…", "date_precision": "day",
 "loc": {"lat": -29.12, "lng": 26.21, "precision": "town"},
 "place_label": "Bloemfontein", "activity": "Born in Bloemfontein, capital of the Orange Free State",
 "cats": ["…"], "prominence": 1-5, "persist": "auto",
 "summary": "…", "status": "…", "sources": ["src-…"],
 "i18n": {"af": {"title": "…", "summary": "…", "activity": "…"}}, "updated": "YYYY-MM-DD"}
```

## Rules

- **No photographs of real people**, copied or linked as images. `portrait_link` is an outbound link to a page.
- **Write original text** in English and Afrikaans. Wikipedia is research notes only, and a source only for minor facts.
- **Check dates and places** against two sources. Where they differ, use `discrepancies` (see existing records) and the status `contested`.
- **Check for an existing card first.** Search `data/people.json` for the name, other spellings and the Wikidata id, including placeholders tagged `placeholder`. If a card exists, extend it instead of making a second one.
- Run `node scripts/validate-data.mjs`, then `python3 scripts/coverage.py` to update `docs/coverage.md`.
