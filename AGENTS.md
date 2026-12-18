# Atlas contribution instructions

Before publishing any historical content, preserve the existing schema and bilingual English/Afrikaans style. Every indexed data array and sources.json must start with `[` on its own line, contain one complete JSON object per line (comma except the last), and end with `]` on its own line. Keep field notes within 400 characters in each language; split at equivalent semantic boundaries. Verify required source metadata and source/record links; never invent access dates or historical facts. Check chronology, coordinates, duplicates and translation completeness. Run `npm install --no-audit --no-fund`, `node scripts/validate-data.mjs`, and `node scripts/test-engine.mjs` before publishing. Do not weaken validation to make an update pass. If local execution is unavailable, use a branch and verify CI before merging. Report any remaining uncertainty or failed checks.

## Where things go (added 18 Dec 2026 with the owner's go-ahead)

- Work only on a batch from `docs/queue/batches.json` that the owner assigned to you; read `docs/queue/README.md` and `docs/chatgpt-playbook.md` first. Work from the batch's fact sheet in `docs/queue/packets/`.
- Content goes in data files, never in `js/`, `css/` or HTML: places in `data/place-stories.json` (`docs/place-story-format.md`), people in `data/people.json` and `data/appearances.json` (`docs/person-card-format.md`), sources in `data/sources.json`.
- 3D models follow `docs/3d-model-standard.md` (the Paardekraal Monument standard) and open in the atlas viewer; no separate pages. Model batches add spec lines to `data/model-specs.json` only (`docs/model-specs.md`); detailed models are built by Claude from the owner's photographs.
- Without a terminal, push to a branch `batch/<id>` and open a pull request; merge only when the "Validate data" check is green.
