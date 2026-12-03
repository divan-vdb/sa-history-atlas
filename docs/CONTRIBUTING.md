# Adding and correcting records

## The rules (plan §7 and D16)

1. **Two independent sources per date and figure, at least one Tier A.** Tier A: primary documents, official
   registers (SAHRA/SAHRIS, gov.za, statutes), museum and monument bodies, academic work, Britannica, period
   newspapers. Tier B: SAHO, Wikipedia, reputable news. Tier C: everything else, never enough on its own.
2. **Never resolve a conflict silently.** Put every value in `discrepancies` with its sources.
3. **Mark what is not yet confirmed.** A record without two sources incl. Tier A gets `"status": "single-source"`;
   a figure without them gets `"status": "single-source"` or `"contested"`. The validator enforces this.
4. **Both languages, always.** Every record has `i18n.af.title` and `i18n.af.summary`; every English text field has
   an Afrikaans twin (`detail` → `i18n.af.detail`, `loc.note` → `i18n.af.loc_note`, nested `label` → `label_af`, …).
   Afrikaans names and spelling follow Afrikaans Wikipedia; the Taalkommissie's *AWS* decides when it is silent.
5. **Our own words.** Summaries are written fresh. Quotes are short, attributed and rare.
6. **Honest precision.** `date_precision` and `loc.precision` say how exact a date or pin is. Archaeological sites
   are pinned approximately on purpose.

## Format

Each file in `data/` is a JSON array with **one record per line**, so a diff shows exactly which record changed.
Deep-past dates are astronomical years (`"-71000"`); the app shows them as "years ago" counted from 2000 CE.
See `schema/record.schema.json` for every field.

Ids: `evt-` events, `pol-` polities, `site-` landmarks, `per-` people, `app-` appearances, `plc-` places,
`law-` laws, `sym-` symbols, `clm-` claims, `rte-` routes, `off-` terms of office, `src-` sources.

## Check before you push

```sh
npm install && npm run validate && npm test
```

## Corrections

Use **Report an error** on any card. Corrections are logged in `docs/corrections-log.md` (from Session 23).
