# Translation gaps: what a Hindi or Gujarati reader still gets in English

The app carries one table of sentences, each with a Hindi and a Gujarati line. A sentence passed to `T()` that is not
in that table falls back to English at runtime, so a missing row is a sentence a Hindi or Gujarati reader sees in
English. The guard `tests/round16143-translation-gaps-are-written-down.test.cjs` recomputes this survey from the
bundle and fails when this page and the bundle disagree, so the list cannot go stale.

## The count

| what | how many |
| --- | --- |
| sentences in the table | 12165 |
| distinct sentences the app passes to T() | 4460 |
| passed to T() with no table row (shown in English) | 119 |
| table rows whose Hindi or Gujarati is still the English line | 5 |

## The sentences shown in English (119)

A sentence that ends mid-word is a fragment the app builds by concatenation; those need the whole sentence changed,
not a row added.

- `(Remembered for this video.)`
- `1 folder did not fit - you can keep `
- `A playlist holds up to `
- `Added inside the video file, so one file holds both`
- `Already in the queue, or the queue is full at `
- `At`
- `Balance`
- `Cancel the download`
- `Caption language`
- `Captions in the saved file`
- `Captions will be added to the video.`
- `Captions:`
- `Chapter {t} is past the end of this file, so it plays from the end.`
- `Container`
- `Container of the saved file`
- `Container set to {f}.`
- `Container:`
- `Converted on the server - it takes longer than the plain download`
- `Converting the file...`
- `Converting to {f}...`
- `Copied 1 picked video`
- `Copied {n} picked videos`
- `Could not play`
- `Could not restore it: the playlist list is full at `
- `Cue value`
- `Every video in this playlist is the same one - there is no other order to shuffle into.`
- `Exit full screen`
- `Finishing the download you started before the page reloaded...`
- `Include subtitles`
- `It came as {n}p, not the {m}p you picked.`
- `Keep as is`
- `Kept the picked videos and removed 1`
- `Kept the picked videos and removed {n}`
- `Locking pauses playback. Unlock, then press Play to continue.`
- `MP4 (smaller) caps the picture at {h}p.`
- `MP4 plays everywhere - WebM and MKV suit a webm-only site`
- `Moment list is full (`
- `Moved 1 video to the end of the queue.`
- `Moved {n} videos to the end of the queue.`
- `Normal speed`
- `Not added because the most-watched lists are full: `
- `Nothing playing from the queue - moved 1 video to the top.`
- `Nothing playing from the queue - moved {n} videos to the top.`
- `Older timer events are not shown: {n}.`
- `Picked 1 video plays next.`
- `Picked {n} videos play next.`
- `Practice loops are full at {n} files. The loop saved for "{f}" was dropped.`
- `Quiet hours kept the {t} alarm silent.`
- `Removed 1 video from the queue`
- `Removed {n} videos from the queue`
- `Same download as another row`
- `Same download as another row - Cancel stops both.`
- `Saved 1 video to Watch later.`
- `Saved {n} videos to Watch later.`
- `Skipped {n} link(s) with no picture to save.`
- `Some did not fit - saved channels stop at `
- `Some stayed archived - Watch later is full (`
- `Stopped`
- `Subtitles`
- `The alarm rang at {t}.`
- `The bin keeps the last `
- `The cancel did not reach the server, so the download may still finish.`
- `The cancel did not reach the server, so the download may still finish. Tap Retry to start it again.`
- `The download finished after the page reloaded, so it was saved now.`
- `The duration and sizes above are for the whole file. Your clip comes back shorter.`
- `The file came as {f} - this site serves it ready-made, so the container was not changed.`
- `The file came as {f}, not the {g} you picked.`
- `The file will be kept as the site made it.`
- `The moments list is full at `
- `The most-watched list in this backup could not be read.`
- `The queue holds up to `
- `The queue is full (`
- `The queue is full at `
- `The sleep timer ended at {t}; nothing was playing.`
- `The sleep timer paused the video at {t}.`
- `The timers did this`
- `The video will be saved without captions.`
- `This chip appears when Watch later holds more than 30 videos - it folds the long list.`
- `This chip is hidden while a search is on - clear the search to fold the long list.`
- `This file already carries the timing saved in it, so the shift is at zero.`
- `This link asks for {n}x. Your speed ceiling keeps it at {m}x.`
- `This link carries sound only - there is no picture to save.`
- `This link has no sound - there is nothing to save as audio.`
- `This memory holds {n} videos - the memory for {id} was forgotten.`
- `This site had no caption in that language - the video was saved without captions.`
- `This video already has `
- `Those videos are already in the queue (or the queue is full at `
- `To`
- `Trimming the clip...`
- `Video format`
- `Video format of the saved file`
- `Video format set to {f}.`
- `Video format:`
- `Volume boost`
- `Watch later is full (`
- `Watch later is full at `
- `While you were away`
- `Your previous subtitles are unchanged.`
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
- `to`
- `video {s}`
- `{a} already in Watch later, {b} left out - Watch later is full at `
- `{a} already in the queue, {b} left out - the queue holds `
- `{name} and {n} more left out - the queue holds `
- `{name} could not be played`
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
