# Translation gaps: what a Hindi or Gujarati reader still gets in English

The app carries one table of sentences, each with a Hindi and a Gujarati line. A sentence passed to `T()` that is not
in that table falls back to English at runtime, so a missing row is a sentence a Hindi or Gujarati reader sees in
English. The guard `tests/round16143-translation-gaps-are-written-down.test.cjs` recomputes this survey from the
bundle and fails when this page and the bundle disagree, so the list cannot go stale.

## The count

| what | how many |
| --- | --- |
| sentences in the table | 12165 |
| distinct sentences the app passes to T() | 4046 |
| passed to T() with no table row (shown in English) | 56 |
| table rows whose Hindi or Gujarati is still the English line | 5 |

## The sentences shown in English (56)

A sentence that ends mid-word is a fragment the app builds by concatenation; those need the whole sentence changed,
not a row added.

- `At`
- `Could not play`
- `Every video in this playlist is the same one - there is no other order to shuffle into.`
- `Exit full screen`
- `Locking pauses playback. Unlock, then press Play to continue.`
- `No subtitle file is loaded for this file. Load one, and its lines appear over the video.`
- `Not added because the most-watched lists are full: `
- `Older timer events are not shown: {n}.`
- `Quiet hours kept the {t} alarm silent.`
- `Removed 1 video from the queue`
- `Removed {n} videos from the queue`
- `Saved 1 video to Watch later.`
- `Saved {n} videos to Watch later.`
- `Some did not fit - saved channels stop at `
- `Some stayed archived - Watch later is full (`
- `Subtitles`
- `The alarm rang at {t}.`
- `The bin keeps the last `
- `The moments list is full at `
- `The most-watched list in this backup could not be read.`
- `The queue holds up to `
- `The queue is full (`
- `The queue is full at `
- `The sleep timer ended at {t}; nothing was playing.`
- `The sleep timer paused the video at {t}.`
- `The timers did this`
- `This chip appears when Watch later holds more than 30 videos - it folds the long list.`
- `This chip is hidden while a search is on - clear the search to fold the long list.`
- `This link asks for {n}x. Your speed ceiling keeps it at {m}x.`
- `This memory holds {n} videos - the memory for {id} was forgotten.`
- `This one needs a saved playlist. No saved playlists yet, so make one first.`
- `This video already has `
- `Those videos are already in the queue (or the queue is full at `
- `To`
- `Volume boost`
- `Watch later is full (`
- `Watch later is full at `
- `While you were away`
- `at`
- `hr`
- `in`
- `is full (`
- `left out - Watch later is full at `
- `left out - the queue holds `
- `more did not fit - Watch later is full at `
- `of`
- `on`
- `skipped: a video keeps up to `
- `stayed - Watch later is full at `
- `{a} already in Watch later, {b} left out - Watch later is full at `
- `{a} already in the queue, {b} left out - the queue holds `
- `{name} and {n} more left out - the queue holds `
- `{n} could not be marked: history keeps the newest {cap} videos.`
- `{n} did not fit - Watch later stops at `
- `{n} folders did not fit - you can keep `
- `{n} not added: the queue is full at `

## Rows whose translation is still the English line (5)

- `<1%`
- `BPM`
- `Nightcore`
- `RMS (dBFS)`
- `YouTube`
