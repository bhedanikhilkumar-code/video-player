# Where each store rides: backup, restore, storage panel, reset

Written round 8157 (worker 2). This is the reference for one question: a store the app writes to
`localStorage` has to be known to four places, and it is easy to add a fifth store without telling any
of them. Two of the four can be checked by reading the source; two cannot, and this file says why so
nobody re-derives it or trusts a count that came from a bad model.

## The four places

| Place | Where it lives | Enumerable from source? |
| --- | --- | --- |
| Backup (export) | the key array near `["vp-lp.v1", "vp-lp-pos.v1"` in `index.html`, plus `VP_RAW_KEYS`, plus the `settings` map | **No**, see below |
| Restore (import) | the same key array, repeated in the import path | **No**, same reason |
| Storage panel names | `var NAMES = { ... }` in the storage-check card | **Yes**, exact |
| Reset to default | `var KEYS = ["vp-prefs.v1", ...]` in the reset chip | **Yes**, exact |

### Why the panel column is not "missing"

An unnamed store is still listed. The card prints `T(NAMES[k] || "Other data")` and appends the raw key
in brackets when there is no name, so the column means **"shows a raw key to a person"**, not "is
absent". Naming a store is a change to what a person reads, which is why rounds 247, 545, 6084-6087,
7654-7657, 8156 and 8157 each named one or two rather than naming everything: the small flags and
one-word choices are fine as they are, and a name for every key buries the ones that matter.

### Why the backup and restore columns cannot be counted from the key lists

The backup carries three different things:

1. an explicit key array (playlists, positions, cue sheets, chapters, subtitle timing, ...);
2. the `VP_RAW_KEYS` table, for settings that are a single validated value;
3. a `settings` map holding **whatever is in `localStorage` when the export runs**.

So a store absent from the first two still rides the backup through the third. A sweep that counts
"not in the explicit list" as "not backed up" is wrong, and will report about a hundred false gaps -
which is exactly what the first pass of the round-8157 sweep did.

**Check this column empirically instead.** Write the store, export through the backup chip, read the
blob, and look for the key. That is how `vp-suboff314.v1` was proved to ride the backup in round 8156,
and how the same store was then proved to come back through the import: export, remove the key, import
the same file through the import chip, and read the store again.

## How to run the exact columns

1. Collect every key the app writes: `localStorage.setItem/getItem/removeItem("vp-...")` plus
   `var NAME = "vp-..."` constants. About 130 keys today.
2. Slice the two lists by a distinctive anchor, not by the first `var KEYS = [` in the file - there is
   more than one `KEYS` array, and the first pass read the wrong one and reported that a key it had just
   added was absent.
3. **Reconcile before reporting.** Take one key you know is in all four lists and confirm the sweep sees
   it. If a sweep reports a large number of gaps, suspect the model before the product: the same mistake
   produced "59 sheet rows untranslated" (round 8149, wrong table) and "110 backup gaps" (round 8157,
   wrong model of the backup).

## What the exact columns show (as of round 8157)

**Reset list, correct as it stands:**

- Content the reset keeps, because its own dialog says so: queue, favourites, playlists, history, stats,
  notes, tags, saved moments, lyrics, photo notes, media shelf and positions, saved searches, chapters,
  restore points.
- Choices the reset clears, including every store added by rounds 229, 238, 282, 300, 374, 376 and 6013.
- Fixed tonight: `vp-suboff314.v1` (own subtitle timing) was in none of the four lists - reset kept a
  correction for every file, the backup carried none, the restore did not read them, and the panel could
  not show they existed (round 8156).

**Storage panel names, fixed tonight:** chapters, interval routines and circuit presets were the
remaining unnamed stores of a kind a person builds up (round 8157).

**Storage panel names, still unnamed on purpose:** about 70 stores, nearly all single flags
(`vp-tour.v1`, `vp-tips-off.v1`, `vp-lang-offer.v1`) or one-word choices. Naming them is not an
improvement, and treating the count as a defect list is the mistake this file exists to prevent.

## When you add a store

Add it to the reset list if it is a setting, to `NAMES` if it can grow, and to the backup if it is
something a person would miss on a new phone. Then run the two exact columns again, and prove the
backup half with a real export rather than by reading the array.

## vp-library.refused.v1 (round 13529)

Rows the library's validator refused, kept instead of deleted by the next save. One record per row: the list it came from,
why it was refused, and the row as it arrived. Capped at 20, oldest dropped first, one record per row rather than one per
load.

- Backup: **not carried**, deliberately. A backup means the lists the app can read, and a refused row exported and
  re-imported would be quarantined again by the same validator. If a later build can read those rows, that is the round to
  decide it, and this line is the place to change.
- Storage panel: named "Refused rows", because it can grow and a raw key is what a person reads otherwise.
- Reset: **not kept**. A reset is the one place a person asks to start clean, and refused rows are what clean means.
