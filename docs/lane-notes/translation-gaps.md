# Translation gaps: what a Hindi or Gujarati reader still gets in English

<!-- recounted by w29 (round 17603): the table counted 13591 rows and the page measured 4740 distinct T() sentences - the counts drifted as rows were added without this page. -->

The app carries one table of sentences, each with a Hindi and a Gujarati line. A sentence passed to `T()` that is not
in that table falls back to English at runtime, so a missing row is a sentence a Hindi or Gujarati reader sees in
English. The guard `tests/round16143-translation-gaps-are-written-down.test.cjs` recomputes this survey from the
page and fails when this page and the tree disagree, so the list cannot go stale.

The table is measured across every shape the app writes a row in - the object literal, `TR_MSG["key"] = [...]`,
`Object.assign(TR_MSG, {...})`, `vpTrAdd({...})` and the guarded merges - because a row written in a shape a survey
cannot see is a row the survey wrongly reports missing. `tests/translation-rows.cjs` holds that one implementation,
and both the guard and this page read it.

## The count

| what | how many |
| --- | --- |
| sentences in the table | 13591 |
| distinct sentences the app passes to T() | 4740 |
| passed to T() with no table row (shown in English) | 0 |

## The sentences shown in English (0)

A sentence that ends mid-word is a fragment the app builds by concatenation; those need the whole sentence changed,
not a row added.

<!-- eW16gapcount: the count above is measured, not typed - the guard re-measures it on every run. -->
