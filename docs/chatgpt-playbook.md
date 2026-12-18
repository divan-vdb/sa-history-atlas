# Working on the atlas with ChatGPT: the playbook

*For the owner, 18 Dec 2026. Use it so that ChatGPT and Claude never repeat each other's work, and everything ChatGPT adds passes the atlas's checks.*

## Who does what

| Work | Best done by | Why |
|---|---|---|
| Engine, map, layout, the 3D viewer, scripts, data repairs, new batches, coverage report | **Claude** | Needs to run code and the checks, and to see the site. |
| Writing place stories, tie cards and full profiles **from a fact sheet**, one batch at a time | **ChatGPT or Claude** | Writing work. The owner assigns each batch to one of them. |
| 3D model specs: size, material, dates, position and facing of each monument, one batch at a time | **ChatGPT or Claude** | Research and data only (`docs/model-specs.md`); each spec line becomes the monument's map model by itself. |
| Detailed 3D models from the owner's photographs | **Claude** | They must match the Paardekraal standard and be checked in the viewer and on the map. |
| Fact-checking a batch the other one wrote | **The other AI** | A second pair of eyes; it changes nothing it hasn't checked. |

## The three rules that stop repeated work

1. **Everything goes through the queue.** ChatGPT only works on a batch from `docs/queue/batches.json` that the owner gave it, and marks it `in-progress` before starting.
2. **Everything goes in the data files, never in the code.** Place stories go in `data/place-stories.json`, people in `data/people.json` and `data/appearances.json`, sources in `data/sources.json`. Never put content into `js/` files or a separate HTML page: that's what had to be undone for Durban and Slangkop.
3. **Everything goes through a pull request.** ChatGPT pushes to a branch `batch/<id>` and opens a pull request; the data check runs there. Merge when it's green. If it's red, paste the red lines to Claude. No more failed-check emails from `main`.

## Where facts come from (owner, 18 Dec 2026: "interesting facts will most likely come from other sources and websites")

The fact sheet is the **starting point, not the limit**. Wikidata and Wikipedia give the skeleton: names, dates, places, links. The story, the surprising detail and the "did you know" come from searching further, item by item. Look in this order, and cite the page you used:

| For | Search first | Examples used so far |
|---|---|---|
| Dates, offices, awards, national orders | Government and official pages | gov.za, The Presidency, SAnews, Vuk'uzenzele, NobelPrize.org, royal.uk, foreign missions (India's High Commission for Gandhi) |
| Heritage sites, monuments, place names | Heritage registers and museums | SAHRA/SAHRIS, provincial heritage bodies, museum and university pages, the Heritage Portal |
| What happened on the day | Newspapers of the time | Papers Past (free, New Zealand national library: Reuters cables from South Africa 1860s–1940s), the Mail & Guardian archive |
| Science, astronomy, medicine | The institution itself | SAAO, UCT and Wits pages, journal articles |
| Court cases | The judgment | Laws.Africa Legal Library, SAFLII |
| Leads and cross-checks | SA History Online | Link to it and credit it; never copy its text or scrape it |

Rules that still apply: every fact needs a source that states it; write in your own words; where sources disagree, record both (`discrepancies`, status `contested`). Never use Britannica's text, Wereldspektrum, news24 pages, Facebook, Scribd or Google result links. The owner keeps a list of extra sites he trusts in `docs/sources-to-check.md`; look there too.

## Prompts to paste

Replace `places-003` with the batch you're giving it. Each prompt is complete on its own; ChatGPT needs access to the GitHub repository `divan-vdb/sa-history-atlas` (the same access it already uses to commit).

**Where a batch's items are listed:** every batch has a readable list, `docs/queue/<batch>.md` (e.g. `docs/queue/places-002.md`): numbered names, kind, province and Wikidata id, with a ✅ once done. The batch line in `docs/queue/batches.json` holds the same items as ids, and the fact sheet `docs/queue/packets/<batch>.json` holds the research notes for each. ChatGPT reads the list from the repository; nothing is hidden. If it ever says it can't open the repository, paste the table from the list file into the chat with the prompt.

