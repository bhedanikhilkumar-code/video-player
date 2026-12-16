# Lane notes: moments, notes and lyrics

What this lane owns: the moment list and the markers a person adds, the notes text, and the lyric lines - what each
surface promises and whether it is true. Round numbers come from the shared list in `tests/` and these notes.

## What each surface promises, driven on 2026-12-16

Measured on the base `cbabf6c` with the embed stub round 3250 uses (a local file gives the app no video id, so every
one of these cards stays disabled and says "Load a video first"), a seeded `vp-notes.v1`, `vp-lyrics.v1` and
`vp-marks.v1` for `dQw4w9WgXcQ`, and one video loaded through `#linkInput` + `#loadBtn`.

- The moment list (`#markList`) paints one row per saved moment as `▶ 0:12 · first moment` followed by its five chips
  (`🔁` loop, `🔗` share, `🖼` picture, `✏` rename, `✕` remove). With no video loaded it says "Load a video first, then
  save a moment." A moment's writers all read `marksSave()` (rounds 7427-7429), so the success lines are honest.
- The Note card shows the saved note in `#noteBox` with an empty `#noteStatus`; typing writes "Saving..." and then
  "Note saved" or "Not saved - export a backup before closing." (round 9332's shape, measured by round 9332).
- The Lyrics card shows the saved words in `#lyricsBox`, and its status line does the same, because `lyricsFlush()`
  asks the store (round 9332).
- Both cards' single-item Clear buttons did **not** ask the store. That is round 9812 below.

## Two instrument notes for anyone driving these cards

- The toast keeps its last words after it hides. `#vpToast`'s text is still "Note cleared" long after the note is
  gone, so a wait for "the text is empty" never returns. Wait for the `show` class to come off, and read the text
  only while it is on.
- One note at a time: the refusal sentence is raised for 6 s, so a second action taken straight after a refused one
  waits behind it. Wait the line out rather than shortening the test.

## Round 9812: a single note and a single set of lyrics claim the clear only when the device took it

False before: the Note card's Clear emptied the box, wrote, and said "Note cleared" with an Undo without reading the
write. On a device that refused it the store kept the note - measured, `vp-notes.v1` still held "a note a person
wrote" under a toast that said the note was cleared - and the reload after that wrote the empty note over the store
from the pagehide flush, so the note was gone with nothing having said the clear failed. The Lyrics card's Clear
lyrics had the same shape and a worse reading: "Lyrics cleared" went up while the words were still in the store and
had come back into the box, because the round-467 merge helper returns the stored value on a refusal.

True now: `noteFlush()` and `lyricsFlush()` return what the store answered, and both clears read it. A refusal puts
the words back on screen, offers no Undo for a clear that did not happen, and says the app's one refusal sentence
("Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.", round 9445).
No new sentence and no new translation row: the sentence was already in `TR_MSG` with its Hindi and Gujarati.

Before and after, measured by `tests/round9812-a-clear-claims-the-clear.browser.cjs`:

| reading | before | after |
| --- | --- | --- |
| toast after a refused Note clear | `Note cleared` | `Could not save: ... export a backup.` |
| `vp-notes.v1` after it | still holds the note | still holds the note |
| the note on screen after it | gone | still there |
| Undo offered | yes | no |
| toast after a refused Lyrics clear | `Lyrics cleared` | `Could not save: ... export a backup.` |
| `vp-lyrics.v1` after it | still holds the lyrics | still holds the lyrics |
| toast after a clear that landed | `Note cleared` / `Lyrics cleared` | unchanged |

Red-first: the test fails on the base at "a refused clear is not called cleared: Note cleared". Each guard was shown
able to fail on its own path: with the Note guard mutated to `if (false)` the run stops at the Note assertion
(`Note cleared`), and with only the Lyrics guard mutated it stops at the Lyrics one (`Lyrics cleared`).

Still open on this seam, found while driving it and not fixed here:

- The Note card's Clear-all chip (round 9322) says the short refusal sentence while the rest of the app now says the
  long one (round 9445) - one failure read two ways, inside one card.
- A note cleared with a refused write leaves the deletion in memory, so any later successful save from that page
  writes the deletion over a store that still holds the note. Round 9812 restores memory at the clear; the same
  window exists on every refused `notesSave()` call, and it is worth measuring before it is called a defect.

## Round number collision, 2026-12-16

This round's number was taken twice while it was being written: 9804 and 9805 landed from worker 17 and 9806 from
worker 15 in the same hour, and a first landing attempt carrying the marker 9804 is unmerged (PR #3215, closed) and
should be ignored. The round is 9812. Check `tests/`, `scripts/patch-*.py` and these notes for the highest number
immediately before landing, not when the round starts - main moves every 30 to 60 seconds.
