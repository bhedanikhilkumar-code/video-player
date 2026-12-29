# Translation gaps: what a Hindi or Gujarati reader still gets in English

The app carries one table of sentences, each with a Hindi and a Gujarati line. A sentence passed to `T()` that is not
in that table falls back to English at runtime, so a missing row is a sentence a Hindi or Gujarati reader sees in
English. The guard `tests/round16143-translation-gaps-are-written-down.test.cjs` recomputes this survey from the
bundle and fails when this page and the bundle disagree, so the list cannot go stale.

## The count

| what | how many |
| --- | --- |
| sentences in the table | 13450 |
| distinct sentences the app passes to T() | 4046 |
| passed to T() with no table row (shown in English) | 0 |
| table rows whose Hindi or Gujarati is still the English line | 0 |

## The sentences shown in English (0)

A sentence that ends mid-word is a fragment the app builds by concatenation; those need the whole sentence changed,
not a row added.


## Rows whose translation is still the English line (0)