### 1. Fill a batch of place stories

```
You are working on the South African History Atlas, GitHub repository divan-vdb/sa-history-atlas.
Your batch: places-003. Do only the items in this batch.

Before writing, read these files in the repository:
- AGENTS.md (house rules), docs/chatgpt-playbook.md, docs/place-story-format.md
- docs/queue/places-003.md (the list of the 40 places in your batch: name, kind, province, Wikidata id)
- docs/queue/packets/places-003.json (the fact sheet: research notes for each of those places)
- docs/queue/batches.json (the batch line you will mark as yours)
- data/place-stories.json, lines "ps-durban" and "ps-slangkop" (the examples to match)

Then:
1. Create a branch named batch/places-003. In docs/queue/batches.json set places-003 to
   "assigned": "chatgpt", "status": "in-progress".
2. For each item, write one place story as ONE line in data/place-stories.json, following
   docs/place-story-format.md exactly: match (use the qid from the item key), title,
   hook, intro, name (how it got its name, with earlier names and their meanings),
   at least three dated steps in periods, two or more "did you know" facts, visit, people
   (only existing person ids) and refs on every piece of text. Aim for Silver or Gold.
3. English and Afrikaans for every text field; natural Afrikaans; max 400 characters per
   field per language. Write original text: never copy sentences from Wikipedia or any site.
4. Use the fact sheet as notes only. Search further for each place as the playbook's "Where
   facts come from" table says, and confirm every important fact (the name, the founding date,
   the main events) in a second, better source; cite that page. The best "did you know" facts
   come from these other sources. Never invent a fact, date, source or access date. If you
   cannot source an item, skip it: list it under "skipped" on the batch line with the reason.
5. Pictures: only free-licence images (public domain or Creative Commons) with page, credit
   and licence. No photographs of people.
6. Do not edit any file in js/, css/ or any .html file. Do not change other batches.
7. Set places-003 to "status": "done", open a pull request titled "Batch places-003: place
   stories", and list in the description any item you skipped and why, and any fact
   you are unsure of.
```

### 2. Fill a batch of people (tie cards)

```
You are working on the South African History Atlas, GitHub repository divan-vdb/sa-history-atlas.
Your batch: people-002. Do only the people in this batch.

Read first: AGENTS.md, docs/chatgpt-playbook.md, docs/person-card-format.md,
docs/queue/people-002.md (the list of the 40 people in your batch),
docs/queue/packets/people-002.json (the fact sheet), and in data/people.json the line
"per-francis-rhodes", in data/appearances.json the line "app-baartman-1810-cape-town".

Then:
1. Branch batch/people-002; in docs/queue/batches.json mark people-002 "assigned": "chatgpt",
   "status": "in-progress".
2. For each person: search data/people.json for the name, other spellings and the Wikidata id
   first. If a card exists (even a placeholder), extend it instead of adding a second one.
3. Confirm the tie to South Africa (born, grew up, lived, studied, fought, notable visit,
   died, buried) in two sources, one of them Tier A, searching beyond the fact sheet as the
   playbook's "Where facts come from" table says. If there is no real tie, skip the person:
   list them under "skipped" on the batch line with the reason. Model: batch people-001.
4. Write a tie card exactly as docs/person-card-format.md says: one person line in
   data/people.json and one appearance line per tie in data/appearances.json, English and
   Afrikaans, max 400 characters per text field, original wording. Add each new source as one
   line in data/sources.json, copying the shape of an existing source line.
5. No photographs of people. portrait_link is a link to a web page, never an image file.
6. Do not edit js/, css/ or .html files. Mark people-002 "done", open a pull request
   "Batch people-002: tie cards", and list skipped people and any uncertain facts.
```

### 3. Fill a batch of 3D model specs

