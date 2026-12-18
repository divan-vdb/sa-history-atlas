# The work queue: how Claude and ChatGPT share the work without doing it twice

*Set up 18 Dec 2026 on the owner's go-ahead. The owner decides who does which batch.*

## The pieces

| File | What it is |
|---|---|
| `docs/queue/batches.json` | The list of batches. Each batch is a fixed list of 40 items (`town:Q…`, `poi:Q…`, `poi:saho:P-…`, `person:Q…`), one per line, with `assigned` (who does it) and `status`. |
| `docs/queue/<batch>.md` | The same batch as a readable list: the 40 names, kind, province, Wikidata id, and ✅ when done. Made by `scripts/coverage.py`. |
| `docs/queue/packets/<batch>.json` | The **fact sheet** for that batch: what Wikidata, Wikipedia and the atlas already know about each item. It's built automatically on GitHub when a batch is added. Work from it instead of researching from scratch. |
| `docs/coverage.md` | The progress report: how many places have a story at each level, per province; people cards; and how many items of each batch are done. |
| `docs/place-story-format.md`, `docs/person-card-format.md`, `docs/3d-model-standard.md` | The formats. |

## The rules

1. **One batch, one worker.** A batch is done by the AI named in `assigned`, and nobody else touches its items.
2. **Claim before starting.** Set `"assigned": "chatgpt"` (or `"claude"`) and `"status": "in-progress"` on the batch's line, in the same branch as the work.
3. **Work on a branch, merge by pull request.** Name the branch `batch/<batch-id>`. GitHub runs the data check on the pull request; merge only when it's green. ChatGPT can't run the checks itself, so this is how its work gets checked before it goes live.
4. **Skip, don't guess.** If an item has no good source, or a person has no real tie to South Africa, leave it out and list it in the batch's `skipped` field with the reason, e.g. `"skipped":{"person:Q71031":"No tie to South Africa found."}`. Skipped items are never put in a batch again.
5. **Finish the batch.** Set `"status": "done"`. Whoever has a terminal (Claude) runs `python3 scripts/coverage.py` so `docs/coverage.md` counts it.
6. **New batches** come from `python3 scripts/coverage.py --new-batch places` (or `people`). The script never picks an item that's already covered or sits in an open batch. Only Claude runs it, so two batches can't be made at the same time. The fact sheet then appears by itself within a few minutes.

## Batch status

`open` (nobody yet) → `in-progress` (claimed) → `done`.
