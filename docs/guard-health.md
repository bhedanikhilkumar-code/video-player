# Guard health: which guards were measured, and what they caught

A green guard proves nothing until something it names is broken and the guard goes red. This file is the register of that
measurement: one line per guard that was actually tried, so the next lane does not have to guess which guards carry weight.

Method, the same for every row: run the guard green, break its subject in the bundle (`app-1.*.js`) or in `index.html`,
run it again, put the bytes back and check the sha. A guard that stays green under a mutation of the thing it names does
not test that thing.

Verdicts:

- **live** - the mutation turned it red. It catches the shape it names.
- **blind** - the mutation left it green. It does not catch that shape; the row says what closed the gap, if anything.
- **dead** - it cannot reach its own subject at all (it throws before asserting, or its premise never holds).

Measured on 2026-12-26 against the bundle main served that day (`app-1.6deaf75708.js`, later `app-1.37d7b1563f.js`), one
lane, one mutation at a time.

| guard | verdict | mutation | what happened |
| --- | --- | --- | --- |
| `round14534-a-save-does-not-move-the-other-tabs-place.browser.cjs` | live | `var qcurAdopt14534 = qcurNow14534 === null \|\| ...` -> `= false` | red at the queue-place assertion (`+ 'aaaaaaaaaaa' - 'bbbbbbbbbbb'`) |
| `round10408-the-import-undo-keeps-a-note-saved-after-it.browser.cjs` | blind (the pair's second half) | `post: post` -> `post: snap` in the undo record | stayed green: with one note in one video the note typed after the import overwrites the imported one, so the record reads the same either way. Closed by round 14618 |
| `round10413-a-refused-restore-does-not-count-the-rows.browser.cjs` | live; blind to the rollback target | rollback removed -> red (line 52). `marks = mnSnap10013` -> `marks = {}` -> green | the count shape is caught; a refused import that wipes the rows already on the device was caught by nothing. Closed by round 14604 |
| `round10111-a-reimport-says-the-library-already-held-it.browser.cjs` | live; guard-local gap | `carriedLists10111(d)` -> `(carriedLists10111(d) \|\| true)` | green here, red in `round8904-an-empty-point-is-not-nothing-new`, so the suite covers that shape and this guard does not |
| `round10153-an-import-merges-the-shelf-instead-of-replacing-it.browser.cjs` | live | the merge loop `archPrev10153.forEach(... push ...)` -> `void 0` | red at line 59: the file replaced the shelf and the device's parked rows were gone |
| `round14011-a-damaged-library-store-is-copied-before-a-save-replaces-it.test.cjs` | live | `localStorage.setItem("vp-corrupt-vp-library.v1", raw14011)` dropped | red: "the damaged bytes are copied before anything writes over them" |
| `round14108-a-damaged-last-restore-record-is-copied-before-the-next-restore-replaces-it.test.cjs` | live | the `vp-corrupt-vp-lastrestore.v1` copy dropped | red, same assertion |
| `round14124-a-damaged-archive-shelf-is-copied-before-its-next-save-replaces-it.test.cjs` | live | the `vp-corrupt-vp-archive388.v1` copy dropped | red, same assertion |
| `round14162-a-refused-restore-does-not-say-restored.browser.cjs` | live | `if (!okLib14162) { say(refused); return; }` -> `if (false) { }` | red: "it says the save was refused" |
| `round14209-a-backup-import-keeps-the-shelf-links-the-device-had.browser.cjs` | live | `mergeShelf14209(cleanMediaShelf346(...))` -> `cleanMediaShelf346(...)` | red (exit 1): the import replaced the shelf instead of merging the device's links |
| `round9195-every-store-the-reset-clears-has-a-name.test.cjs` | live | `"vp-zzunnamed777.v1"` added to the reset list (`var KEYS = [...]` in `index.html`) | red: "missing: vp-zzunnamed777.v1" |
| `round9196-every-store-name-on-the-storage-check-has-a-translation.browser.cjs` | live | `"vp-chanmap.v1": "Channel names"` -> `"Channel names zz"` | red: "missing: Channel names zz" |
| `round9202-every-store-the-code-touches-has-a-name.browser.cjs` | live | one `localStorage.getItem("vp-chanmap.v1")` -> `getItem("vp-zzunnamed777.v1")` | red: "vp-zzunnamed777.v1" |
| `round14484-the-restore-names-the-saved-searches.browser.cjs` | was red on main; cause found | none needed - the guard failed its own premise | the boot cleaner deleted `vp-saved-searches.v1` at every load (round 14510's object-only rule against a store whose reader parses an array), so the two saved searches were never on the device to back up. Green since round 14597 |
| `round14604-a-refused-import-keeps-the-rows-already-on-the-device.browser.cjs` | live (written to be) | all four rollbacks (`mnSnap10013`, `nnSnap10013`, `nlSnap10013`, `nSynSnap10013`) -> `{}` | red: "the list still shows the two moments the device holds: No moments saved for this video yet." |
| `round14618-the-import-undo-tells-the-pair-halves-apart.browser.cjs` | live (written to be) | `post: post` -> `post: snap` | red: "the imported moment nobody touched since is undone" |

Green on main but not mutated yet, so not in the register: `round9195-the-loop-box-buttons-do-what-the-panel-says`,
`round9196-every-whats-new-entry-points-at-something`, `round9202-a-pinned-row-survives-a-language-switch`.

Two shapes worth knowing while reading a green guard:

- A guard can be live for the half it was written for and blind to the other half of the same promise. 10413 counts, 14028
  speaks, 14604 keeps the rows - three guards, one promise, and only after all three does the promise have a test.
- A guard can pass because its scenario cannot tell two states apart, not because the code is right. 10408's one note made
  the import record's two halves identical; the mutation that broke the second half was invisible until a second store the
  import fills, and that nobody writes to afterwards, was added to the scenario.

Costs are in `docs/guard-costs.json`; the rules a new guard has to pass are in `docs/guard-discipline.md`. The three
`.test.cjs` guards above run in under a second each, so the copy-before-overwrite family is cheap to re-measure; the
browser guards cost 20-50 s each on a one-core box.