Replace `models-002` with the batch. ChatGPT's model batches are the even numbers (002, 004, …) unless you swap them.

```
You are working on the South African History Atlas, GitHub repository divan-vdb/sa-history-atlas.
Your batch: models-002. Do only the items in this batch. This is research and data only:
no code, no 3D files, no pictures.

Read first: AGENTS.md, docs/chatgpt-playbook.md, docs/model-specs.md (the format: read all of it),
docs/queue/models-002.md (the list: name, kind, province, key), and
docs/queue/packets/models-002.json (the fact sheet: what the atlas, Wikidata and Wikipedia
hold about each object, with a reference picture link).

Then:
1. Create a branch batch/models-002. In docs/queue/batches.json set models-002 to
   "assigned": "chatgpt", "status": "in-progress".
2. For each item write ONE line in data/model-specs.json exactly as docs/model-specs.md says.
   The id is the key without its prefix ("site:site-xyz" -> "site-xyz", "poi:Q123" -> "Q123").
   Add the lines at the end of the array, one JSON object per line, comma after every line
   except the last.
3. Position: the object itself, to 5 decimals, from OpenStreetMap, SAHRIS, the official site or
   Wikidata; loc_precision "exact" only if you are sure it is the object and not the town.
   facing_deg only if aerial imagery or a photograph shows which way the front faces.
4. Dates: built and/or unveiled as YYYY, YYYY-MM or YYYY-MM-DD, confirmed in a second source
   (a heritage register, the official site, a newspaper report of the unveiling). removed only
   if it was taken down or demolished. Never guess a day.
5. Size: height_m from a published figure; if none, estimate it from a photograph against
   something of known size (a door 2.1 m, a step 0.17 m, a person 1.7 m) and say so in notes and
   notes_af. width_m and depth_m likewise. Pick the type by what the object looks like.
6. detail: "awaiting-photos". photo_needs: short phrases saying what the owner should photograph
   for the detailed model (each face, every plaque and inscription, figures, reliefs, railings,
   the surroundings).
7. sources: the https pages that support the size, dates and position, best first.
   Reference pictures are for measuring only: never copy, upload, trace or link them as content.
8. If an item cannot be sourced (no date, no position), skip it: list it under "skipped" on the
   batch line with the reason. Never invent a size, date or position.
9. Do not edit js/, css/, .html or any other data file. Set models-002 to "status": "done",
   open a pull request titled "Batch models-002: 3D model specs", and list in the description
   every estimated size and any item you skipped and why.
```

### 4. Check a batch the other AI did

```
Repository divan-vdb/sa-history-atlas. Check pull request "<title>" (batch <id>) against
docs/place-story-format.md (or docs/person-card-format.md, or docs/model-specs.md). For every
story, card or spec: open each cited page and confirm it supports the text, dates, sizes and
position; check the Afrikaans, the 400-character limit and that nothing is copied from
Wikipedia. Do not rewrite style.
Comment on the pull request with a list: item, problem, the source that shows it, the fix.
Change nothing else.
```

### 5. When the GitHub check is red

Paste the red lines (they start with ✗) to Claude: "These lines failed on pull request X: …". Don't ask ChatGPT to "make the check pass": it tends to weaken the data or the rules to get there. The house rules forbid weakening validation.

## What to tell Claude at the start of a session

Something like: "ChatGPT is doing places-003, people-002 and models-002. Take places-004 and models-003, then make new batches." To get a detailed 3D model built, send the photographs with the monument's name: "Here are photos of the X monument; build the detailed model." Claude then works only on its own batches, merges ChatGPT's green pull requests if you ask, and updates the coverage report.

## Costs

- The fact sheets are built on GitHub for free. Writing from a sheet takes far fewer AI credits than researching each place.
- Give each AI one batch per conversation. Long conversations re-read everything and cost more.
- For writing batches, a cheaper model is fine. Keep the strongest model for checking contested facts and for building features.
