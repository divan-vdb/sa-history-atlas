# The work queue: how Claude and ChatGPT share the work without doing it twice

*Set up 18 Dec 2026 on the owner's go-ahead. The owner decides who does which batch.*

## The pieces

| File | What it is |
|---|---|
| `docs/queue/batches.json` | The list of batches. Each batch is a fixed list of 40 items (`town:Q…`, `poi:Q…`, `poi:saho:P-…`, `person:Q…`, and for 3D models `site:site-…` or `poi:Q…`), one per line, with `assigned` (who does it) and `status`. |
| `docs/queue/<batch>.md` | The same batch as a readable list: the 40 names, kind, province, Wikidata id, and ✅ when done. Made by `scripts/coverage.py`. |
| `docs/queue/packets/<batch>.json` | The **fact sheet** for that batch: what Wikidata, Wikipedia and the atlas already know about each item. It's built automatically on GitHub when a batch is added. Work from it instead of researching from scratch. |
| `docs/coverage.md` | The progress report: how many places have a story at each level, per province; people cards; and how many items of each batch are done. |
| `docs/queue/photos-needed.md` | The owner's photo list: every monument with a map model, what to photograph for its detailed model, and whether that model is built. |
| `docs/place-story-format.md`, `docs/person-card-format.md`, `docs/model-specs.md`, `docs/3d-model-standard.md` | The formats. |

## The rules

1. **One batch, one worker.** A batch is done by the AI named in `assigned`, and nobody else touches its items.
2. **Claim before starting.** Set `"assigned": "chatgpt"` (or `"claude"`) and `"status": "in-progress"` on the batch's line, in the same branch as the work.
3. **Work on a branch, merge by pull request.** Name the branch `batch/<batch-id>`. GitHub runs the data check on the pull request; merge only when it's green. ChatGPT can't run the checks itself, so this is how its work gets checked before it goes live.
4. **Skip, don't guess.** If an item has no good source, or a person has no real tie to South Africa, leave it out and list it in the batch's `skipped` field with the reason, e.g. `"skipped":{"person:Q71031":"No tie to South Africa found."}`. Skipped items are never put in a batch again.
5. **Finish the batch.** Set `"status": "done"`. Whoever has a terminal (Claude) runs `python3 scripts/coverage.py` so `docs/coverage.md` counts it.
6. **New batches** come from `python3 scripts/coverage.py --new-batch places` (or `people`, or `models`; `--new-batch models --all` queues every remaining monument and site, Claude and ChatGPT in turn). The script never picks an item that's already covered or sits in an open batch. Only Claude runs it, so two batches can't be made at the same time. The fact sheet then appears by itself within a few minutes.

## Batch status

`open` (nobody yet) → `in-progress` (claimed) → `done`.

## Model batches (kind `models`)

Every monument and heritage site the atlas knows, in four tiers: 1 the atlas's own dated site records; 2 monuments, forts, heritage sites, lighthouses, cemeteries, prisons and bridges; 3 places of worship, museums and archaeological sites; 4 historic houses. A model batch is research only: one spec line per item in `data/model-specs.json` (`docs/model-specs.md`), which becomes the item's map model. Batches are assigned to Claude and ChatGPT in turn; the owner can swap any of them. Detailed models are not batched: Claude builds each one when the owner sends its photographs.

