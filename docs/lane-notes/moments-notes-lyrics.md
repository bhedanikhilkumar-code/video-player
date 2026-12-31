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
- Both cards' single-item Clear buttons did **not** ask the store. That is round 9813 below.

## Two instrument notes for anyone driving these cards

- The toast keeps its last words after it hides. `#vpToast`'s text is still "Note cleared" long after the note is
  gone, so a wait for "the text is empty" never returns. Wait for the `show` class to come off, and read the text
  only while it is on.
- One note at a time: the refusal sentence is raised for 6 s, so a second action taken straight after a refused one
  waits behind it. Wait the line out rather than shortening the test.

## Round 9813: a single note and a single set of lyrics claim the clear only when the device took it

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

Before and after, measured by `tests/round9813-a-clear-claims-the-clear.browser.cjs`:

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
  writes the deletion over a store that still holds the note. Round 9813 restores memory at the clear; the same
  window exists on every refused `notesSave()` call, and it is worth measuring before it is called a defect.

## Round 9814: a cut ends on a whole letter

Three cuts were made in UTF-16 units: the saved-lyrics row's first line (`firstLine.slice(0, 40)`) and the two share
cards' title lines (the moment card's `lines[1]` and the video card's `lines[2]`, each `.replace(/.{0,2}$/, "")`). In
Hindi and Gujarati a letter carries its virama and the letter under it as separate code units, so a cut can end a line
on a base letter whose marks were thrown away - a different syllable from the one the person wrote. Measured on the
base with `क्ष` repeated 20 times: the saved-lyrics row ended `…क` with the next character in the line a virama, and a
moment card title line ended the same way.

`vpGraphemes9814` / `vpCutGraphemes9814` / `vpDropGraphemes9814` now cut by grapheme, using round 5590's
`Intl.Segmenter` shape with its `\P{M}\p{M}*` fallback, and all three sites use them. Test:
`tests/round9814-a-cut-ends-on-a-whole-letter.browser.cjs` asserts the property rather than the wording - whatever a
cut keeps, the next character in the source is not a combining mark - in the saved-lyrics row and on the moment card.
Each guard was mutated back on its own and the run stopped at that site's assertion.

Read while measuring, and worth recording: worker 17 reported the card cut as able to halve a surrogate pair. It does
not - `.{0,2}$` is greedy and takes two whole units at the end of a line, so an emoji there is removed whole. The
defect is the dangling letter, and that is what is fixed.

## Round 9813 collided with worker 10's 9813

Two rounds carried 9813 and both landed: this lane's note and clear fix (merge 10b1f744) and worker 10's playlist
arrow round (merge d6179707). Nothing was renumbered afterwards; main allocates numbers centrally from 9813 on, and
this lane's next number is 9814.

## Round 9815: a refused note save does not stay armed

Round 9813 restored the words at the Note card's Clear. Every other way into `noteFlush()` still left the deletion in
memory: empty the box (select-all and Backspace) under a refused write and the store still held the note, but the
deletion stayed armed, and the next save this page made - for a different video, so the note was the only other change
in flight - deleted it from the store. Measured on the base: after the refused empty and one note typed on a second
video, `vp-notes.v1` held `{"M7lc1UVf-VE":"a note on the other video"}` and the first note was gone with nothing said.

Two changes in `notesSave()`'s refusal path and `noteFlush()`: on a refusal the store is the truth for anything this tab
removed (text this tab added stays in memory, so the box keeps the person's words and a later save retries them), and an
empty box whose save was refused is refilled from the store instead of being left showing a deletion that did not
happen. Test: `tests/round9815-a-refused-note-save-does-not-stay-armed.browser.cjs`, red on the base at "it did not
write the refused deletion over the first note".

Read on the way, worth knowing before the next sweep of this seam: the Clear button's own path is already safe because
of 9813, so a test that uses Clear proves nothing about the other paths - the box is the surface, not the button.

## Round 9816: the moment list claims a clear only when the device took it

Same shape as 9813, one card along: the Clear moments chip deleted this video's moments, saved, and said "Moments
cleared (n)" with an Undo without reading what `marksSave()` answered - though that helper has reported a refused write
since round 7427 and every other moment writer reads it. Measured on the base: with vp-marks.v1 refusing, the toast read
"Moments cleared (2)" while the store still held both moments and the list emptied on screen.

The clear now reads its write: a refusal puts the moments back, offers no Undo, and says the round-9445 sentence. Test:
`tests/round9816-moments-cleared-reads-its-write.browser.cjs`, red on the base at "a refused clear is not called
cleared: Moments cleared (2)".

Measured and already true, so nothing was changed: the Clear-all notes chip no longer says the short refusal sentence -
round 9445's unification reached it before this lane got there. Its test was written red-first anyway
(`tests/round9816-the-clear-all-chip-says-the-one-sentence.browser.cjs`) and passes on the base, which is the record
that the leftover was already closed.

## Round 9817: the moment card's heading is in the person's language

The moment card drew its heading as the literal `"SAVED MOMENT"` while the video card next to it drew
`T("NOW PLAYING")`. Measured in Hindi with both cards drawn on one page: the video card said "अभी चल रहा है" and the
moment card said "SAVED MOMENT", with the title, the moment name and the scan line around it all in Hindi. A share card
is the most public sentence in this seam - it goes into someone else's chat as a picture - so a heading in English in a
Hindi app is a hole the person cannot close by switching language.

The heading now goes through `T("SAVED MOMENT")` with the app's own words for a moment, the same ones "My saved
moments" already uses, minus the "my" (hi "सेव किए पल", gu "સાચવેલી ક્ષણો"). Test:
`tests/round9817-the-moment-card-heading-is-in-the-persons-language.browser.cjs` draws the card in en, hi and gu,
records what the canvas is asked to draw, and asserts the heading is the app's own table value and not the English
literal. Red on the base at "the hi card does not say SAVED MOMENT".

The test asks the page for `T("SAVED MOMENT")` instead of carrying the Hindi and Gujarati strings itself: a hand-copied
Gujarati constant failed against a card that was already right, which is the instrument lying rather than the app.

## Round 9818: the sync bar claims a sync only when the device took it

The tap-to-sync bar stamped a second per line and, on the last line, wrote the times and said "Lyrics synced - lines now
follow the song exactly." without reading what the write answered. `lyrSyncSave()` hands the write to the round-467
merge helper, which returns the stored value when the device refused it, so on a refused write the person was told the
lines follow the song exactly and the next reload had no sync at all.

The completion path now compares what the store holds with the times it meant to write, and `lyrSyncStop` speaks either
the synced sentence or the app's one refusal sentence. Test:
`tests/round9818-lyrics-synced-reads-its-write.browser.cjs`.

The instrument lesson, which cost this round its first version: sampling the toast once, 1200ms after the sync, read
only the storage warning that the refusal queues 900ms later - so the test PASSED on the base while the false sentence
was still being said. The test now records every sentence the toast carries through a MutationObserver and asserts the
false one never appears. A toast that is replaced is not a toast that was never said.

## Round 9819: "Note copied" is said only when the copy returned true

The Note card's Copy button fell back to `document.execCommand("copy")` when the clipboard API refused, called its
success handler whatever that returned, and said nothing at all when the fallback threw. Measured on the base: with the
clipboard API rejecting and execCommand returning false, the card said "Note copied" over an empty clipboard. Round
9230 settled this shape for another copy button and `momentLinkCopy` already reads its result; this one did not.

The fallback now reads the result and names the failure in the app's existing words ("Could not copy. Try again."),
including when it throws. Test: `tests/round9819-note-copied-reads-the-copy.browser.cjs`, red on the base at "a copy
that failed is not called copied: [Note copied]".

The moment list's own rows, swept the same way in the same pass and already honest: add (7427), rename (7429), the
share-link copy (`momentLinkCopy` checks `done`), and the Clear chip (9816). The rows that remain unmeasured in this
seam are the picture and loop chips, which belong to other lanes' surfaces.

## Round 9820: the damaged-moments-store guard the note cited did not exist

This note cited `tests/round9402-a-damaged-moments-store-keeps-its-bytes.browser.cjs` for the moments store's damaged-write
fix, and no file by that name is in the tree: a grep for the store it names (`vp-corrupt-vp-marks`) found only round9428,
which is the load-time count. A note that cites a test the tree does not have is worse than no note, because the next
person trusts it and stops looking.

The promise is real and it holds - the test now exists and passes: a store another tab leaves truncated mid-session
(`{"dQw4w9WgXcQ":[{"t":12,"name":"first mo`) is copied to `vp-corrupt-vp-marks.v1` byte for byte, the save carries on from
an empty map, the moment added through the app's own chip lands, and the person is told "Your saved marks could not be
read and was reset." rather than that storage is full. Shown able to fail: with `if (damagedM9402)` mutated to
`if (false)` the run stops at "the damaged bytes are kept byte for byte: null".

Two instrument notes from writing it: the Add-moment chip asks for a name first (`#vpAskBg`), and the dialog's input has
no id - it is `#vpAskBg input.vp-ask-in`; `#vpAskMessage` is the label, not a field.

## Round 9821: the corrupt-store notice says it in every language and every number

The notice read "Your saved {what} could not be read and was reset.", with the label filled from the store key - so it
said "your saved marks ... was reset" (plural subject, singular verb) and "your saved library ... was reset" (correct).
Main's ruling: remove the agreement instead of satisfying it. The sentence is now "Could not read your saved {what}.
Starting fresh.", with the two "along with N other stores" variants reworded the same way, and the Hindi and Gujarati
rows carry the same shape (hi "आपका सहेजा {what} पढ़ा नहीं जा सका। नए सिरे से शुरू।", gu "તમારું સાચવેલું {what} વાંચી
શકાયું નહીં. નવેસરથી શરૂ."). The app's own voice says "Could not ..." rather than "Couldn't ...", so the sentence follows
the app.

The pins on the old sentence were restated in the same commit, which is the half that gets skipped: rounds 9388, 9389,
9399 and 9436 (three matches) plus this lane's 9820. 9436 also pinned `/saved activity /` with a trailing space, which
the new full stop breaks - it is `/saved activity\b/` now.

Not verified in this run: 9389 needs /tmp/soak.mp4, a fixture the sandbox reset removed, so it could not be run here; its
pin was restated by the same rule and the test needs a box where that fixture exists.

## Round 9930: 9389's pin, run at last, and the second place it pinned the old words

9389 was left unproven in 9821 because it opens /tmp/soak.mp4 and this box's reset had removed it. The fixture is a
generated 120-second testsrc mp4 (`ffmpeg -f lavfi -i testsrc=size=160x120:rate=5 -t 120`), and the test then passes
end to end: a store broken mid-session is copied byte for byte, repaired on the next save, announced once, and the place
keeps working.

Running it found a pin the 9821 sweep missed, which is the reason the rule says run them rather than restate them: the
test found its sentence with `notes.find(t => /could not be read/.test(t))`, lowercase and without the new words, so it
selected nothing and failed on a notice that was correct. It is `/Could not read your saved/` now. A grep for the
sentence finds the assertions that quote it; it does not find the finders that look for it in their own words.

Read while running it, and not fixed here: in Hindi and Gujarati the notice still names the store in English, because
the label comes from the storage key - measured, "आपका सहेजा marks पढ़ा नहीं जा सका। नए सिरे से शुरू।" and "તમારું
સાચવેલું marks વાંચી શકાયું નહીં. નવેસરથી શરૂ." Whether the store names should be translated is a copy decision for main,
not something to invent here.

## Round 9931: the notice names the store in the person's language

The label came from the storage key, so a Hindi or Gujarati notice carried an English word inside a translated
sentence: measured "आपका सहेजा marks पढ़ा नहीं जा सका।" and "તમારું સાચવેલું marks વાંચી શકાયું નહીં." A reader sees an
unfinished translation.

`STORE_WORDS9931` now maps the stores whose surface has a word of its own to that word - T("Moments") (पल / ક્ષણો),
T("Continue watching"), T("Channels"), T("Lyrics"), T("Lyrics sync"), and "Library" (लाइब्रेरी / લાઇબ્રેરી, the word the
app already prints inside its own sentences, added as a key so it goes through the same table). A store with no word of
its own keeps its key name, and the note says so rather than inventing vocabulary. The map lives at the outer scope
because the boot scan names its first store from the same map - the first attempt declared it inside the notice function
and the boot notice then threw and said nothing, which the test caught as an empty toast.

Test: `tests/round9931-the-notice-names-the-store-in-the-persons-language.browser.cjs` - the moments store in Hindi, the
library store in Gujarati, and vmem (no word of its own) in Hindi, which must keep its key name. Red on the base at
"and it does not carry the English store name".

## The count sweep on this seam, measured and clean

The class main asked for after 9931: a count interpolated into a sentence by a code path rather than by a plural rule.
Measured here rather than argued.

- The clear notices say their count in brackets - "All notes cleared (1)", "सभी नोट्स मिटाए (1)", "બધી નોંધો સાફ થઈ (1)" -
  at 1 and at 5 in all three languages. That shape is round 9382's decision (put the verb first so the count needs no
  agreement), so one note reading "(1)" is deliberate, not a miss.
- `scripts/plural-sweep.py` lists five placeholder candidates in this seam. Each one answers "can the count be one?" with
  no: "Notes imported: {n}" and "Notes/Moments/Lyrics: {n} videos on this device, {m} of them from the backup" only
  appear when the device holds MORE than the backup brought, so n is at least 2, and "Not added because the notes list
  is full at {n}" carries the cap, which is never 1.
- The zero state speaks in each language's own words: "No saved lyrics yet. Paste a song's words in the Lyrics card
  first." / "अभी कोई लिरिक्स सेव नहीं. ..." / "હજી કોઈ લિરિક્સ સાચવેલી નથી. ...", and both boxes say "Load a video first,
  then ..." in their own language.

The other 68 placeholder candidates the sweep lists are other lanes' surfaces (the queue's "Added {n} videos", the
calendar's "{n} videos this day", the player's "{n} seconds"); they are named here so this seam's clean reading is not
mistaken for the whole sweep being clean.

## Round 9933: the count reading, turned into a guard

9932 read this seam's counts and found them clean; a reading nothing holds stops being true the next time a sentence is
edited, so the reading is a test now. `tests/round9933-the-clear-notices-keep-their-count-shape.browser.cjs` seeds one
note and five notes in English, Hindi and Gujarati, clicks Clear all, and asserts the notice ends in "(n)" and that the
sentence before the count is identical at one and at five - the property round 9382 bought, stated as a property rather
than as three strings. It then reads the empty saved-lyrics state in all three languages and fails if either translated
state falls back to English.

Shown able to fail: with the clear's `" (" + ids.length + ")"` mutated to `" " + ids.length`, the run stops at "en: one
note says its count in brackets: All notes cleared 1"; the mutation was in the file and on the path the test drives, then
reverted byte-identically (no app file changed in this round).

## Round 9934: a day that has not happened is counted by no figure

A device whose clock runs ahead stamps a future day in `vp-stats.v1`, and the stats card read it into some figures and
not others: "This month" counted it and the weekend/weekday split called it a weekend day ("weekends 1 min/day (1 day)"
with the only weekend day still four days away), while "This week" and the daily average's span excluded it. The card
describes what has happened, so a day that has not happened has no watching.

The fix is one place, where the days are read: at load, a key later than today is dropped from `stats.days` and its
seconds come off `stats.total` in the same step, so no surface can disagree again - the total and the day map cannot
describe different worlds. The write path is untouched: the tick only ever stamps today.

Test: `tests/round9934-a-day-that-has-not-happened-is-not-counted.browser.cjs` seeds the same two watched days with and
without a day four days ahead and asserts every figure reads the same in both. Red on the base at "the month does not
count a day that has not happened: This month: 1 hr 2 min"; with the drop mutated to a no-op it goes red again, and the
mutation was reverted byte-identically.

Two things this round does not settle, both measured and written down rather than guessed:
- The `videos` map has no date, so a future day's seconds leave `stats.total` but its video entry stays until the next
  save rewrites it; the per-video rows can still show a video whose only watch was on the dropped day.
- "Yesterday: 1 min · usual day 1 min (2 days)" was read with the earlier days at 45 s and 60 s, where the arithmetic
  says 52 s and `fmtWatch` floors - so the figure is not the plain mean of what I seeded. Worth a round of its own.
## Round 9935 - a day that has not happened takes its per-video time with it

9934 dropped the future day from `stats.days` and `stats.total`, but the per-video rows carried no date, so the time from
that day stayed in them: measured on the base with a day four days ahead holding 1 hr of one video, "Average per play" read
"30 min · 4 YouTube plays" where the card counts 15 min, and Most watched showed that video at "1 hr 40 min" against a total
of "1 hr". The card counted the day away and a row still counted it - two numbers that cannot both be right.

The fix records the day with the second: `stats.vday[day][videoId]` is written in the same `statsAdd` that bumps the day,
the hour and the row, and the load-time drop now takes the day's own rows' seconds with it. The two-tab save carries the map
the way it carries the days, so a tab's own day is not lost. A store written before this round has no such record, and the
drop does not guess a split for it: the rows are held to the figure the card counts, so no per-video row claims more
watching than the total has. That is a stated price, not a clean answer - for those stores the individual row numbers are
scaled, and only the day that has not happened can make that path run.

Test: `tests/round9935-a-day-that-has-not-happened-takes-its-per-video-time-with-it.browser.cjs` seeds three stores - no
future day, a future day with its per-video record, and a future day without one - and asserts the dated store reads exactly
like the control (15 min a play, rows of 40 and 20 min) and the undated store never shows a row above the total. Red on the
base at "the day that has not happened is not in the per-play average: Average per play: 30 min". Two mutations, both
reverted byte-identically: the attribution subtraction turned off (dated store reads "50 min" and "10 min"), and the
row-to-total clamp turned off (undated store averages "30 min" a play).

Still open, measured and written down rather than guessed:
- `stats.hours` has no date either, and a future day's hour buckets survive the drop the same way the video rows did.
- `stats.plays` has no date, so a play made on the dropped day stays in the count the per-play average divides by.
- "Yesterday: 1 min · usual day 1 min (2 days)" was read with the earlier days at 45 s and 60 s, where the arithmetic says
  52 s and `fmtWatch` floors - so the figure is not the plain mean of what I seeded. Worth a round of its own.

## Round 9936 - the hour and the play carry the day they happened on

9934 and 9935 took a future day out of the days, the total and the per-video seconds, but `stats.hours` and `stats.plays` had
no date either. Measured on the base that carries 9935, with a day four days ahead holding 1 hr at 9am and two plays: the
totals line read "1 hr watched · 6 YouTube plays · 2 YouTube videos" - the hour already gone from the total, the two plays
still counted, so the line itself said a play happened on a day the card does not count. The per-play average divided by 6
where it should divide by 4, the when-you-watch summary and the peak hour were shaped by the 9am hour that has not happened,
and video b's row read "1 hr 40 min · 4 plays" against a total of "1 hr".

The fix gives the hour and the play the day the same way the seconds have it: `stats.hday[day][hour]` is written beside the
hour bucket, and the play is recorded in `stats.vday[day][videoId]` beside that day's seconds. The one load-time drop takes
the day's hours, its plays (in the total and in each row) and its seconds together, so the totals line, the per-play average,
the hour chart and the rows all come from the same world. The two-tab save carries both maps the way it carries the days.

Test: `tests/round9936-the-hour-and-the-play-carry-their-day.browser.cjs` seeds the same store with and without the future
day and asserts the totals line, the per-play average, the hour summary, the peak hour and the rows all read the same in
both. A store written before these rounds has no record of which day an hour or a play came from, and the drop does not
guess one: the same stated price as round 9935, the per-video seconds are held to the card's total and the hours and plays
of such a store are left as they are rather than split by a guess.

## Round 9937 - the day watching began is a day that happened

Rounds 9934-9936 cleaned a day that has not happened out of the day map, the total, the per-video rows, the hours and the
plays, but `stats.firstDay` kept the same forward-clock date, and the daily average reads its span from it. Measured on the
base: "Daily average: 30 min · 2 days since Dec 20, 2026" on the 16th - the card named a day that has not happened as the
day watching began, on the line whose two numbers multiply back to the total above it.

The repair sits with the other one, in the load-time drop: a first day later than today falls back to the oldest day still
held, and if no day is held it is dropped and pruneDays stamps one again, so the span always starts on a day that happened.

Test: `tests/round9937-the-day-watching-began-is-a-day-that-happened.browser.cjs` seeds the same store with firstDay on
yesterday and with firstDay four days ahead, and asserts the daily average and the watching-since line read the same in
both. Red on the base at "the daily average does not name a day that has not happened: Daily average: 30 min · 2 days since
Dec 20, 2026"; with the repair mutated to a no-op it goes red again, and the mutation was reverted byte-identically.

Two notes for the record:
- The round 7652 comment above the stats store still says a future day's time counts in "This month" and in the saved
  file's By month row, and that the month report's total can exceed its own day rows. That stopped being true in 9934. The
  comment is the next thing to correct in this seam - it is a sentence in the code that now makes a false claim.
- This lane's clone was shallow until 23:33 tonight, its boundary at commit cbabf6c (18:20 IST on Dec 16), so every commit
  count it reported before then was commits since 18:20, not since midnight. `git fetch --unshallow --filter=blob:none
  origin` fixed it in 15 s. A lane that reports counts has to know where its history starts.
- The round 7652 note above the store was corrected in this round's commit, not a later one: it said a future day's time
  counts in "This month" and in the saved file's By month row, and that the month report's total can exceed its own day
  rows. That was true when it was written and stopped being true in 9934, so the sentence now describes what the code does
  and moves with it.

## Round 9938 - the insights line reads the same store as the card

9934-9937 cleaned a day that has not happened out of the panel's own copy of the store, but one line on the same card
parses `vp-stats.v1` itself: the insights line. So the card answered twice. Measured on the base with a day four days ahead
holding 2 hr and two plays: "Average per active day: 40 min · Most replayed: B (5 plays)" on a card whose five active days
average 25 min and whose Most watched row showed B at 3 plays. Every other line had been cleaned; this one had not, because
the rule lived inside the load path instead of in something a second reader could call.

The rule is a function now, `window.__vpStatsClean9938(store)`, which returns a cleaned copy: the day that has not happened
and its seconds, its per-video rows, its hours and its plays, the first-day fallback, and the row-to-total clamp all moved
into it unchanged. The panel calls it on the store it loads, and the insights line calls it on the copy it parses, so one
store has one answer. The four earlier tests in this seam (9934-9937) still pass against the moved code.

Test: `tests/round9938-the-insights-line-reads-the-same-store.browser.cjs` seeds the same store with and without the future
day and asserts the insights line, the totals line and the rows all read the same in both. Red on the base at "the insights
line reads the same store as the card: Average per active day: 40 min · Most replayed: B (5 plays)". Two mutations, both
reverted byte-identically: the insights call turned off (40 min, 5 plays again), and the plays subtraction in the cleaner
turned off (average right, "Most replayed: B (5 plays)").

The lesson worth keeping: a rule that lives in the one place that happens to read the store is not a rule for the store. Any
other reader - and this app has at least one per card - re-implements it by accident, and the two answers look plausible
side by side.

## Round 9939 - the week card names a most-watched video from the store it counted

The shared week card parses `vp-stats.v1` itself, and 9938 made the rule for a day that has not happened a function so any
reader could call it - but this card did not. Its seven bars are drawn from the days it trims to the window, while its
"Most watched" row was chosen from the raw per-video seconds. Measured on the base with a day four days ahead holding 2 hr
of video Beta: the picture drew "1 hr 25 min watched in the last 7 days" and then named Beta, whose 2 hr sat on a day the
picture does not draw, where the panel and the card's own bars hold Alpha with 1 hr. A picture that leaves the device
naming a video from time it does not count.

The card reads the cleaned store now, with the same one-line call the insights line uses, so the bars, the streak and the
most-watched row all come from the days the card draws.

Test: `tests/round9939-the-week-card-names-a-video-it-counted.browser.cjs` stubs the canvas text calls, presses the week
card button, and reads every string the card draws: the control names Alpha, and the store with the future day must draw
the identical list. Red on the base at "the card names the same video with and without a day it does not draw", whose diff
is the single word Beta against Alpha. With the cleaned-store call mutated to a no-op it goes red again, and the mutation
was reverted byte-identically.

Worth noting for the seam: this is the second reader in two rounds, and both were found by asking who else parses the
store rather than by looking at the panel. The remaining known raw reader is `stats8995` in the bundle, which feeds the
library's played filter and its most-played sort - the same shape, one surface further out.

## Round 9940 - the sort line counts the same plays the sort did

The last raw reader of the store in this seam. With a plays sort on, the line under a list names the videos that could not
be placed ("1 video has never been played - it sits at the end."). The sort itself orders by the cleaned per-video plays,
but this line parsed `vp-stats.v1` itself, so a video whose plays all sat on a day that has not happened was counted as
played: it sat at the end of the list while the line said nothing about it. Measured on the base - control store: "1 video
has never been played - it sits at the end."; the same store with that day's two plays on the video: nothing at all.

The line reads the cleaned store now, the same call the insights line and the week card use.

Test: `tests/round9940-the-sort-line-counts-the-same-plays-the-sort-did.browser.cjs` seeds two saved videos with a plays
sort on, one played and one whose only plays are on a day that has not happened, and asserts the line under the list reads
the same in both stores. Red on the base at "the sort line counts the same plays the sort did: HIDDEN: vs 1 video has never
been played - it sits at the end."; with the cleaned-store call mutated to a no-op it goes red again, and the mutation was
reverted byte-identically.

The seam's shape, now that it is finished: the panel is the visible reader of the store, and the quiet ones were the
insights line (9938), the shared week card (9939) and this sort line (9940). Every one of them was found by asking who else
parses `vp-stats.v1`, not by looking at the card. A grep for that key across `index.html` and the bundles now returns only
the panel itself, the one function, and the store's own name in the data-management lists - no reader left that computes a
figure from the raw file.

## New seam: the stores, one at a time - round 10050, vp-rate.v1

The stats seam found three quiet readers of one store in three rounds, so this seam asks the same question of every store:
who reads it, and does each reader go through a cleaning function or parse the raw file? First inventory, by reader count
(`localStorage.getItem("<key>")` occurrences across `index.html` and the bundles):

| store | readers | writers | cleaning function |
| --- | --- | --- | --- |
| `vp-rate.v1` | 9 | 3 | none |
| `vp-tags.v1` | 5 | 0 | none for the store itself |
| `vp-library.v1` | 5 | 1 | none - the library is validated on import only |
| `vp-dl-hist` | 4 | 0 | none |
| `vp-chanmap.v1` | 1 | 0 | none |

A store with no cleaning function means every reader decides for itself what a value is, which is the shape that produced
three rounds in the stats seam. `vp-rate.v1` is the first: nine readers, three writers, no cleaner.

What was false: every surface that draws a rating takes a whole number from 1 to 5 - the stars, the average, the spread, the
clear-ratings count - but the library search operator `is:rated` took any positive number. A store holding 9 for a video read
as unrated everywhere a star is drawn and as rated in the search, which listed a video whose rating the app does not show.
Measured on the base: `is:rated` with 9 reads "Showing 1 of 1 · Favourites 1" and the row carries no star; with 3 the row
shows the star.

The fix is one predicate: the operator rounds the way the stars round and requires 1 to 5, so one store answers one way.

Test: `tests/round10050-the-rated-filter-counts-the-rating-the-stars-show.browser.cjs` seeds one saved video, rates it 3 and
then 9, searches `is:rated` and asserts the search's own message. Red on the base at "a 9 is not a rating the app shows, so
is:rated matches nothing: Showing 1 of 1"; green with the fix; with the old predicate put back the test is red again, and it
was reverted byte-identically.

Still to come in this seam, from the inventory: `vp-tags.v1` (5 readers), `vp-library.v1` (5 readers, validated only on
import), `vp-dl-hist` (4 readers), and the stores whose keys reach localStorage through a helper rather than a literal -
those need a different search and are not counted yet.

## Round 10051 - the tag breakdown lists the tags the app keeps (vp-tags.v1)

Second store in this seam, and the first with a cleaner of its own: `__vpCleanTags472` keeps an eleven-character video id, up
to eight tags, each a string cut to twenty characters, and the tag editor, the backup restore and the search all go through
it. The tag breakdown card on the stats panel did not - it parsed the store itself. Measured on the base with nine tags on one
watched video, the card listed all nine, including "nine", which the editor does not keep.

The card reads the store through the store's own cleaner now, so the card and the editor answer the same.

Test: `tests/round10051-the-tag-breakdown-lists-the-tags-the-app-keeps.browser.cjs` seeds one watched video with nine tags,
opens the breakdown and reads its rows: the ninth tag is not listed and the eight the editor keeps are. Red on the base at
"the ninth tag is not one the app keeps, so the card does not list it"; green with the fix; with the cleaner bypassed the
test is red again, and it was reverted byte-identically.

Inventory rule for this seam: reader counts are lower bounds, counted by literal key and by named constant, and a constant
whose name means different stores in different scopes (HK is vp-dl-hist in one block, vp-lphist.v1 and vp-hot288.v1 in
others) makes any count by name wrong in both directions. Resolve each constant to the key it holds in that scope before
quoting a number.

## Round 10052 - the library counts only the rows it can open (vp-library.v1)

Third store in this seam, and the biggest: one object with five lists (queue, favs, later, hist, pls), thirteen readers by
literal key and named constant (a lower bound), and no cleaner at all. Each reader decided for itself what a row is.

Measured on the base with a four-row history carrying two unusable ids: the insights line read "Finish rate: 75% · 4
started" where the app can open two of those four, and the same store without those rows shows no finish rate at all.

The store has a cleaner now, `window.__vpCleanLib10052`: each of the five lists comes back as an array of rows carrying a
usable eleven-character id, a list that is not a list comes back empty, and any top-level key the cleaner does not know is
kept unchanged. Two decisions worth recording:

- A row it cannot read is a row nothing can act on - an id is what makes a row openable - so it is dropped and nothing is
  said. That is the opposite of a wrong-shaped store with nothing salvageable, where the fix owes a true sentence (9905).
  The test for which case you are in: does dropping it change anything the person could have done with that row?
- It reads and does not write. The next real save persists the clean shape; a cleaner that wrote on read would let a stale
  tab resurrect a store another tab had just cleared.

Every bypassing reader moved onto it in the same commit: the four `readLib` copies in `index.html` - including the one that
threw the whole store away unless `queue` was already an array, so a damaged queue read as an empty library there and as a
full one everywhere else - the finish rate, the de-duplicating list builder, the retitle pass, the queue badge, and the
bundle's `savedLib` and `keptLib`.

Test: `tests/round10052-the-library-counts-only-rows-it-can-open.browser.cjs` seeds a clean history and the same history with
two unusable rows and asserts the insights line reads the same in both. Red on the base at "the insights line counts only the
rows the app can open: Finish rate: 75% · 4 started"; green with the cleaner and the readers; two mutations, each reverted
byte-identically - the finish-rate reader bypassing the cleaner, and the cleaner no longer checking the id.

Store kinds so far, for the next lane: vp-rate.v1 has no cleaner (one-round predicate fix, 10050); vp-tags.v1 has a cleaner
with one bypassing card (one-round, 10051); vp-library.v1 had none and thirteen readers (cleaner plus every reader, 10052).

## Seam close - the stores, one at a time (10050-10052, closed by the inventory)

The seam asked one question of every store the app keeps: who reads it, and does each reader go through a cleaning function
or parse the raw file? Three stores needed work and four are clean. The parameter sweep at the end found no store hiding from
the counts.

| store | readers (lower bound) | kind | round |
| --- | --- | --- | --- |
| `vp-rate.v1` | 9 | no cleaner; one predicate took any positive number as a rating | 10050 |
| `vp-tags.v1` | 5 | cleaner present; the tag breakdown card bypassed it | 10051 |
| `vp-library.v1` | 13 | no cleaner; five lists, thirteen readers, one of them discarded the whole store unless `queue` was an array | 10052 |
| `vp-dl-hist` | 10 | clean: `__dlHistClean` on every value reader; the writers read through it | inventory |
| `vp-chans.v1` | 4 | clean: load validates name and url, caps at thirty | inventory |
| `vp-playlists.v1` | 3 | clean: load validates name and items, counts an unreadable row in `badPl9419` | inventory |
| `vp-chanmap.v1` | 2 | clean: load validates each value, the storage-event path re-cleans | inventory |

What each kind of work cost: a store with a cleaner and one bypass is one round and a one-line call at the bypass. A store
with no cleaner and one surface is one round and one predicate. A store with no cleaner and thirteen readers is a round that
is a cleaner plus every reader moved onto it in the same commit - a cleaner nothing calls is a function, not a fix.

The method, and where it is weak:

- Reader counts are lower bounds, counted by literal key and by named constant. Keys that reach localStorage through a
  function parameter are invisible to both counts; the sweep of those helpers found only `vp-rate.v1` and `vp-stats.v1`,
  both already fixed, plus the backup machinery that reads raw on purpose.
- A constant name is not a store. `HK` is `vp-dl-hist` in one scope and `vp-lphist.v1` and `vp-hot288.v1` in others, both
  object-shaped where `vp-dl-hist` is array-shaped. A count by name reported two bypasses in a store that has none; acting on
  it would have "fixed" two correct readers. Resolve every constant to the key it holds in that scope before quoting a number.
- A cleaner reads and does not write. Normalise on read; let the next real save persist the clean shape. A cleaner that
  writes on read lets a stale tab resurrect a store another tab just cleared.
- Dropping an unreadable row needs no sentence when the row could not have been acted on (a row without an id cannot be
  opened). It owes a sentence when the store itself is the wrong shape and nothing could be salvaged - the test is whether
  dropping it changes anything the person could have done.

For the next lane: pick a store from the table, check its kind first, and the round writes itself - one round for a bypass,
one for a predicate, a cleaner plus every reader for a store with none.

## New seam: empty states - round 10054, an empty playlist is not a missing one

The seam: every place the app says nothing is here, and whether the sentence is true about the reason. Four reasons, and they
are different - the store is empty, a search or filter hides everything, the load failed or the store is damaged, a cap or
trim took the rows. The library lists already tell all four apart by design (favEmptyMsg5608, laterEmptyMsg,
histEmptyMsg5607 each test the search box, the length range, the rated and unwatched filters and name the one that emptied
the list). That is the model for the rest.

Shape, by wording rather than by a code census: about 160 candidate sentences, 51 that name a filter or a range and 108 that
say the store is empty. Which of the 108 can be reached while a filter is active is the round-picking work.

What was false: both "all playlists" chips - Save all playlists as a text file, and Copy all playlists - skip playlists that
hold no videos, and when that leaves nothing to write they said "No saved playlists yet." A person with saved playlists, all
of them empty, was told their playlists were not saved. The app already had the true sentence for that state, "No playlist has
any videos yet.", with its own Hindi and Gujarati.

The fix is the reason, not a new phrase: no playlists at all keeps "No saved playlists yet."; playlists that hold no videos
says "No playlist has any videos yet."

Test: `tests/round10054-an-empty-playlist-is-not-a-missing-one.browser.cjs` seeds one saved playlist with no videos, presses
Save all playlists, and reads the card's own line: it must name the empty state, not the missing one. Red on the base at "the
card names the reason that is true: No saved playlists yet."; green with the fix; the old sentence put back goes red again,
reverted byte-identically.

Open question for this seam, to be read rather than assumed: the corrupt-store notice covers six keys - vp-chans.v1,
vp-activity.v1, vp-vmem.v1, vp-marks.v1, vp-library.v1, vp-lp-pos.v1 - and whether every damage path in those six raises it is
a per-store read I have not done. A damaged store that says "nothing saved yet" is the worst version of this defect: it tells
the person their data never existed.

## Round 10055 - the saved moments library counts what it hides

The card says "Every video with saved moments on this device. Tap one to jump to its first moment." and lists forty of them.
With moments on forty-five videos it drew forty rows and said nothing about the other five, so a sentence that promises
everything was false by five and the only way to find out was to count the rows. That is the cap reason, which the seam's
shape put next to empty, filter and damaged: the list is not empty, the sentence is wrong about what it holds.

The cut names itself now, in the app's own terms: "Showing {n} of {m} videos with saved moments.", with its Hindi and
Gujarati, added where the other sentences for this card live. A list that fits says nothing about a cap.

Test: `tests/round10055-the-saved-moments-library-counts-what-it-hides.browser.cjs` seeds moments on five videos and then on
forty-five and reads the card's own text: the small list carries no cut line, the large one says "Showing 40 of 45". Red on
the base at "a list cut at forty says so"; green with the line; with the line's condition mutated to false it goes red again,
and the mutation was reverted byte-identically.

## Round 10056 - a damaged store is announced wherever it lives (the seam's open question, answered)

The empty-states seam carried one open question: the corrupt-store notice names six keys, and whether every damage path in
the stores that hold a person's data raises it was a per-store read nobody had done. Measured now, eleven stores, each
seeded with bytes that cannot be parsed and each booted: vp-marks.v1, vp-library.v1, vp-notes.v1, vp-tags.v1, vp-rate.v1,
vp-playlists.v1, vp-dl-hist, vp-chans.v1, vp-activity.v1, vp-vmem.v1, vp-lp-pos.v1. Every one says which store it could not
read and whether a copy was kept. The damage reason is covered app-wide at load, and it is covered by the batched note
(9388/9399/9400) rather than by the per-store call, which is why an attempt to silence the per-store function changed
nothing.

So the seam's four reasons stand as: empty (the default sentence), filter (handled on the library lists by their choosers,
and found wrong in 10054's two playlist chips), damaged (announced for every store measured here), and cap (found wrong in
10055's moments library and fixed there).

Test: `tests/round10056-a-damaged-store-is-announced-wherever-it-lives.browser.cjs` seeds each store with unparseable bytes,
boots, and asserts the sentence names a store and says whether a copy was kept. It passes on the base because the promise
holds - this is a pin, not a fix - and with the batched note silenced it goes red listing all eleven stores, which is the
proof that the guard can fail. The mutation was reverted byte-identically.

What this round did not find, said plainly: no store in this app reads as empty when it is damaged at load. If a damage path
exists that only runs on a save (another tab truncating the store mid-session), that is the case this test does not cover and
the note says so rather than implying the whole reason is closed.

## Round 10057 - a library that promises every video names the cut at forty

Four more cards say "Every video with ... on this device" and draw at most forty rows: Saved lyrics (vp-lyrics.v1), Voice
notes library (vp-vnotes.v1), Notes library (vp-notes.v1) and Photo notes library (vp-vphotos.v1). Measured on the base
with forty-five entries in each store, every one drew forty rows and said nothing about the other five, so the sentence
that promises every video was false by five on four cards at once, and the only way to find out was to count rows.
Round 10055 fixed exactly this on the moments card alone; the promise was never a moments problem, it is a sentence five
library cards share.

The rule is one function now, `vpCapLine10057(shown, total, key)`, defined with its five sentences above the first card
that asks for it, and all five library cards call it - the moments card included, so the sentence round 10055 wrote lives
with the rule instead of inside one card. A list that fits still says nothing about a cap.

Test: `tests/round10057-a-library-that-cuts-at-forty-says-so.browser.cjs` seeds five entries in each of the four stores
and asserts that no card mentions a cut, then forty-five and asserts each card says "Showing 40 of 45". Red on the base
at "the saved words list cut at forty says so", and the probe on the base printed all four at forty rows with no line;
green with the fix; the helper's condition mutated to false (`total > shown` -> `false`) goes red again, and the bundle
was restored byte-identically (sha256 fe00abf5165a7233b3ece69f8080ac4b7e342ca9c35ae81325d1393301ed2120). Round 10055's
own test still passes, so the refactor kept its words, and the translation-rows test reads 11804 rows with no mixed
script.

Where the seam stands: empty (the default sentence), filter (the library choosers, and 10054's two playlist chips),
damaged (10056, eleven stores measured at load) and cap (10055's moments card, and the other four library cards here).
Cap surfaces outside these five stores were not measured and are not claimed.

## Round 10058 - the cap surfaces outside the five stores, measured

Round 10057 said plainly that cap surfaces outside the five library stores were unmeasured. This round measured the
library's own lists, which is where a person's rows pile up fastest. Store seeded past every draw limit - queue 60,
Watch later 45, Favourites 45, History 60, download history 12 - then booted and counted drawn rows against stored rows,
and read every sentence the panel says about a count.

| surface | stored | drawn | says it? |
| --- | --- | --- | --- |
| Queue | 60 | 50 | yes - the library's own line reads "10 left out - the queue holds 50 videos." |
| Watch later | 45 | 30 + fold row | yes - "Show all (15 more)" |
| Favourites | 45 | 30 + fold row | yes - "Show all (15 more)" |
| History | 60 | 20 (+ a day header) | yes, but only at the moment of dropping: "History is full at {n} videos - forgot {name}." on the push-out, plus a "History size: {n}" control; the list itself carries no count line |
| Download history | 12 | 12 | no cut at draw - the list draws what the store holds; the ten-row cap lives at the write, not here |

So: five surfaces measured, none cut without saying so, and four of the five name the cut where the cut is (History names
it at the moment it happens rather than in the list, which is a weaker place but not a silent one). No surface rendered
nothing, so none of these five rows is a hand-built store that failed to draw.

What this does not claim: the stats lists (the top-videos card and its neighbours), the tag breakdown card, the playlist
rows, the channels list, the recall cards (200, refused at the add), the circuit and loop libraries (both carry a count
line), the Archived shelf, Continue watching and the recently-removed list (30 days, says so) were read but not measured
this round. A cap that lives in a store trim rather than in a list draw is a different question from a list that cuts,
and only History above sits on that boundary.

## Round 10059 - the history list says what it keeps

History is trimmed to the last N rows (HIST_MAX 20, or whatever the size control sets) and a row leaving says so at the
moment it goes: "History is full at {n} videos - forgot {name}." A person who comes back later saw twenty rows out of
sixty and nothing said the other forty had ever been there. The list says what it is now: once it holds as many rows as it
keeps, one line under the rows reads "History holds the last {n} videos - older ones are dropped.", with Hindi and
Gujarati in the app's own words.

Two decisions this round had to make and states rather than assumes. It names the cap and not a count left out, because
history is trimmed rather than refused - the older rows are gone, so a count would be a number nobody can act on, while
the cap is the rule the size control sets and the fact a returning person needs. And it sits once at the end of the list
rather than under a day header: a header belongs to one day, the cap belongs to the whole list, and per-day it would say
the same thing five times.

Two failed shapes worth writing down. The line was first hung on a `renderLib` wrapper; a later wrapper refilled the list
over it, so the line never survived a repaint - it is drawn inside `fillList` now, where every refill passes. Then it wore
the `.lib-empty` class for the list styling, and round 8436's empty-line refresh - which picks the first `.lib-empty` child
without a button and rewrites its words - turned the note back into the list's empty line ("Videos you play will show up
here."). An element wearing another feature's class is an element that feature may rewrite; the note has its own class now.

Test: `tests/round10059-the-history-list-says-what-it-keeps.browser.cjs` seeds fifteen history rows and asserts the list
draws them and says nothing about a cap, then sixty and asserts the store is cut to twenty at load and the list says
"History holds the last 20 videos - older ones are dropped." Red on the base at the sixty-row case; green with the line;
the guard mutated to return always (`if (!(lib.hist.length >= cap)) return;` -> `if (true) return;`) goes red again, and
the bundle was restored byte-identically (sha256 b69859fb31454361a9e7dc03cf56e90734a1c5e509998e4212dfb640a24ce973).
Translation rows read 11805 with no mixed script.

This commit also carries round 10058's note, the measurement of the library panel's own cap surfaces.

## Round 10060 - a breakdown that lists ten names says so

The stats lists and the tag breakdown, measured rather than read (named as unmeasured in rounds 10058 and 10059). Store
seeded through its own shape - fifteen videos, each with its own channel in vp-chanmap.v1 and its own tag in vp-tags.v1,
watch time on every one - then the card read with both breakdowns open.

What was already true: the watch insights list says "Top 5 of 15 videos. The spreadsheet has all of them." It names its cut
and says where the rest are. That surface needed nothing.

What was false: the channel breakdown drew ten rows and the tag breakdown drew ten rows, each followed only by the shares
note. Fifteen channels and fifteen tags read as the whole story with five of each missing, and the only way to know was to
count the rows and compare with the numbers the shares imply. Same defect as 10055 and 10057, on the card this time.

Fixed in both, in the words the stats list already uses: "Top 10 of {n} channels." and "Top 10 of {n} tags.", Hindi and
Gujarati built from the row that already says "{n} में से टॉप 5 वीडियो" / "{n} માંથી ટોપ 5 વીડિયો". The line sits after
the rows and before the shares note, so the note about the column stays last. A breakdown of four names says nothing.

Test: `tests/round10060-a-breakdown-that-lists-ten-says-so.browser.cjs` seeds four videos with four channels and four tags
and asserts both lists draw every name and neither mentions a cut, then fifteen and asserts ten rows each and "Top 10 of 15
channels." / "Top 10 of 15 tags.". Red on the base at the channel case; green with the lines; both guards mutated to false
(`all.length > 10`, `rows.length > 10` -> `false`) go red again, and the bundle was restored byte-identically (sha256
3e6e513502c7573b291d984372882864b79769aa701a20a51d2d3381a738b3fb). Translation rows read 11808 with no mixed script.

Not fixed, named: the saved text file's Channel breakdown and Tag breakdown sections (round 3453) write the same ten rows
and carry no cut line either. That is a different surface from the card and this round did not touch it.

## Round 10061 - the saved stats file says which rows it left out

Round 10060 fixed the card and named this as not fixed: the saved watch-stats text file writes the same Channel breakdown
and Tag breakdown sections, ten rows each, and carried no cut line. A person who saved the file and read it later saw ten
channels out of fifteen with nothing saying five were missing - the same defect, one surface over.

Both sections name the cut now, before the note about the column: "Top 10 of {n} channels." and "Top 10 of {n} tags.",
the sentences round 10060 added, so nothing new was written.

The rest of that file, counted rather than assumed: six sections. Two cut silently (the two breakdowns, fixed here). One
already names its cut - Most watched writes its heading as "Most watched (top 10):" when it is cut, from round 3421. Three
cannot cut: Last 7 days is seven days by definition, By month lists every month that has watching, and the lines above them
are the card's own summary lines copied into the file. Seen and not touched: the card's "Top channels:" insight line names
three channels and no "of N" - it says "Top channels", which reads as a sample rather than a claim of completeness, and it
is the card's line rather than the file's section.

Test: `tests/round10061-the-saved-stats-file-says-which-rows-it-left-out.browser.cjs` measures the file itself rather than
the helper: it captures the Blob the "Save as text file" chip creates and reads its text. Four channels and four tags: the
file says nothing about a cut. Fifteen and fifteen: both sections say "Top 10 of 15 ..." and the Most watched heading still
names its own cut. Red on the base at "the file names the channels it left out"; green with the lines; the guard mutated to
false goes red again, and the bundle was restored byte-identically (sha256
e25cecd30a0c1960af7fa9fcab9c191cb28b899eb35bf8bb20eeceb5d2228bd3).

## Round 10063 - an empty notes store is not a search that missed

Find in all notes said "No notes match." whenever nothing matched, including on a device with no notes at all - a filter
sentence standing in for the empty one, telling a person their search missed notes they never wrote. The seam's four
reasons are meant to stay apart and here two of them were the same sentence.

It says the app's own empty sentence now, the words the notes library already uses in all three languages: "No notes yet.
Write one while a video plays." A store that has notes keeps "No notes match." for a search that misses, and a match still
counts itself ("Showing 1 of 1").

Checked and already right, so not touched: the moments finder says "No saved moments yet." before "No moments match.", and
the library search line asks libAnySaved5633 before it blames the word. The notes finder was the one surface in this lane
that did not ask.

Test: `tests/round10063-an-empty-notes-store-is-not-a-search-that-missed.browser.cjs` seeds no notes and asks the finder
for "chord": it must not say the search missed and must say the store is empty. Then three notes without the word - the
filter sentence is still right there - and a note that has it, which still counts "Showing 1 of 1". The finder is driven
through its own input handler because it sits inside the notes card. Red on the base at the empty case with the message
"No notes match."; green with the branch; the branch mutated back to always say the filter sentence goes red again, and
the bundle was restored byte-identically (sha256 69bfc9ec53a7a952a8c4b2d00c9a766f1b64415f45f2b64a9c52d60eb5d7707a).

## Round 10064 - a store broken while the page is open says so (the seam's last open question)

Round 10056 closed the damaged reason at load and said plainly what it did not cover: a damage path that only runs on a
save, like another tab truncating a store mid-session. Measured now, with a second page in the same browser context
writing unparseable bytes while the first page sat open - the app's own cross-tab path, not a hand-built store.

What was false: the notes library card read "No notes yet. Write one while a video plays." about notes that exist, and the
voice notes and photo notes cards did the same. Nothing anywhere said a store had been damaged: no toast, no line. That is
the empty reason standing where the damaged one belongs, which is the worst direction to be wrong in.

The three cards read their stores through their own readers, and each reader caught the parse error and returned an empty
map. Each now keeps the bytes first (`vp-corrupt-<key>`, the same 100 KB limit the load scan uses), says it once through
the app's own damage sentence, and hands the card that sentence to show in place of the empty line: "Could not read your
saved Notes. Starting fresh. A copy was kept." The three stores also join STORE_WORDS9931 so a Hindi or Gujarati notice
names the surface rather than spelling out a key; "Notes" and "Photo notes" already existed as words and "Voice notes" is
the one new row, written in the app's own words.

Test: `tests/round10064-a-store-broken-while-the-page-is-open-says-so.browser.cjs` seeds three notes, a voice note and a
photo note, boots, checks each card draws its rows, then a second page writes garbage into all three stores and the first
page is read again: each card must name the damage and must not say "No notes yet", and the broken bytes must be at
`vp-corrupt-vp-notes.v1`. Red on the base at the notes case with "No notes yet. Write one while a video plays."; green with
the readers; all three reader guards mutated back to swallowing the error go red again, and the bundle was restored
byte-identically (sha256 881295d42020d397d40237e73e3be12e7a254b990496f7b147a4a8afd70d71b0).

Where the seam stands now: empty (the default sentence, and the finder fixed in 10063), filter (library choosers, 10054's
playlist chips, 10063's notes finder), damaged (announced at load for eleven stores in 10056 and now mid-session for these
three), cap (10055, 10057, 10060, 10061). The moments card was not changed: its store's save path already keeps the bytes
and says it once (round 9402), so a broken moments store is announced when it is written to, and the card shows the rows
this tab still holds rather than an empty line.

## The empty-states seam, closed - covered, measured and right, unmeasured

The seam asked one thing of every place the app says nothing is here: tell the four reasons apart - the store is empty, a
search or filter is hiding everything, the load failed or the store is damaged, or a cap took the rows. Ten rounds later,
here is the whole account rather than the last round's slice.

Covered, with a fix and a test that goes red without it: 10054 (two playlist chips said "No saved playlists yet." about
playlists that were saved and empty), 10055 (the moments library promised every video and cut at forty), 10057 (the four
other library cards did the same - saved words, voice notes, notes, photo notes - and the rule became one function all
five cards ask), 10059 (history said nothing about the rows it keeps, so a returning person saw twenty of sixty), 10060
(the channel and tag breakdowns listed ten of fifteen and said nothing), 10061 (the saved stats file wrote the same ten
rows and said nothing either), 10063 (the notes finder said "No notes match." on a device with no notes at all), 10064 (a
store another tab broke mid-session read as "nothing saved yet" in three cards).

Measured and already right, so left alone: the library's queue line ("10 left out - the queue holds 50 videos."), the
Watch later and Favourites folds ("Show all (N more)"), download history (its ten-row limit is a write-time trim, not a
list cut), the stats list ("Top 5 of N videos. The spreadsheet has all of them."), Most watched in the saved file ("(top
10)"), the moments finder and the library search line (both ask whether anything is saved before blaming the word), the
loop library ("Showing {shown} of {total} loops", "Show 40 more"), the circuit library's count line, and the recall cards
(refused at 200 rather than silently cut).

Unmeasured, said rather than implied: the stats lists other than the top-videos list, the tag editor's own list, the
playlist rows and the channels list (other lanes own those surfaces), Continue watching, the Archived shelf, the
recently-removed list, and one thing measured this hour and left alone deliberately: the moments library card shows the
rows this tab still holds when its store is broken mid-session and says nothing, because that store's save path already
keeps the bytes and says it once (round 9402) - a person who never saves again is not told, and that is written here
rather than fixed.

## New seam: the save path - what a failed write says, keeps and claims

The same stores, the other direction. Every place this lane writes - notes, photo notes, voice notes, lyrics, moments,
tags, loops, the library - can fail on a full or blocked device, and three things matter at each one: does the person
hear it, is their text kept rather than lost, and does the app avoid claiming the save happened? The app already carries
sentences for some of them ("Could not save the note - this device is out of storage.", "Could not save the photo note -
this device is out of storage.", "Could not save the voice note - this device is out of storage."), which is the model the
others are held to.

Shape first, before any fix: the bundle has 139 `localStorage.setItem(` call sites, and the count that matters is how many
of the lane's writers answer all three questions. Round 10066 counts them per store - write site, what it says on failure,
whether the typed text survives, whether a confirmation is still shown - and the rounds after it take one group each.

## Round 10066 - the save path, counted: notes, lyrics and moments measured against the three questions

The save-path seam asks three things of every writer: does the person hear it, is their text kept, and does the app avoid
claiming the save happened. Three writers measured this round, on a device where every `vp-` write throws
QuotaExceededError.

Method first, because it decides what the numbers mean. The note and lyrics boxes are disabled until a video is loaded, and
a local file does not give them one - only a queue row with a real video id does (`#noteBox.disabled` true after
openSource, false after clicking a seeded queue row). A probe that dispatches `input` into the disabled box measures the
probe, not the app: it shows "Saving..." forever, because the flush returns early with no note to save. Every number below
comes from the enabled controls.

| writer | hears it? | keeps the text? | claims success? |
| --- | --- | --- | --- |
| notes (`#noteBox` -> vp-notes.v1) | yes - "Not saved - export a backup before closing." in its own status line | yes, the text stays in the box | no |
| lyrics (`#lyricsBox` -> vp-lyrics.v1) | yes - the same sentence in `#lyricsStatus` | yes | no |
| moments (`#markAddBtn` -> vp-marks.v1) | yes, but only through the app-wide sentence "Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup." | nothing is added, so nothing is lost | no |

So: three writers measured, none fails any of the three questions, and the two that own a status line say it in that line
rather than only in a toast. The app-wide sentence is the floor every writer already sits on; the question for the rest is
whether they say it where the person is looking.

Not measured this round, named rather than implied: photo notes and voice notes (both need media the harness cannot
produce without a file input path I have not driven), tags, practice loops per video, playlist rows, and the library store
itself. Each is a writer in this lane and each gets the same three questions in the rounds that follow.

## Round 10067 - a refused tag keeps the typed tag and says why

The save-path seam's three questions, asked of the tag writer with `vp-tags.v1` refusing every write. Heard it: only
through the app-wide sentence, never at the card's own line. Kept the text: no - the box was cleared, so the typed tag was
gone. Claimed success: not in words, but the card said "No tags yet." straight after a refused add, which reads as the empty
reason rather than the refusal.

Both questions failed together, and the fix is the pair: a refused add leaves the typed tag in the box and says why in the
card's own line, in the app's one refusal sentence ("Could not save: browser storage is full or blocked. Your latest
changes may be lost - export a backup."). A tag the device took still clears the box and still says "Tagged: {tag} -
{title}". The card's other two write paths already read their own write - rename (round 9333) and delete (round 9331) both
keep the old state and claim nothing when the store refused - so the add path was the one place in that card that did not
ask the store what happened.

Test: `tests/round10067-a-refused-tag-keeps-the-typed-tag-and-says-why.browser.cjs` loads a queue row so the tag card has
a video, adds a tag with the store working (it lands, the box clears, "Tagged: guitar" is said), then adds one with
`vp-tags.v1` refusing: the tag stays in the box, the card says the refusal, and nothing claims the tag was added. Red on
the base at "the refused tag stays in the box" with an empty box and no message; green with the branch; the branch mutated
to keep the box but say nothing goes red at "the card says why at its own line", so the two halves of the guard fail
separately. Bundle restored byte-identically (sha256
5f0859190aeaf9b6a9b93e57bcaa29e86a3a75e457df0d44ab9fa030bf774566). No new sentences.

## Round 10068 - a refused photo note does not erase the one already saved

The photo note writer, asked the save-path seam's three questions with `vp-vphotos.v1` refusing every write. Heard it: yes
- "Could not save the photo note - this device is out of storage." Kept it: no, and worse than no. The refused capture was
deleted from memory, and a video that already had a photo note went back to "Add a photo note" while the store still held
the earlier photo: the card claimed a deletion that had not happened, and the earlier photo note looked gone until a reload.
Claimed success: no.

Fixed in the shape round 9815 gave the note box: the entry the store holds goes back into memory when the write is
refused, so the card keeps showing the photo that is really saved, and the refusal is still said in its own sentence. A
save that lands is unchanged - "Photo note saved.", and the row offers to replace it.

Test: `tests/round10068-a-refused-photo-does-not-erase-the-one-saved.browser.cjs` loads a queue row so the photo card has
a video, gives the card's own file input an id, and picks a one-pixel PNG twice: the first saves (the row offers to
replace, the store holds a jpeg), the second is refused (the sentence is said, the row still offers to replace, and it never
reads "Add a photo note"). Red on the base at the second half; green with the restore; the restore mutated back to deleting
goes red at the same assertion. Bundle restored byte-identically (sha256
35b07b7b4db2220ecff4e2e4027a9809e5dd4113b77ff00d189c01bcefda2d11). No new sentences.

The voice note writer has the same shape - line 49995 deletes the entry when the store refuses - and cannot be driven here:
recording needs a microphone, and the harness launches Chrome without the fake-media flags. That is a harness change
(`--use-fake-device-for-media-stream --use-fake-ui-for-media-stream`), not a lane decision, and the note says so rather than
guessing at the behaviour.

## Round 10069 - a refused playlist is not listed as saved

Two writers measured with their stores refusing every write. The library writer came out clean: a refused favourite is
neither stored nor shown as saved, and it says "Could not save. Device storage may be full." The playlist writer did not -
Save as playlist on the favourites card pushed the new playlist into the card, painted it, and returned on the refusal
without a word, so the person saw a playlist that exists only in this tab, listed beside the ones the device really holds.

The card takes the refused playlist back out of its list, repaints, and says the refusal in the app's own sentence. A save
that lands is unchanged: "Saved as playlist: ..." with its Undo.

Test: `tests/round10069-a-refused-playlist-is-not-listed.browser.cjs` runs the chip twice from a seeded favourites list: once
with a healthy store (the playlist is stored and announced) and once from an empty playlists store with `vp-playlists.v1`
refusing (nothing stored, the refusal said, no "Saved as playlist", and the card listing no playlist). Red on the base at
the last assertion; green with the rollback; the rollback mutated to keep the entry goes red at the same assertion. Bundle
restored byte-identically (sha256 671f7786a2cd1882f357fdb146f0aced3b2a696edbf831fd66f8758fc4070ac0).

Method note for the next round in this seam: the first version of this test passed on the base because its control step had
already stored a playlist named "Favourites", so the card's list held the name for a reason that had nothing to do with the
refused save. Each phase now starts from its own seeded store, and the assertion names the playlist the refused save would
have created.

## Round 10070 - the save path so far: eight writers, three fixed, five clean

A count round for the save-path seam, after the three fixes (10067 tags, 10068 photo notes, 10069 playlists). Every writer
below was measured with its own store refusing every write, not read off the code.

| writer | hears it? | keeps the text? | claims success? |
| --- | --- | --- | --- |
| notes | yes, its own status line | yes | no |
| lyrics | yes, its own status line | yes | no |
| moments | yes, the app-wide sentence | nothing added | no |
| tags | no at first (10067) - fixed: its own line now | no at first (10067) - fixed: the tag stays in the box | no |
| photo notes | yes, its own sentence | the new pick was lost and the saved photo looked gone (10068) - fixed: the saved photo stays | no |
| playlists | nothing at first (10069) - fixed: the refusal is said | the unsaved playlist stayed listed (10069) - fixed: taken back out | no |
| library store (a favourite) | yes - "Could not save. Device storage may be full." | yes, the store keeps what it held and the star does not flip | no |
| recall cards | yes - "Not saved. Your text is still here." | yes, both boxes keep the text | no |

So eight writers measured: three failed a question and are fixed, five were already right. The two questions that failed
most often are the two the seam was built on - hearing it at the writer's own place rather than only in the app-wide
sentence, and keeping the person's text when the device refuses.

Still unmeasured, and why: voice notes needs a microphone and the harness launches Chrome without the fake-media flags (the
desk has been told); practice loops need a real A-B range, which needs playback, which a blocked YouTube frame does not
give. Everything else in this lane's writes is in the table.

## Round 10071 - practice loops and the scratch pad, measured

Two more writers from the save-path seam, driven rather than read.

The scratch pad (`#scratchBox` -> `vp-scratch.v1`) is clean on all three questions. With the store refusing, the text stays
in the box, the store keeps what it held, and the app says "Could not save: browser storage is full or blocked. Your latest
changes may be lost - export a backup." With the store healthy the text is written. Nothing claims a save that did not
happen.

Practice loops are a different answer: there is nothing to measure, because setting a loop does not write a loop store at
all. With a real file loaded through the harness's fake-media path, Set A at 0:00.5 and Set B at 0:01.6, the panel says "A
0:00.5 / B 0:01.6 · 1.1s · Loop active" - and the only keys that change are `vp-ctl-use.v1` (a chip-use counter) and
`vp-lp-pos.v1` (empty). No key holding the loop is written, healthy device or refusing device, so the loop lives in memory
and is gone on reload with nothing said. Round 7459's comment says the practice loop is remembered per device file under
`vp-lploops.v1`; that store is written by the backup export and the restore import, and I did not find the trigger that
writes it from the player. Said plainly rather than guessed: either the memory has a trigger I did not drive, or the
comment describes something the player does not do. The next round in this seam should find which, and if it is the
second, that is a false claim to fix rather than a save path to measure.

## Round 10072 - the local loop's memory: settled from evidence, and the comment corrected

Round 10071 left a question open rather than guessing: setting A and B in the local player wrote no loop store, while a
comment from round 7459 said the loop is remembered per device file under `vp-lploops.v1`. Settled now, from evidence.

What the code says: `vp-lploops.v1` appears in exactly four places - the backup export, the backup import, the storage
card's name table, and that comment. No writer. The storage card's name table only names keys that exist, and this one never
does, so the card never shows it either. What the measurement says: with a real file loaded, Set A at 0:00.5 and Set B at
0:01.6 leaves the panel reading "A 0:00.5 / B 0:01.6 · 1.1s · Loop active", and the only keys that change are
`vp-ctl-use.v1` (a chip-use counter) and `vp-lp-pos.v1` (empty).

So nothing on screen promises the loop is remembered, and the only false claim is the comment. It is corrected here rather
than implemented: the comment now states what the code does - the loop lives in memory and is gone on reload - and says
why the export and import stay (a backup from a build that did write the store still restores).

Said plainly: this round changes a comment, not behaviour, so there is no test that can go red for it. The evidence is the
four-place grep and the two measured runs, both in this note.

## Round 10073 - the voice note writer, measured at last: clean on all three questions

The one writer the seam could not reach, because recording needs a microphone and the harness launched Chrome without one.
The harness now opts into a fake device (`VP_TEST_MEDIA=fake`), and the test asks for it in its header with the reason: with
the flags always on, a page that has a microphone behaves differently (round 9573 measured a test going from passing to
failing on the same tree).

What the writer does, with `vp-vnotes.v1` refusing every write, in both cases that matter:

- A memo already saved, and a replacement refused: the refusal is said ("Could not save the voice note - this device is out
  of storage."), nothing says "Voice note saved", and the card still offers to play the memo that is really in the store -
  because `vnSave()` puts the store's copy back, so the `delete vnotes[vid]` on the failure path does not leave the card
  claiming the memo is gone. That is the shape round 10068 had to add for photo notes; the voice note writer already had it.
- No memo saved, and a recording refused: the refusal is said, nothing claims a save, and the card offers to record again.

The one thing this writer cannot keep is the recording itself: a blob held in memory would be a memo the card shows and the
store does not hold. Losing a recording is the worst loss in this lane, but nothing false is shown about it, and the fix for
the loss is free space, not a claim.

Test: `tests/round10073-a-refused-voice-note-keeps-the-one-saved.browser.cjs` drives the real record button twice (start,
wait, stop-and-save) in both cases above. It passes on the base because the promise holds - this is a pin, not a fix. With
the refusal sentence removed from the failure path it goes red at "the refusal is said", which is the proof that the guard
can fail; the bundle was restored byte-identically (sha256
d3ad1aea0f7a89c8530f70523d8caf91854587b747f333d17b7d89bab1472ac1).

## The save-path seam, closed - ten writers, three fixed, seven clean

The seam asked three questions of every writer in this lane: does the person hear it when the device refuses, is their text
kept, and does the app avoid claiming a save that did not happen. Every writer below was measured with its own store
refusing every write, not read off the code.

Fixed in this seam: tags (10067 - nothing at the card's own line and the typed tag cleared), photo notes (10068 - the
refused capture was deleted and the photo already saved looked gone), playlists (10069 - the unsaved playlist stayed listed
with no word).

Clean, measured: notes and lyrics (their own status line, text kept), moments (the app-wide sentence, nothing added), the
library store (a refused favourite does not flip the star, "Could not save. Device storage may be full."), recall cards
("Not saved. Your text is still here.", both boxes kept), the scratch pad (text kept, the app-wide sentence), and voice
notes (10073 - the refusal is said and the memo already saved stays, because vnSave puts the store's copy back).

Two things this seam taught that outlive it. A writer that only ever speaks through the app-wide sentence is the one that
fails, because the person is looking at the card, not the toast. And a refused write that deletes the entry leaves the card
claiming a deletion that did not happen - the same shape round 9815 fixed on the note box, met again on photo notes and
playlists.

Not measurable here, said rather than implied: the practice loop's per-file memory, because setting A and B writes no store
at all (10072 settled that and corrected the comment), and anything that needs a real network rather than the harness's
local file.

## New seam: undo - every Undo puts back what it took, and says so

The same stores, one step later. The bundle carries 225 `toastUndo(` call sites, and each one promises the same thing: the
thing you just removed comes back if you tap Undo. The questions for each are the ones the save-path seam asked, turned
around: does the Undo write what it claims to restore (and what happens when that write is refused), does it restore the
same rows in the same order, and does it say when it could not. Two rounds of this lane already live here - 9911's ordered
undo and 9912's row undo - so the shape is partly known and the count is not.

Shape first, as before: round 10075 counts this lane's undo paths per store - notes, moments, tags, photo notes, voice notes,
playlists, loops - and says for each whether the undo reads its own write. The rounds after take one group each.

## Round 10075 - the copy side of the lane, measured: four paths, all four carry the card and all four say a refusal

First round of the copy/export seam, shape and measurement only. Four clipboard paths in this lane, driven on a video with a
note, saved lyrics and two moments, with a healthy clipboard and then with one that refuses:

| path | what it copies | refused clipboard |
| --- | --- | --- |
| Copy note (`#noteCopyBtn`) | the note text alone | "Could not copy. Try again." |
| Copy all notes (`#notesCopyAllBtn`) | every video with a note, as title, link and note, separated by a line of dashes - both notes, in the store's order | "Could not copy. Try again." |
| Copy lyrics (`#lyricsCopyBtn`) | the saved lines, line by line | "Could not copy. Try again." |
| Copy moments (`#markCopyBtn`) | `0:05 intro` / `0:30 chorus` - time order, which is the order the card lists them in | "Could not copy. Try again." |

So the copy side is clean on the questions this seam asks: the text carries what the card shows, in the order the card shows
it, and a refusal is said in the app's own sentence. Nothing renamed is lost: the moments copy carries the names the person
gave them, and the notes copy carries the note text as typed.

Method lesson, recorded because it cost a false finding: the shared copy helper settles within 1.5 s (clipboard first, then
a select-and-copy fallback). A probe that reads the toast 700 ms after the click sees nothing on the slow path and reads
that as a silent failure - the first run of this round reported "Copy all notes says nothing" for exactly that reason, and
the same button with a 2.5 s wait says the sentence. A copy probe waits at least the helper's own ceiling.

Not measured yet, named: the text-file exports in this lane (`#noteTxtBtn`, `#markTxtBtn`) and the library-style lists beside
them. They are the next round in this seam, with the same questions plus one of their own - a file is read later, so it has
to say what it left out, which is what rounds 10060 and 10061 taught on the stats side.

## Round 10076 - the notes file and the moments file carry every row, in the card's order

The copy/export seam's own question, asked of the two text-file exports in this lane: a file is read later, so it has to say
what it left out. Measured with forty-five notes and two moments.

The notes file carries all forty-five - title, link and the note, separated by a line of dashes - with nothing cut and no
cap to declare. The moments file carries the current video's moments in time order ("0:05 intro", then "0:30 chorus"), the
same order the card lists them in, with the names the person gave them.

So both exports are clean on the questions this seam asks, and there is no silent cut to fix. The test pins that: forty-five
notes in the store, and the file must hold forty-five rows and the last one.

Two method notes, both from this round's own mistakes. The first mutation was aimed at the wrong builder: `#notesCopyAllBtn`
and `#noteTxtBtn` each build the same text from the same store, so cutting the copy path left the file test green - the
mutation has to be aimed at the builder the test actually drives. With it aimed at the file builder (`ids.slice(0, 40)` in
the `dl(...)` call) the test goes red at "the notes file carries the first and the last note", which is the proof the pin
can fail. The bundle was restored byte-identically (sha256
e6d7fa863653f7ce33554b8aaf0056cbc1a248182fcb97f8489f81b9289433c4).

## Round 10077 - the moments file with nothing to write, and with its store broken mid-session

Two questions left open at the end of the export round, both about the moments file (`#markTxtBtn`), both measured on their
own seeded store.

With no moments at all - a video loaded, the moments store empty - the file is not written. The app says "No moments saved
yet." in its own words, so nobody is handed an empty file that looks like a backup of nothing. That is the empty-state
answer this lane has asked of every card, and the file keeps it.

With the store broken by another tab while the page is open, the file is still written and it carries the two moments the
card is showing ("0:05 intro", "0:30 chorus"). The card and the file agree, which is the whole point: the rows in this tab
are the person's rows, and a file that went silent because another window wrote garbage would be the export lying about the
list in front of them. The moments store already keeps the damaged bytes and says so on the next write (round 9402), and the
boot scan announces a store that was already broken at load (round 9388), so the damage is not silent in either case.

Both behaviours are pinned by a test with two phases, each phase starting from its own seeded store: the empty phase on the
page the harness boots, the damage phase on a second page so it cannot inherit the first phase's memory.

Two mutations, each aimed at the code the test drives, each going red at its own assertion. Removing the empty-list return
in the file's own handler makes the empty phase red: "with no moments the file is not written at all" reads a written file
containing one newline. Making the storage handler's damaged read hand back an empty map makes the damage phase red: "the
moments file is still written when the store is broken mid-session" reads no file at all. The bundle this round measured, `app-1.e201cc9aae.js`, was restored
byte-identically after each mutation (sha256 e6d7fa863653f7ce33554b8aaf0056cbc1a248182fcb97f8489f81b9289433c4); main has relinked
its bundle since, so that hash names the tree this was measured on, not the file on main today.

With that, the copy/export seam in this lane has no false sentence left to fix: four clipboard paths (10075), two text-file
exports carrying every row (10076), and the two questions above. Nothing here was fixed, which is the honest result of
measuring a seam that was already telling the truth - what the rounds bought is the proof, not a patch.

## The copy/export seam, closed - four clipboard paths and two text-file exports, all measured, nothing false to fix

The seam asked whether the text a person copies or saves carries what the card shows, in the card's order, including the
parts they renamed, and what it says when the copy is refused or the file has nothing to write. Every path was driven, not
read off the code: four clipboard paths (10075), the notes file and the moments file carrying every row (10076), the moments
file with no moments at all and with its store broken mid-session (10077).

All six are clean. The copy carries the note, every note, the lyrics and the moments with the names the person gave them; a
refused clipboard says "Could not copy. Try again."; the files carry every row in the card's order; an empty list writes no
file and says so in the app's own words; and a store broken by another tab mid-session leaves the file carrying the rows the
card is showing, so the card and the file agree. Nothing in this seam needed a fix, which is the honest result of measuring
a surface that was already telling the truth - what these rounds bought is the proof, not a patch.

## Round 10078 - every writer in this lane keeps its value across a reload

The other end of the inventory from round 10070. That round asked whether a writer hears a refusal; this one asks whether
what it wrote is still there when the page comes back, because a value that lives only in memory looks exactly like a save
until the reload.

Eight writers, each driven through its own control, then one reload, then read back from the card, the count and the file:

| writer | what it was given | after the reload |
| --- | --- | --- |
| notes | `reload note` in the note box | the box holds it, and the notes file carries it |
| lyrics | `reload lyric line` | the box holds it |
| tags | `reloadtag` | the tag is on the card |
| moments | `1:23 Chorus` through the bulk box | the card lists `1:23 · Chorus`, and the moments file carries it |
| favourite | the favourite button on the loaded video | the favourite list holds the video |
| playlists | a playlist named `Study` | the playlist list holds it |
| photo notes | a picked picture | the row offers to replace the saved photo |
| recall cards | a front and a back | the list holds the card and the count says one card |

All eight survive. No writer in this lane loses a value across a reload, so there is nothing to fix here either - the
evidence is the test, not a patch.

The test can fail, and each half of it can fail for its own reason. Making the notes save write to another key turns the
notes assertion red with an empty box after the reload. Making the moments load skip the store turns the moments assertion
red with "No moments saved for this video yet." after the reload - and that mutation is the one that matters here, because
the moment is on the card before the reload either way: only a read-back after the reload can tell a save from a value that
never left memory. The bundle `app-1.8e9775192c.js` was restored byte-identically after each mutation (sha256
bf456fa76376236842288becc9a7cde6de4469e2e0a5d19278500f2b117a3902).

## The save-path seam, closed - nine writers, each measured for both halves: a refusal and a reload

The seam asked two questions of every writer in this lane. When the device refuses, does the person hear it at the card they
are looking at, and is their text kept? And when the page comes back, is the value still there - in the card, the count and
the file - or did it only ever live in memory?

Nine writers, each driven through its own control, each measured on both halves rather than read off the code: notes, lyrics,
moments, tags, photo notes, playlists, the library store (a favourite), recall cards, and voice notes.

Refusals (10067-10073): three failed the first half and are fixed - tags said nothing at the card's own line and cleared the
typed tag (10067), a refused photo note deleted the entry and made the saved photo look gone (10068), a refused playlist
stayed listed with no word (10069). The other six were already right: they speak at their own line or in the app's own
sentence, and they keep what the person typed.

Survival (10078, 10152): all nine keep their value across a reload. Eight were driven in one round (10078); voice notes were
the ninth and needed the harness's fake microphone to be drivable at all (10079). The reload is what makes this half a
measurement rather than a reading of the code: the moment is on the card before the reload either way, so only a read-back
after a reload separates a save from a value that never left memory.

## Round 10152 - a voice note survives a reload

The one writer round 10078 left out, and the one that loses the most when a value never reaches the store: a spoken memo
cannot be recorded again from memory, and the card would offer to record a memo it says is saved.

Measured with the fake microphone: record, wait past a second, stop and save ("Voice note saved (2 sec)."), the row offers
to play it, the store holds it. Then the page is reloaded, the video is opened again, and the row offers to play the memo with
its length, with the store still holding it. Nothing lost.

Measured on the way, and named rather than fixed: on a reloaded page the row paints "Record a voice note" with the play
button hidden for about two seconds after the video opens, then repaints with the memo. Read three times on the same tree:
hidden at 1.3 s after the open, shown with "(2s)" at 3.3 s, and still shown on a second open. So the memo is in the store and
on the card, and the first paint is the part that is late - a person who opens a video straight after a reload sees the row
offer to record over a memo they already have, for as long as that repaint takes. The test waits for the repaint rather than
sleeping past it, so the day the paint gets early the wait returns immediately instead of the test hiding it.

The guard can fail, and the mutation says which reader matters. Aimed at the voice-notes library reader (the one the
"What's new" style library card uses) the test stayed green, because the row under the player reads the store through its
own load, not through that library - the same wrong-reader mistake as round 10076. Aimed at the row's own load
(`vnotes` read from `vp-vnotes.v1`) it goes red at "the reloaded row carries the memo its length", which also shows why the
length is in the assertion: the row's hidden buttons carry their labels in `textContent` either way, so "Play the voice note"
alone would pass on an empty store.

Two rules from this round, stated plainly because both cost a false green tonight. Aim the mutation at the reader the test
drives, not at the reader with the same job - a store can be read by two readers, and mutating the one the test does not
touch proves nothing. And the assertion has to include the thing that cannot be there unless the value survived: a hidden
button carries its label in `textContent` whether or not the store holds a memo, so the label alone passes on an empty store,
and the length is what makes the sentence mean something. The bundle `app-1.1af3620ce3.js` was restored byte-identically (sha256
d900cfa049a2821e88297f5dbd1538268f5b05bb1ae7b3ea4ee563ea4a469fe4); the mutation makes the row never read the store, and the
test then times out waiting for a play button that never appears.

## Round 10401 - the video-open path paints the voice-note row

Round 10152 measured the memo surviving a reload and named the late paint. This round answers what the late paint costs and
moves it.

What it costs, measured first because the answer decides the fix: tapping Record inside those two seconds does not touch the
memo. The store is byte-identical while the recording runs (23799 bytes before the tap, 23799 during), and only when the new
recording is stopped and saved does it hold the new memo (29823 bytes). So the mispainted row costs a recording - the person
records a second memo believing there is none, and the save replaces the first, which is what the card's own line already
says - but it never deletes one by itself. That is why the fix is a paint and not a guard around the save.

The cause, read off the code: the row is painted when it is built, at which point no video is open, and the only other paint
that fires on its own is a 2500 ms interval. The open path (`curId = id`, then `renderMarks`, `renderNotes`, `renderLyrics`)
never painted this row, so a reloaded page showed "Record a voice note" until the interval caught up. The open path paints the
row now, through the hook the row's own module exposes (`window.__vpVnotePaint294`), and the interval stays as the net it was.
Fixing the interval would have hidden the same defect behind a shorter wait.

This round lands the fix with a source-shape guard, and the browser guard follows as its own round. That is a decision about
the tool, not about the fix: a bundle landing has to fit the landing tool's per-call ceiling, and a round that carries the
slow guard loses the lock race and the fix never lands. So this guard holds the shape the fix gives the source - the open path
calls the hook, the module exposes it, the interval is still there - and it fails without the call (measured: red in under a
second without it, green with it). The guard that measures what a person sees is written and measured already: the play
button readable 600 ms after an open, shorter than the interval, so only the open path can have painted it; red on the base
bundle, green with the call. It lands next.

## Round 10402 - the browser guard for the open paint, and the pair is whole

Round 10401 landed the fix with a source-shape guard and named this guard as the one that follows. It measures what a person
sees rather than what the source says: a memo is recorded, the page is reloaded, the video is opened, and the play button is
read 600 ms later - shorter than the 2500 ms interval, so only the open path can have painted the row. With the open-path
call it reads "▶ Play the voice note (2s)"; without it, a hidden button and no memo on the row.

The guard is a regression witness now that the fix is on main, so its red is shown the same way the fix's was: by removing the
open-path call from the bundle and watching it fail at "the play button is shown as soon as the video opens, not 2.5 s later",
then restoring the bundle byte-identically (app-1.9fe67f4555.js, sha256
d6441276b9ecfa0a11f924d7c6f1593ec70ab3763c53f60166c81d01b0173c8b). That is the mutation this guard exists to keep failing.

The first version of this guard passed with the call removed, which is the round's own lesson. A 600 ms read is shorter than
the 2500 ms interval on average, not always: the interval's phase is set at script init and the open lands wherever it lands,
so once the net happened to fire inside the window and painted the row itself. A guard whose red depends on where a timer is
in its cycle proves nothing on the runs where it is green. The page now silences that one interval for the test, so the read
measures the open paint alone - and with the call removed the guard fails every time, not most of the time.

With this landed the pair is whole: the source shape says where the paint is called from, and this says what the row reads on
a page that has just come back.

## Round 10403 - the video-open path paints the photo-note row

The photo-note row is the same shape the voice-note row was in 10401: it is painted when it is built, and the only other
paint that fires on its own is a 1500 ms interval guarded by `curId !== lastPaintId`. So it lags the video the person just
opened.

Measured first, with a photo note on one video and none on the next: open the video that has one, then open the one that has
none, and the row still says "Replace the photo note" with the view and delete buttons showing, and only after the interval
does it read "Add a photo note". Nothing is lost by it - a tap inside the window acts on the video that is open, and the
other video's photo stays in the store, measured by tapping Delete inside the window and finding the first video's entry
untouched - but the row tells the person the wrong thing about the video in front of them, which is the defect the seam has
been chasing all night.

The fix is the one that worked on the voice row: the row exposes its paint (`window.__vpPhotoPaint298`) and the open path
calls it, with the 1500 ms interval left in place as the net. One call site, added beside the voice-note call.

This round lands the fix with a source-shape guard, and the browser guard follows as its own round, the same split as
10401/10402 and for the same reason: a bundle landing has to fit the landing tool's per-call ceiling. The source guard holds
the shape - the row exposes the paint, the open path calls it, the interval is still there - and it is red without the call,
green with it. The browser guard, which reads the row inside the window with the interval silenced so its red cannot depend on
where the timer is in its cycle, comes next.

## Round 10404 - the browser guard for the photo-note row, and the pair is whole

The browser half of 10403. A video that has a photo note is opened on a page that has just loaded, and the row is read inside
the window: it says "Replace the photo note" with the view button showing. On the base bundle, with the net silenced, the same
read says "Add a photo note" about a video that has one, because nothing painted the row for the video at all.

The 1500 ms net is silenced for this page so the read measures the open paint alone. That is round 10402's lesson applied
before it could bite again: without silencing, the guard's red depends on where the interval is in its cycle when the video
opens, and a guard that passes with the fix removed proves nothing on the runs where it is green.

One open, not a switch, and that is measured rather than assumed. The first version of this guard opened one video, then
clicked a second queue row and expected the row to change. It failed on a tree that has the fix, and the reason was not the
fix: a second queue-row click does not open the second video here - the note box still holds the first video's note after the
click, measured - because switching needs a real playback that a blocked YouTube frame does not give. So the guard reads the
paint the open itself causes, which is the same defect and does not depend on a switch this harness cannot make.

With this landed the pair is whole for the photo-note row: the source shape says where the paint is called from, and this says
what the row reads when a video opens on a page that has just come back.

## Round 10405 - the tags card and the voice-note library card do not lag the video, because neither is about the video

The two surfaces the lane had left in the same family as the voice-note and photo-note rows, measured rather than assumed.
Both were checked for the defect those rows had - a card painted at build time, repainted only by an interval, so it describes
the previous video for a moment after an open - and neither has it, for the same reason: neither card is about the video in
front of the person.

The tags card is organised by tag, not by video. Its chips are every tag with a count, its list is the videos that carry the
selected tag, and the video it is adding a tag to comes from its own `Video to tag` select, which lists the queue. Measured on
a page with two videos and one tag on each: the select reads the first queue video before anything is opened and does not move
when a video opens, and the list stays empty until a tag is chosen - there is no per-video state here to lag. The card's
question is "what else carries this word", which is the same on any video.

The voice-note library card lists every video that has a memo on this device, newest first, and is painted when the page loads
and again after any save, replace or delete (`window.__vpVnoteLibPaint380`, called from the save path). Its content does not
depend on which video is open, so an open cannot leave it describing the wrong one.

So the family is closed at four surfaces: two rows that were about the open video and lagged it (voice notes, 10401/10402;
photo notes, 10403/10404), and two cards that are about the whole device and cannot (tags, voice-note library, measured here).

## Round 10406 - a video removed from the library while it is open: every card keeps naming it, and none says anything false

The last seam in the family, and the one that looked most likely to produce a lie: every card in this lane keys on a video id,
and a removal deletes the row that id came from. Measured twice - removed from the queue in this tab, and removed by another
tab while this one was showing it.

| surface | removed in this tab | removed by another tab |
| --- | --- | --- |
| note box | keeps the note (`note one`) | keeps the note (`note one`) |
| lyrics box | keeps the lyrics (`lyric one`) | not measured |
| moments card | keeps the moment (`▶ 0:05 · intro`) | keeps the moment |
| photo row | keeps `Replace the photo note` and the view button | not measured |
| voice note row | keeps the play button, not hidden | not measured |
| player info title | still `vid one` | still `vid one` |
| tags card chips | not measured | still `alpha (1)` |
| queue list | drops the row | drops the row |

Nothing goes blank and nothing says anything false, and that is the right answer rather than a lucky one: the video is still
open, so its note, its lyrics, its moments, its photo, its memo and its name are still its own. What the removal changes is the
library, and the library is what changes - the queue row goes, in both cases, and in the cross-tab case the page follows the
other tab's removal on its own.

So the whole family closes with no fix: two rows that lagged the open video and were fixed (voice notes 10401/10402, photo
notes 10403/10404), two cards that are about the whole device and cannot lag it (tags, voice-note library, 10405), and the
removed-while-open case, where keeping the cards is the true answer (measured here).

## Round 10407 - find-in-notes reads the store on every query, it does not hold a copy

The multi-reader seam: `vp-notes.v1` is read by three surfaces - the notes box, find-in-notes, and the import/restore path -
and every round so far drove one of them at a time. This round drives two of them at once.

Measured with two notes and a search on screen. Query "note" finds both. A write through the notes box then changes the
visible result line itself, from "alpha note" to "alpha note changed", with no new query - so the finder is not showing a list
it built once. A query for the new word finds only that note ("Showing 1 of 1"), and deleting the note through the box leaves
the search saying "No notes match." while the store drops the entry. Three readings, all taken after the write and the delete,
not from the box's own value.

The guard holds that, and the mutation is the defect it is meant to catch: caching the notes map on the finder's first query
turns it red at "the visible result follows the write, without a new query", reading "▶ vid one - alpha note" after the store
had already moved to "alpha note changed". That is exactly the copy a search index built once would be.

The third reader is not measured here, and the note says so rather than implying it was. The import path takes a backup file
(`#libImportFile`), and a backup I constructed from the app's own format (`{"app":"hd-video-player","version":2,...}`, taken
from the app's own Copy backup) was not accepted by the importer - the message line stayed empty and nothing changed - so the
import/undo half needs a round that starts from a backup the app itself wrote and modified, rather than a hand-built one. What
is already known about it from another lane's work: the import undo records both sides of the change (round 9915) so it can
keep what was saved after the import. Whether that holds for notes specifically is the next round's question.

## Round 10408 - the import undo keeps a note saved after the import, and the import closes the video rather than losing it

The third reader of `vp-notes.v1`, and the promise its chip makes: "Put back what the last import changed and keep what was
saved since" (round 9915). Measured with a backup the app wrote itself - the round before this one learned that a hand-built
backup is refused, so the file comes from Copy backup - and with a note the store had lost, so the import has something to
restore.

Delete the note (store `{}`), import the backup: the store holds `alpha note` again and the Library card says "Notes restored",
with the undo chip offered. Type a new note for the same video: the store holds `newer note`. Press the chip: the import's
note goes, `newer note` stays, and the card says "Import undone, but what was saved after it was kept." That is the promise
kept, measured through the store rather than the screen at every step.

The guard holds it, and the mutation is the defect it is meant to catch: restoring the snapshot whole - the pre-9915 behaviour,
where the record held the device before the import and nothing else - turns it red at "the note saved after the import is kept
by the undo", with the store reading `{}`: every note gone, including the one typed after the import. Bundle restored
byte-identically.

One behaviour recorded because it looks like a loss and is not: an import closes the open video, so the notes box is empty and
disabled afterwards. Measured directly - the box is `disabled` and the store still holds the note - which is the app's "load a
video first" state, not a lost note. It is worth knowing because the empty box is the first thing a person sees after an
import, and the honest reading of it is that the player closed, not that the note went.

## Round 10409 - the lyrics finder's count follows the lyrics, not only the query

The same reader question as round 10407, on `vp-lyrics.v1`. The lyrics finder reads the box, and the box is what the person
edits - but its message was only ever written when the query changed.

Measured: search "chorus" in a two-line lyric and the card says "1 of 1 matches". Edit the lyrics so the word is gone, and the
card still says "1 of 1 matches" about a text with no match in it, until the person types in the query box again. The count
line beside the box (`32 / 4000`) does follow the edit, so the card contradicts itself for as long as the stale sentence stands.

The fix is the smallest one that makes the sentence true: the box recounts on its own edits while a query is standing, and
writes the same sentence the finder already uses - "1 of n matches", or "No match in these lyrics." - without moving the caret
or the selection, which a full re-run would do (it focuses the box and selects the hit).

Red first: on the base bundle the guard fails at "the card stops claiming a match once the lyrics no longer hold the word",
reading "1 of 1 matches" after the edit that removed the word. With the recount it reads "No match in these lyrics.", and a
second edit that puts the word back twice brings the count back to "1 of 2 matches" with no new query. The bundle this round
measured was restored byte-identically after the red run.

The caret is guarded too, because the obvious version of this fix is worse than the defect: calling the finder's own `run()`
from the box would recount and also focus the box and select the hit, moving the person's caret while they type. The guard
reads the caret and the focus BEFORE the edit event is dispatched - read after it, the handler has already moved them and the
comparison proves nothing, which is how the first version of this guard passed on the mutation. With that corrected, the
mutation (re-running the finder instead of recounting) is red at "the recount leaves the caret and the focus where the person
had them", with the caret moved from (2,7) to (6,10).

## Round 10411 - the moment count has a singular, in all three languages

Found while measuring the moments store's four readers (10410): at one moment the count read "1 moments across 1 video". The
sentence is a moment count plus "moments across" plus a video count, and only the video count had a singular pair in the
translation table - so the app that takes that care everywhere else ("1 video" / "{n} videos", "1 card" / "{n} cards") said
"1 moments" on this card.

The fix adds the missing row and uses it: `"1 moment across": ["1 पल,", "1 ક્ષણ,"]`, beside the existing `"moments across"`,
and the sentence reads the singular when the count is one. The words are the app's own rather than new ones - Hindi and
Gujarati keep the noun as it is after a numeral, so the singular row is the same word the moment buttons already say ("पल" in
the moment buttons, "ક્ષણ" in Save this moment), and the trailing comma matches the plural row it sits beside.

Red first, and the guard reads all four cases so neither half can rot: on the base bundle, one moment on one video reads
"🔖 1 moments across 1 video" and the guard fails there; with the fix it reads "🔖 1 moment across 1 video", two moments on two
videos still read "🔖 2 moments across 2 videos", and the same sentence in Hindi and in Gujarati carries the digit and the
language's own word for a moment. The bundle was restored byte-identically after the red run.

## Round 10413 - a restore the device refuses does not print a count of rows it did not keep

Four blocks in the backup import add rows and then say how many came back - moments ("Moments restored: N"), notes ("Notes
restored: N"), lyrics ("Lyrics restored: N") and lyrics sync ("Lyrics sync restored: N") - and each printed its count whether
or not the save took. The channels lane closed five blocks of this shape; these are the four in this lane, and one lane taking
all four is the right split because they are one shape in one function.

The worst of the four could not have been right at any time, refused or not: the lyrics sync block's save, `lyrSyncSave`,
returned no value at all, so a refused write was indistinguishable from a stored one even in principle. That block's sentence
was not occasionally false, it was unfalsifiable by the code that wrote it.

Measured with all four stores refusing every write: the import answered "Imported 0 queued, 0 favourites and 0 playlists.
Moments restored: 1. Notes restored: 1. 2 more kinds of saved data restored." over four stores that still held nothing. Every
one of those sentences was false, and one of them had no way of knowing.

The fix is the channels lane's shape: the block keeps its save's answer, and a refused write puts the map back the way it was
before the block ran and leaves the count at zero, so the line is never printed. `lyrSyncSave` now answers true or false like
the other three, with the app's own storage warning on the refusal. Nothing new is said to the person: the warning the save
already raises is the only thing they hear.

Red first: on the base bundle the guard fails at the first sentence, reading "Moments restored: 1. Notes restored: 1. 2 more
kinds of saved data restored." over the refused stores; with the fix none of the four lines appears, the four stores still hold
nothing, and the storage warning is said instead. The bundle was restored byte-identically after the red run.

The count, the way the finders were counted: four blocks in this lane printed a count without asking the store, and all four
are closed here. The two lyrics blocks shared one save that could not answer, which is why the fix touches the save as well as
the four call sites.

## Round 10412 - the moments finder stops listing a moment that was cleared

The same defect round 10409 fixed in the lyrics finder, in its sibling: Find in all moments built its results only when the
query changed, so a write underneath a standing query left the list pointing at moments that no longer exist.

Measured: search "chorus" and the finder says "Showing 1 of 1" with the row "▶ vid one - 0:30 chorus"; press Clear all for that
video, the store goes to `{}`, and the row and its count stayed exactly as they were. The card beside it said "No moments
saved for this video yet." at the same moment, so the page contradicted itself in one view - the shape the seam keeps finding.

The fix rebuilds the list whenever the moments list repaints, which is where a delete, a clear and a new moment all arrive, and
only while a query is standing. `run()` moves no focus and no scroll - it rebuilds the result rows - so re-running it cannot
interfere with typing, and the guard proves that rather than assuming it: the query box keeps its text, its focus and its caret
across a rebuild triggered by adding a moment.

Red first: on the base bundle the guard fails at "the finder stops listing the moment that was cleared", reading
"▶ vid one - 0:30 chorus" after the store had gone to `{}`; with the fix it says "No moments match." and the row is gone. The
bundle was restored byte-identically after the red run.

## The family, counted

Every surface in this app with a query box and a count or result line, found by grepping the page for its search and find ids
rather than from memory, and each one driven with a write underneath a standing query:

| surface | the store under it | does the result follow a write? |
| --- | --- | --- |
| Find in all notes (`#noteFindIn`) | `vp-notes.v1` | yes - measured at 10407, the result line changes with the write and the delete |
| The lyrics finder (`#lyrFindQ`) | `vp-lyrics.v1` | no until 10409 - fixed, and the caret is guarded |
| Find in all moments (`#markFindIn`) | `vp-marks.v1` | no until 10412 - fixed, and the query box is guarded |
| The library search (`#libSearch`) | `vp-library.v1` | yes - removing the matching video turns "Showing 1 of 2" into "Nothing matches. Try another word." |
| The recall card search (`#rcSearch261`) | `vp-recall.v1` | yes - deleting the matching card turns the count into "No cards yet." |
| The FAQ search and the shortcut search | none, both are static text in the page | nothing to go stale |

So the family is five finders over a store and two static searches, and the count is the closure: two of the five were broken
(lyrics, moments), three were already right (notes, library, recall cards), and both static boxes cannot be wrong about a store
they do not read.

## Round 10415 - the lyrics box follows another tab, so the next keystroke cannot save an empty box over real lyrics

Found by asking round 10414's question of my own fixes: name every path that writes this store, not just the one I hooked. The
lyrics store is written by the box, by Clear lyrics, by the LRC import and by another tab, and the finder fix at 10409 hooked
only the box's own input.

Two defects came out of it. The one this round fixes is the worse one: the storage listener adopts another tab's lyrics into
memory - its own comment says "a change from another tab is adopted at once" - but the box is never repainted. Measured with a
video open and an empty box: another tab writes lyrics for that video, the store holds them, and the box stays empty. The next
keystroke in this tab saves that empty box over them, so the tab that was behind silently wins.

The box now follows the store on a cross-tab change, unless the person is in it - the one case where their own typing is the
newer truth, and the guard measures both halves: after another tab's write the box shows the words, and with the box focused
and half-typed, another tab's write leaves the typing alone.

Red first: on the base bundle the guard fails at "this tab box shows them, so the next keystroke cannot save an empty box over
them", reading an empty string while the store held the other tab's lyrics. The bundle was restored byte-identically.

The second defect is measured and not yet fixed, and it is the same shape one layer out: Clear lyrics empties the box and the
store without an input event, so the finder from 10409 keeps its "1 of 1 matches" over lyrics that are gone - the fix travelled
to the box's input and not to the card's other writers. That is the next round.

## Round 10416 - Clear lyrics recounts the finder, so the card stops claiming a match over nothing

Round 10409 made the lyrics finder recount when the box changed, and it hung that recount on the box's input event. The lyrics
store has four writers, not one. Clear lyrics empties the box and the store and fires no input event, so the finder kept its
old sentence over lyrics that were gone.

Measured on the tree 10415 landed, with a video open and the lyrics "first line / chorus line": typing `chorus` in the finder
gives "1 of 1 matches". Pressing Clear lyrics empties the box and `vp-lyrics.v1` no longer holds the line, and the finder still
reads "1 of 1 matches" - the same shape as round 10414, one layer out: the fix travelled to the box's input and not to the
card's other writers of the store.

The fix is the one the notes finder has carried since round 224: wrap the save, not the control. `lyricsSave` is wrapped at the
finder's own block, so every writer recounts - the box, Clear lyrics, the LRC import, and anything added later that saves
through the same function. The named function is also exposed as `window.__vpLyrFindRecount1009`, so the cross-tab repaint from
round 10415 can ask for a recount without dispatching a synthetic input event (which would have re-entered the box's own save
handler and looped).

Red first: on the bundle without this round, the test fails at "the finder stops claiming a match once Clear lyrics has emptied
them: \"1 of 1 matches\"". With the wrapper it passes, and the other three writers were checked by reading the callers of
`lyricsSave` rather than by remembering them.

## Round 10417 - another tab's note does not replace the note being typed in this one

Round 10415 asked this of the lyrics box: a store adopted from another tab has to reach the box, and it must not reach it
while the person is typing there. The notes box has the first half and not the second. Its storage handler adopts the other
tab's write and calls `renderNotes()`, which repaints the box unconditionally.

Measured, with a video open and an empty note: another tab writes a note for that video and the box shows it, which is
right. Then, with the box focused and "half typed here" in it, another tab writes again, and the box reads "from the other
tab, second" - the words being typed are gone from the screen without a word.

The fix is 10415's rule in the other card: the store is still adopted, and the box is repainted only when the person is not
in it. While they are, the library repaints and the box keeps their words; the next save carries them, so the person who is
typing is the newer truth.

Red first: on the bundle without this round the guard fails at "another tab's write leaves the words being typed in this tab
alone", reading "from the other tab, second". The idle half of the guard passes on both bundles, so the round fixes the
clobber and does not break the adoption.

The habit this round and 10416 both came from, written down so the next reader does not need the luck: when a fix lands in one
card, ask who else does this before calling it closed. 10416 came from asking it of Clear lyrics after 10409 hooked the box's
input; this round came from asking it of the notes box after 10415 taught the lyrics box to leave a person's typing alone. Both
answers were defects, and neither was visible from the card that had just been fixed. The question is cheap - name the store,
list every writer and every reader of it, and check each one against the sentence it shows - and it has now found a stale count,
a clobbered sentence and two ways to lose what someone was typing.

## Round 10418 - the timed-notes finder follows the store, and the family is four

Round 10414's note listed the finder family and closed it at seven, "closed by a count rather than by memory". That table was
short by one: the timed-notes card carries `#tnoteFindIn383`, a query box with a count line ("Showing {n} of {m}"), which is a
finder by the note's own definition. This round is how it was caught - by re-running the table instead of trusting it - and the
family is eight.

Measured, on a store holding one timed note with the word "chorus": searching `chorus` gives "Showing 1 of 1" and one chip.
Another tab adds a second note holding the word - the store holds two, the card above repaints its list - and the finder
still says "Showing 1 of 1" with one chip. It reads the store fresh on every run, so it is not reading a stale copy: it is
never asked to run again.

The fix is the one the other three got: the finder's paint is exposed (`window.__vpTnoteFindPaint383`) and the card's own
paint calls it, so a note added here and a note added in another tab both recount. The finder keeps its own query and only
re-runs when one is standing, so an empty box stays empty.

Red first: on the bundle without this round the guard fails at "the finder recounts once another tab has added a note holding
the word", reading "Showing 1 of 1". With the call it reads "Showing 2 of 2" and the second chip is there.

## Round 10419 - the Clear lyrics undo does not put the old words back over another tab's

The undo-toast shape, asked the question w19 asked of the queue undos: what happens when another tab writes between the clear
and the Undo.

Measured, with lyrics "old line one / old line two" on the open video: Clear lyrics empties the box and the store and offers
Undo. Another tab then writes "new words from the other tab" for the same video, and this tab shows them - the adoption from
round 10415 works. Pressing Undo puts the old words back over them, and the store now holds "old line one / old line two"
with the other tab's write gone and nothing said about it.

The fix reads the store at the moment the Undo runs and restores only when the store still holds nothing for that video. When
it holds words another tab wrote, the undo leaves them and says so in the app's own words - "These lyrics changed in another
tab. Try again.", the sentence the practice-loop editor already uses for the same situation, with the lyrics word this card
already uses ("बोल" / "બોલ") in place of the loop's.

Red first: on the bundle without this round the guard fails at "the other tab's newer words survive the Undo", reading a store
that holds the old words. With the read it passes, the old words are not put back, and the toast says why.

## Round 11299 - the Clear moments undo keeps a moment another tab saved after the clear

Round 10419's question, asked of the next undo-toast in this lane. Clear moments empties the open video's list and offers Undo
with the snapshot in hand; the undo wrote that snapshot straight back.

Measured, with one moment ("intro" at 0:05) on the open video: Clear moments empties the store and the list and offers Undo.
Another tab then saves a moment for the same video, this tab shows it, and pressing Undo writes the snapshot over the list -
the store holds only "intro", the other tab's moment is gone, and the toast says "Moments restored".

The fix puts back only the moments that are not there now: the store is read at the moment the Undo runs, the snapshot's rows
are added where their time is missing, and the list keeps both. That makes the sentence true rather than refused - nothing is
lost from either tab - which is the difference from 10419, where two texts cannot both be the video's lyrics and the undo has
to decline.

Red first: on the bundle without this round the guard fails at "the other tab's moment survives the Undo", reading a store that
holds only "intro". With the merge both moments are in the store and in the list.

## Round 11316 - the finder family as a class: none of them held a copy; two of them had no one to call them back

The two static searches, measured, and then the class the whole family belongs to.

The static searches cannot go stale because they read the page on every keystroke. Measured on the FAQ search: a question
appended to the help section after load, and the word from its title answered "One of 13 questions" - the box counts the
questions as they are now, not as they were at boot. The shortcut search's paint does the same: it asks the panel for its rows
(`box.querySelectorAll("ul li")`) inside the paint that each keystroke runs, so there is no list to go stale.

That measurement is what makes the class legible, because it rules out the explanation I would otherwise have reached for. None
of the seven searches holds a copy of what it searches - not the two that were broken, either. Both of them re-read their data
on every query; the defect was that a query was the only thing that ever re-ran them. A write underneath a standing query
changed the data and nothing asked the finder to look again.

The triggers, read off the code rather than guessed:

| finder | what calls its paint |
| --- | --- |
| notes | its own input, and `notesSave` wrapped at round 224 to re-run the search whenever the box has text |
| library search | its own input, and the library repaint, which runs it as part of `renderLib` |
| recall card search | its own input, and its own repaint after a card is saved or deleted |
| lyrics | its own input only, until 10409 |
| moments | its own input only, until 10412 |
| FAQ and shortcut searches | their own input, over the DOM as it stands |

So the shape to look for in a third is not "does it cache" - none of them cache - but "name every caller of its paint". A finder
whose only caller is its own input box is a finder that will describe yesterday's data the moment something else writes. The
moments finder is the sharper case of the two: the notes finder had carried the fix since round 224, in the same file, so the
pattern was already there to be copied and this lane's finder never was.

That is not a defect in a finder, it is a defect in how a fix travels. Round 224 found the shape, fixed the one finder in front
of it, and left the rule nowhere a later reader would meet it - so the same shape came back two finders later and cost two more
rounds tonight. The rule belongs where a family is audited: for every finder, name its callers; if the only one is its own input
box, it has no way to hear that its data changed. That sentence is cheaper to check than a family of bugs and it does not
depend on anyone remembering round 224.

Two of the seven were broken, five were not, and the count is the closure - a later reader can re-run the table by grepping each
finder's paint for its callers, which is cheaper than trusting this note.

Correction, round 10418: the table was short by one. The timed-notes finder (`#tnoteFindIn383`, query box and a "Showing {n} of
{m}" line) is a finder by this note's own definition and it was missing from the list, so the family is eight and the third
broken one was found by re-running this table rather than by remembering it. That is the table working as intended - it can be
re-run - and the count it closed at was one row short.

## Round 11317 - four readers over the moments store, driven together, and they agree in both directions

The last store in this lane with more than one live reader: `vp-marks.v1` is read by the moments card, the across-videos
count, the copy chip and the text-file export, and written by the card's own add, the chapters import and Clear all. Every
earlier round drove one of them at a time, which is the shape that produced the lyrics finder's stale sentence (10409).

Measured with a moment on each of two videos, all four readings taken after each write rather than at the end:

| after | across-videos count | the card | the text file |
| --- | --- | --- | --- |
| open | "2 moments across 2 videos" | "▶ 0:05 · intro" | both videos, `0:05 intro` and `0:10 other` |
| chapters import adds `1:00 added` | "3 moments across 2 videos" | "▶ 0:05 · intro" and "▶ 1:00 · added" | both, plus `1:00 added` in time order |
| Clear all on this video | "1 moments across 1 video" | "No moments saved for this video yet." | only the other video's moment |

So a write through one reader changes what the others show, in both directions, with no stale reading anywhere. The copy chip
was measured the same way in round 10075 and carries the card's content in the card's order.

One flaw recorded rather than fixed, because fixing it is a language decision and not a code one: at one moment the count
reads "1 moments across 1 video". The sentence is built as a count of moments plus "moments across" plus a count of videos,
and only the video count has a singular pair in the app's translation table ("video" / "videos", "1 video" / "{n} videos").
There is no "moment" / "moments" pair, so a correct singular needs a new key in all three languages - Hindi and Gujarati both
already use the word elsewhere ("पल" in the moment buttons, "ક્ષણ" in Save this moment), but the pair is not in the table and
adding it is the kind of change that belongs to whoever owns the language rules rather than to a lane at two in the afternoon.

## Round 11318 - the undo family in this lane, closed by count

11299 asked what an Undo does when another tab writes between the delete and the Undo, and found the Clear moments undo
writing its snapshot over the other tab's moment. The rule that came out of it - an undo may not put back what someone else
replaced - is worth a count rather than a memory, so every undo-toast in this lane was measured the same way: delete or clear
in this tab, another tab writes for the same video, then press Undo.

| undo | what it does when another tab has written | verdict |
| --- | --- | --- |
| Clear lyrics (10419) | reads the store, declines, and says so | fixed there |
| Clear moments (11299) | reads the store, puts back only the moments whose time is missing | fixed there |
| one moment's delete | puts the moment back and leaves the other tab's moments in place | already right |
| recall card's delete | puts the card back and leaves the other tab's cards in place | already right |

Two were broken and two were not, and the difference is where the snapshot was applied: the two broken ones wrote a whole list
back over the store, and the two that were right had always merged by identity (a moment by its time, a card by its key). So the
shape to look for is not "does this card offer Undo" but "does its undo write a list or a row" - a list overwrites, a row joins.

Measured, not remembered: the two that were right were probed in this round with the same three steps as the two that were
broken, and the numbers above are what those runs printed.

## Round 11353 - how a landing fits the wall tonight, written down for the next reader

Four things cost this lane a landing attempt each tonight, and none of them is about the app. They are worth a paragraph because
the next reader will meet all four in their first hour.

A prep must not fetch. Every prep in this lane opened with `git fetch -q origin`; when a landing call re-applies a round inside
the lock, that fetch moves the local `origin/main` past the tree the lock holds, and the in-lock gate then reads the tree as
removing other lanes' commits. The prep takes its base from the local `origin/main` the landing call already fetched, resets to
it, cleans and applies. Fetching belongs in the shell before the call, never inside it.

A stack needs the whole window. `--stack --gate-only` then `--from-gate` does not work: the stack gate records the union of the
rounds' files plus `rounds/NUMBERS.md`, and the finish call cannot name that list to match it. The direct `--stack` call - prep,
gate, commit, merge in one call - is the path, and it needs the tip still for about forty seconds.

A stack's patch module must declare `rounds/NUMBERS.md`. The stack commits that line, so a module that declares only the round's
own files is refused with "the patch does not declare the base hash of rounds/NUMBERS.md". The hash has to be computed inside
the prep, because the prep rewrites the module on every run.

When the wall cuts a landing, the shell dies and the python child does not. A second attempt then races the first on the same
branch name and log. After a cut, `pkill -f scripts/land.py`, then read the log for MERGED before trying again.

None of this is a defect in the app, and all of it is a defect in how a lane lands - which is the same lesson round 10414 wrote
down about a fix that did not travel: the rule has to live where the next reader meets it.

## Round 11337 - emptying a note by hand says the note was cleared, not that it was saved

The note card's own status line, asked the question this seam asks of every counted sentence: is it true about the store?

Measured on a video holding the note "a real note": replace the box with spaces and leave it, and the store drops the note -
`vp-notes.v1` is `{}` - while the card's line under the box says "Note saved". Nothing was saved; the note was removed. The card
already has the true word for that, the "Note cleared" the Clear note chip says, and it was simply not used on the path where a
person empties the box themselves.

The fix picks the sentence from what the write did: text saved says "Note saved", a note that is now gone says "Note cleared",
and a refusal still says "Not saved - export a backup before closing." No new words.

Red first: on the bundle without this round the guard fails at "the card says the note was cleared", reading "Note saved" over
an empty store. With it the store is still empty and the line says "Note cleared".

## Round 11328 - the Shift moments undo restores by name, and says so when it cannot

11318's rule (a list overwrites, a row joins) applied to the last undo-toast in the moments card, the Shift all moments one.

Measured with two moments on the open video: "Moments +5s" moves them to 0:10 and 0:45 and offers Undo. Another tab saves a
third moment, this tab shows it, and pressing Undo leaves both times exactly where they were - while the toast says "Moments
back in place". The undo restored by position and returned early, without a word, when the list had grown; the person is told
the moments are back and they are not.

The fix matches each moment by its name instead of by its place, restores the ones still there, and leaves anything another
tab added alone. When none of the moved moments are left to restore it says the app's sentence for this situation - "These
moments changed in another tab. Try again.", the practice-loop editor's shape with this card's own word for moments - rather
than claiming a restore that did not happen.

Red first: on the bundle without this round the guard fails at "the undo put the shifted moments back", reading times 0:10 and
0:45. With the name match both times are back, the other tab's moment is untouched, and the toast is true.

Second half, from the same round: the sentence has to match the set it could reach. When another tab has removed one of the
moved moments, the undo restores the ones still there, never resurrects the removed one, and says "These moments changed in
another tab. Try again." rather than "Moments back in place" - the latter is false about the set even when every time it could
reach is back. The guard reads both cases: with an added moment the toast is "back in place" and the added moment is untouched,
and with a removed moment the toast is the sentence and the removed moment stays gone.

## Round 11329 - a refused shift says it could not save, and the moments stay where they were

The save-path question this seam has asked since round 9815, put to the Shift all moments chips: does the card read what the
store said?

Measured with `vp-marks.v1` refusing every write: "Moments +5s" says "Moments moved 5s later", offers Undo, and the list shows
0:10 - while the store still holds 0:05. The shift moved the moments in memory, called `marksSave()` without reading its
answer, and told the person it worked. It is round 10413's shape on a path that was never asked.

The fix reads the answer: on a refusal the times go back, the list repaints where they really are, the card says the app's own
refusal sentence, and no Undo is offered for a move that did not happen.

Red first: on the bundle without this round the guard fails at "the card says the save was refused", reading "Moments moved 5s
later"; with the read it says the refusal, the store and the list both show 0:05, and there is no Undo.

One assertion was dropped from this round's guard before it landed, and the reason belongs here. The first version also asserted
that the list showed the moment where it still was after a refusal. Mutating the fix to revert the times without repainting the
list still PASSED, because something else on the refusal path repaints the list - so that assertion could not fail. An assertion
that cannot fail is worse than none: it makes the guard look stronger than it is. The guard's teeth here are the sentence and
the store, and both go red when the refusal is ignored.

## Round 11355 - the Clear note undo does not put the old note back over another tab's

10419's question, asked of the notes card's Clear note chip: what does its Undo do when another tab writes between the clear and
the Undo?

Measured with a video holding "old words": Clear note empties the box and the store and offers Undo. Another tab then writes
"new words from the other tab", this tab shows them, and pressing Undo puts "old words" back over them - the other tab's note is
gone from the store and nothing is said.

The fix is 10419's, in this card: the undo reads the store when it runs and restores only when the video holds no note. When it
holds one, the undo leaves it and says the app's sentence for the situation - "This note changed in another tab. Try again.",
the practice-loop editor's shape with this card's own word for a note.

Red first: on the bundle without this round the guard fails at "the other tab's note survives the Undo", reading a store holding
"old words". With the read it passes and the toast says why.

## Round 11812 (tooling) - a saved video with a duration a test controls

Not a user-facing round: no Complete line, no release note. It exists so the moments card, the stall watch and the transport
labels can be driven at all.

Those paths read the duration from the player, and they need a library video - one with an id. A file opened through #lpFile
gives a local player with no id, and the moments card refuses it outright: "This needs a saved video, not a file opened from
this device." So the final-second path in seam 2 could not be reached, and guessing at it would have been worse than saying so.

`tests/fake-saved-video.cjs` answers the iframe embed route with a player that reports a chosen duration and honours seekTo
through the same postMessage path a real embed uses - it does not poke the app's duration by hand, so a fixture cannot lie
about the number the app reads. `tests/round11812-...browser.cjs` proves the fixture on the three things a test needs: the app
reads the fixture's duration (100), a seek to the last second lands at 99, and the moments card accepts this video as saved
rather than refusing it and opens its name field.

## Round 12303 - a refused rename keeps the name the store still holds

The rename path was asked the question rounds 7427 and 11329 asked of the add and the shift: when the store refuses, does the
card roll back what it showed?

Measured with `vp-marks.v1` refusing every write: rename a moment from "intro" to "renamed" and the card says the app's refusal
sentence (`storageWarn`, from `marksSave`), and the row shows "renamed" while the store still holds "intro". Round 7429 gave this
path the refusal sentence, so it no longer claims a success line, but it left the new name in memory and repainted, so the list
claimed a rename the device never took and the next load silently took it back.

The fix puts the old name back and returns before the repaint. No second refusal sentence is added: `marksSave` has already said
it, and a card that says it twice is its own defect. No repaint is needed on the refusal path either, because the row is already
painted with the name the store holds - a repaint there would be a line no guard could catch.

Red first: on the bundle without this round the guard fails at "the row shows the name that is still stored", reading
"renamed" over a store holding "intro".

### What the guard catches

Three mutations, three distinct wrong behaviours, all three red:

| mutation | wrong behaviour it produces | caught by |
| --- | --- | --- |
| drop `m.name = oldName12303` | the refused name stays in memory, so the card ignores another tab's saves (the pending "edit" blocks the storage listener) and the next repaint shows a name the device never took | "another tab's moment reaches this card after a refused rename" |
| drop the early `return` | the rollback happens, then the card says "Moment renamed" over a write it just refused - the success note queues behind the refusal note, so it lands seconds later | "no note claims the moment was renamed" |
| roll back to the new name (the base behaviour) | the row shows a name the store refused, from the first paint | "the row shows the name that is still stored" |

The first mutation is the reason this guard waits seven seconds and reads another tab's save: with the rollback dropped, the row
still reads "intro" at the moment of the refusal, because nothing repaints it. The lie is in memory, and it shows later. A guard
that only read the row would call that mutation green.

Three assertions are premises rather than behaviour: the store-holds-"intro" line proves the write was really refused, the
prompt-answered line proves the flow ran, and the "Could not save" line is said by `marksSave` through `storageWarn`, which this
round does not touch - it guards 7429, not this round, and it is here so a later fix cannot swallow the sentence.

### Fixture gap, for other lanes

`tests/fake-saved-video.cjs` drives seeks but not the app's clock. Its interval reports `playerState: 1` with `currentTime`
frozen at the last `seekTo`, so the app's own clock never advances and the app never sees the video reach its end. A moment saved
through it lands at 0:00, whatever the seek slider says, and adding a moment through it does not even reach the name prompt. It is
the right instrument for a known duration and a seek, and the wrong one for anything that needs the clock to move or an ended
state. Its header now says so, in the file itself.

## Round 12411 - a refused moment write keeps the list on the device

Round 12303 asked the rename whether it put its change back on a refusal. This is the same question asked of the two moment
writers left: adding a moment and deleting one.

Measured with `vp-marks.v1` refusing every write:

- adding a moment drew the row anyway - "▶ 0:00 · first" in the list while `vp-marks.v1` was still `null`, so a moment the
  device never held sat there until the next load took it away;
- deleting a moment took the row away while the store still held it, so a moment that does exist looked deleted. Round 11521
  had already given this path the refusal sentence, but the row was gone before the sentence arrived.

Both writes now read `marksSave()`'s answer before anything is repainted: the added moment is taken back off the list (and an
emptied list is left behind only if the video had no moments), the deleted moment's list goes back, and neither repaints on a
refusal because the row is already painted with what the device holds. The sentences are the app's own - `storageWarn` from
`marksSave` for the add, 11521's "Could not save. Device storage may be full." for the delete.

With this round all five moment writers read their write: clear (9816), shift (11329), rename (12303), add and delete here.

Red first: on the bundle without this round the guard fails at "a refused add leaves no moment in the list", reading the row the
device refused.

### What the guard catches

| mutation | wrong behaviour it produces | caught by |
| --- | --- | --- |
| drop the add rollback (`arr.pop()` and the empty-list cleanup) | a moment the device refused stays in the list | "a refused add leaves no moment in the list" and the row count |
| drop the delete rollback (`marks[vid] = arr`) | the refused delete lands on the next save - the moment the device still held is written away by the next successful write - while the row stays as it was, so nothing shows it at the time | "the moment the delete was refused for is still stored after the next save" |
| repaint before the rollback (the base order) | the same two lies, from the first paint | the same two assertions |

The delete row is why the guard keeps writing after the refusal: with the rollback dropped the row still shows the moment,
because nothing repaints it - the lie is in memory, and the next successful save carries the deletion to the device. A guard that
stopped at the row would have called that mutation green.

That is twice in a row. 12303's first guard read the row and let both of its mutations pass; this guard did the same before I rebuilt
it. The pattern is the useful part: in the moments card a refused write leaves its lie in memory, not on the screen, and the screen
only shows it after one more step - another tab's save there, the next successful write here. So a guard on a refused moment write
has to take that step before it can see the lie, and a guard that stops at the row is decorative.

Two premises, not behaviour: the store checks ("the store has no such moment" / "the store still holds the moment") prove the
write really was refused, and the "Could not save" line is 11521's own sentence, which this round does not touch - it guards
11521, and it stays so a later round cannot swallow it.

### Correction to round 12303's fixture gap

12303's section says adding a moment through `tests/fake-saved-video.cjs` never reaches the name prompt. That was wrong, and
the fault was in the probe: it waited for the prompt by testing `offsetParent`, which is always null for a fixed-position
element, so a prompt that was on screen read as missing. The add path is drivable through the fixture - this round's guard drives
it twice. The rest of that gap stands: the interval reports `playerState: 1` with `currentTime` frozen at the last `seekTo`, so
the app's clock never advances and a moment saved through the fixture lands at 0:00.

## Round 12440 - a refused delete of a photo note or a voice note keeps the note

The photo note's save path reads its write (10068) and the typed note's delete reads its (9815). The two deletes in the same
Notes card - the photo note and the voice note - did not.

Measured with `vp-vphotos.v1` and `vp-vnotes.v1` refusing every write, one note seeded in each:

- tapping the photo note's delete said "Photo note deleted.", the button flipped back to "Add a photo note", and the store still
  held the photo - so a photo that is on the device looked gone, and the next load brought it back under a sentence that said it
  had been deleted;
- the voice note's delete said the same thing about a voice note the store still held, and its button flipped back to record.

Both now read the save's answer, put back the note the device holds, say the app's own refusal sentence for that note ("Could not
save the photo note - this device is out of storage." / "...the voice note..."), and claim nothing.

Red first: on the bundle without this round the guard fails at "the card still offers the photo the device holds", reading a card
that has flipped back to "Add a photo note".

### What the guard catches

| mutation | wrong behaviour it produces | caught by |
| --- | --- | --- |
| drop the photo rollback (`vphotos[curId] = prev12440p`) | the card offers to add a photo note over a photo the device still holds | "the card still offers the photo the device holds" |
| drop the voice rollback (`vnotes[curId] = prev12440v`) | the card offers to record a voice note over one the device still holds | "the card still offers the voice note the device holds" |
| drop the answer check (the base behaviour) | both of those, plus "Photo note deleted." / "Voice note deleted." said over a refused write | the same two assertions and the note checks |

The same lane now holds two shapes of the same lie, and the question that tells them apart is whether the lie shows before the
next step or after it. In the moments card (12303, 12411) the handler returns before it repaints, so the refused write leaves its lie
in memory and the screen shows it only a step later - there a row-reading guard is decorative, and the guard has to drive another
write or another tab's save. Here the paint runs after the delete, so a refused write repaints the row from a memory the write never
reached and the lie is on the screen at once - so the row is exactly what to read. Read the row when the lie shows before the next
step; drive the next step when it shows after.

Premises, not behaviour: the two store checks prove each write really was refused, and the "offers the note it holds" checks
before each tap prove the card started from the seeded note.

## Round 12450 - auto lyrics says when it could not save

The typed lyrics box has asked the store since 9332 and says "Not saved - export a backup before closing." when the device
refused. The auto path - fetch this song's lyrics from the free LRCLIB library - never asked.

Measured with `vp-lyrics.v1` refusing every write and a canned LRCLIB answer for the fixture video: the card's line read "Lyrics
found - exact timing included. (LRCLIB: Fixture Song - Band)", the lyrics box stayed empty and the store stayed `null`. The words
were announced as in hand and kept nowhere, and the only other word was the app-wide refusal note.

The fix asks the same question the typed box asks: after the write, the store's answer is what memory holds (9324 leaves the
stored value there when a write is refused), so if the lyrics this tab just wrote are gone, the card says "Not saved - export a
backup before closing." instead of "Lyrics found", the sync times are not written either, and no note claims the auto lyrics.

Red first: on the bundle without this round the guard fails at "the card does not say the lyrics were found and applied", reading
"Lyrics found - exact timing included. (LRCLIB: Fixture Song - Band)".

### What the guard catches

| mutation | wrong behaviour it produces | caught by |
| --- | --- | --- |
| drop the refusal branch (the base behaviour) | "Lyrics found - exact timing included." over lyrics the device kept nowhere | "the card does not say the lyrics were found and applied" and "the card says they were not saved" |
| keep the branch but announce the track before it | the "Auto lyrics: Fixture Song" note claims the fetch was applied when it was not - and it shows a step later, because the app-wide refusal note holds the line and this one queues behind it | "no note claims the auto lyrics were applied", which is why the guard reads the note line for ten seconds |

Premises, not behaviour: the empty-store check proves the write really was refused, and the button check proves the flow ran.
The "Not saved" sentence is the lyrics card's own, from 9332, not a new phrase.

### Three shapes of a late lie, one rule

This lane found three ways a refused write hides, and they need three different readers:

- the moments card (12303, 12411) returns before it repaints, so the lie waits in memory and shows on the next write or the next
  tab's save - the guard has to drive that step;
- the notes card (12440) paints after the delete, so the lie is on screen at once - the row is exactly what to read;
- here the false note is real but queued behind the app-wide refusal note, so it lands seconds later - the guard has to read the
  note line long enough to see it.

The rule: know when the lie appears before deciding what to read. On the screen now, after the next step, or behind another note.

## Round 12458 - auto lyrics never claims a timing the device refused

The Sync lines flow has read its write since 9818, and 12450 gave the lyrics text the same question. The timing that auto lyrics
brings with it did not.

Measured with `vp-lyr-sync.v1` refusing every write and `vp-lyrics.v1` writing fine: the card said "Lyrics found - exact timing
included. (LRCLIB: Fixture Song - Band)" while the sync store held nothing. The words were saved, so the sentence was right about
the lyrics and wrong about the timing that was promised beside them.

The fix asks the store the way 9818 and 12450 do - 9324 leaves the stored value in memory after a refused write, so the times this
tab just wrote are exactly what to compare - and on a refusal the card drops to its own "Lyrics found - tap Sync lines for exact
timing.", which is the sentence it already uses when a song comes back without timing.

Red first: on the bundle without this round the guard fails at "the card does not say the exact timing came with it".

### What the guard catches

| mutation | wrong behaviour it produces | caught by |
| --- | --- | --- |
| drop the timing branch (the base behaviour) | "exact timing included" over a sync store holding nothing | "the card does not say the exact timing came with it" and "it points at Sync lines for the timing" |

Premises, not behaviour: the words-saved check proves the auto round refused only the timing, not the lyrics, and the empty sync
store proves that write was refused.

### Found and not fixed: the half-second chips

The half-second chips have the same unread write - measured with `vp-lyr-sync.v1` refusing, the store kept the old times. I wrote
the fix and the guard for it, and then could not make the guard fail: with the fix removed the chip still raised no "Lines moved
half a second earlier." note within fourteen seconds, because the app-wide refusal note takes the line first. Rather than land a
fix whose guard only fails by accident, this round leaves the chips alone. The next lane should start by finding out where that
note goes, not by writing the same branch again.

## Round 12474 - the lyric timing chips never claim a refused write

12458 fixed auto lyrics' timing claim and left the half-second chips open with a question: with the fix removed, the chip still
raised no false note in the fourteen seconds the guard read. This round answers where that note goes.

The timeline, measured on the shipped bundle with `vp-lyr-sync.v1` refusing every write and the lines-earlier chip pressed:

- 0.2 s - "Lines moved half a second earlier."
- 1.1 s - "Could not save: browser storage is full or blocked..." takes the line
- 7.3 s - "Lines moved half a second earlier." comes back

So the chip told the person the lines moved, then that the save failed, then that they moved again, while the store kept the times
it had. The note was never lost; it was queued behind the refusal note and shown again after it, which is why a short read saw it
and a fourteen-second read that started a second late missed it - the guard had been reading the wrong moment, not the wrong thing.

The fix is the one 12458's note described: read the store, put the times back on a refusal, say the app-wide sentence once, and
claim nothing.

Red first: on the bundle without this round the guard fails at "no note claims the lines moved", reading the note at 7.3 s.

### What the guard catches

| mutation | wrong behaviour it produces | caught by |
| --- | --- | --- |
| drop the refusal branch (the base behaviour) | "Lines moved half a second earlier." over times the store never changed, said twice around the refusal note | "no note claims the lines moved" |

One mutation, and it is the base behaviour itself. The other branch of this fix - saying a sentence of its own - is not there,
because it was decorative: with it removed the guard still found "Could not save" on the line, from `vpMergeSave467`'s own warning.
Adding a second sentence for a refusal the app already names is the mistake 12303's note warned about, so the branch only puts the
times back and claims nothing.

Premises, not behaviour: the store check proves the write really was refused, and the "Could not save" line comes from the merge
helper, not from this round.

The guard reads the note line for twelve seconds on purpose: the false note arrives twice and the second arrival is the one a short
read misses. The auto-lyrics check is kept as a regression guard for 12458, not as this round's proof. It also shows the limit of
that check: it compares the times this tab wrote with what memory holds, so a refused write whose times happen to equal the ones
already stored looks saved. That is harmless - the promise "exact timing included" is true when the store already holds exactly
those times - but it is why the guard's fetched times are 2 s and 6 s while the seeded ones are 1 s and 5 s.

## Round 12489 - a refused timed-note delete keeps the note

12440 closed this hole in the photo note and the voice note: a delete that never read its write. The timestamped notes card, two
rows down the same panel, had the same hole, and its save path beside it has rolled back since round 306.

Measured with `vp-tnotes306.v1` refusing every write and one note seeded: the card said "Note deleted.", the list fell back to "No
notes on this video yet.", and the store still held the note. A note that is on the device looked gone, and the next load brought
it back under a sentence that said it had been deleted.

The fix reads `tnSave()` (which answers false, unlike the merge helper), puts the note back where it was, says the app's own
"Could not save the note - this device is out of storage.", and claims nothing.

Red first: on the bundle without this round the guard fails at "the card still shows the note the device holds", reading "No notes
on this video yet." over a store holding the note.

### What the guard catches

| mutation | wrong behaviour it produces | caught by |
| --- | --- | --- |
| drop the rollback (`a2.splice(ix, 0, n)`) | the card offers an empty list over a note the device still holds | "the card still shows the note the device holds" |
| drop the sentence (`toastFail9064`) | the note goes back silently, so the delete looks broken with no word about why | "the card says the note could not be saved" |
| the base behaviour | both, plus "Note deleted." over a refused write | the same assertions and the note check |

Unlike the moments card, the lie is on screen at once here: the delete repaints after the write, so the row is what to read. This is
the third card in this lane with the same unread delete - photo note, voice note, timed note - and the note beside the save path's
own rollback is the pattern: wherever a card reads its write on save, check the delete beside it.

## Round 12501 - the per-video tag removal reads its own write

This is the one chip in the lane that acted without reading its write and was right anyway. Removing a tag from one video emptied
it from memory, `save()` put the stored value back (9324), the card repainted with the tag still there, and `vpMergeSave467`'s
warning said the refusal. Nothing was claimed falsely - but both halves of that were other code's behaviour, and a change to either
would have made this chip the eighth case of the day without anyone touching it.

The chip now asks the device itself: it keeps the list it had, writes, reads the tag store back, and if the tag is still stored the
removal did not land - the list goes back and the app-wide sentence is said. That sentence is the one `vpMergeSave467` already uses,
so nothing new is said, and the chip no longer depends on who else is right.

### What the guard catches

The guard's red does not come from the shipped bundle, and that is the point: on the base bundle the chip happens to be right. Its
red comes from removing the behaviour the luck rests on - a `save()` that keeps this tab's value in memory after a refused write
instead of the stored one:

| bundle | save()'s merge behaviour | guard |
| --- | --- | --- |
| base | removed | RED - the card drops the video's row over a tag the store still holds |
| this round | removed | green - the chip reads the store and puts the row back |
| this round | as shipped | green |

So the property is pinned from the chip's side: if the merge helper ever stops leaving the stored value in memory, this guard stays
green because the chip no longer needs it, and the three-state table above is the evidence rather than an assumption.

Premises, not behaviour: the store check proves the write really was refused, and the pre-tap check proves the card started with the
video row showing.

## Round 12505 - a forget path for the lyric timing store

w11's Remembered videos card lists every per-video memory by reading and writing its store directly. It cannot do that for
`vp-lyr-sync.v1`: this module keeps a copy in memory and merges it on every save, so a row deleted behind its back is written
straight back by the next save - the card would show a video forgotten and the store would put it back.

This round publishes the removal path it can call, in the shape the Continue card published in 12476:

- `window.__vpLyrSyncForget(id)` deletes this video's times from memory and from the store, then reads the store's answer back
  (9324 leaves the stored value in memory after a refused write) and answers `{ gone, kept, res, had }`. A refused removal puts
  the times back in memory, so the next save does not carry a deletion the device never took.
- `window.__vpLyrSyncRestore(id, res)` puts them back for an Undo, the way `__vpResumeRestore` does.

The card is w11's; this round does not touch it.

### What the guard catches

| state or mutation | wrong behaviour it produces | caught by |
| --- | --- | --- |
| the base bundle (no path) | the card has nothing to call, so it cannot list or clear this store | "the forget path is published for the card to call", reading `undefined` |
| memory keeps the times after a removal that landed | the next save writes the forgotten video back - measured: the store read `{"othervideo1":[2,6],"dQw4w9WgXcQ":[0.5,4.5]}` after one nudge | "a later save does not write the forgotten video back" |

That second one is the whole reason this path lives in the module rather than in the card, and the guard drives a real save
after the removal rather than trusting the answer: the store is what matters, not the function's return value.

Premises, not behaviour: the store checks prove each write really was refused or taken, and the "another video's times are
untouched" check proves the removal is per video.

## Round 12517 - the review desk says one day, not one days

The desk shows a card's next interval before the person answers: `days[step]`, and step 0 is one day. The sentence had one form, so
the first card of every review read "Next review in 1 days". The Review reminders card next door has had the singular since it was
written ("in 1 day"), and round 9786 fixed the same shape in the search card's left-out clause.

The singular key reuses the plural key's own words with the numeral in place of `{n}`, so no new phrase is introduced: Hindi and
Gujarati do not inflect the word after a numeral, and the app's existing sentence already carries the numeral as a placeholder.

Red first: on the bundle without this round the guard fails at 'the first review is not announced as "1 days"'.

This is a wrong word rather than a false claim, and it is small on purpose: the desk's own answer path reads its write (rate() has
returned early on a refused write since the card was written), so there is nothing false about the schedule itself.

### Two process rules this round earned

**Run `node --check` on the new bundle inside the prep.** My first patch produced a bundle with a duplicate comma - invalid
JavaScript - and the harness reported it as "the page did not boot: Unexpected token ','", not as a failed assertion, so the run
looked like a broken fix and hung for two minutes before anyone could tell what had happened. A syntax check after the relink
turns that into a prep that exits with a line naming the problem, before a test or a landing can see the bundle.

**Let the prep exit when its patch does not apply.** The same prep's python had been failing silently: no `set -e`, so a missed
string left the bundle unchanged, the relink produced the same file twice, and the round looked like a fix that did not work. That
is the expensive half - it sends the lane looking at the app instead of at its own script. Every prep here now ends with
`[ $? -eq 0 ] || exit 1` after the patch step and `node --check` after the relink.

This is the second silent patch miss today (the 12411 landing was the first, when another lane had reworded a sentence my patch
matched exactly), so it is a pattern rather than bad luck: a patch that does not apply must fail loudly, and a bundle that does not
parse must never reach a landing.

## Round 12544 - the review desk counts the cards that remain

The desk takes its total once, when the review starts, and shows `Card {index+1} of {total}`. A card deleted from another tab is
dropped from the session as it is reached (`current()` shifts it out), but the total stayed where it was.

Measured with three due cards and the card under review deleted behind the desk's back: the desk moved to the next card (Q2) and its
own due line said "2 due now", while the progress line still read "Card 1 of 3". Two lines on the same card disagreed, and one of
them counted a card that no longer exists.

The fix takes the total from the session that remains - `index + session.length` - instead of the count from the start, so a card
deleted elsewhere takes the total down with it. The arithmetic is the same when nothing changes: after each answer `index` goes up
by one and `session` down by one.

Red first: on the bundle without this round the guard fails at "the progress line does not count the deleted card", reading
"Card 1 of 3".

One mutation, and it is the base behaviour. Premises, not behaviour: the "of 3" check proves the review started with three cards,
and the Q2 check proves the desk really moved rather than staying put.

## Round 12558 - forget everything forgets the notes, the photo and the timing too

A moment, a typed note, a timed note, a lyric timing, a photo note and a voice note on one video; "Forget the playing video",
confirmed. The toast said "Forgot everything about this video." and two of the six went.

Measured afterwards:

| store | after the forget |
| --- | --- |
| `vp-marks.v1` (moments) | empty |
| `vp-notes.v1` (typed note) | empty |
| `vp-tnotes306.v1` (timed note) | still holds the note |
| `vp-lyr-sync.v1` (lyric timing) | still holds the times |
| `vp-vphotos.v1` (photo note) | still holds the photo |
| `vp-vnotes.v1` (voice note) | still holds the recording |

The video itself stays in the queue - only its history row goes - so loading it again shows the timed note and the photo and plays the
voice note. The person was told everything about the video was gone while most of what they made was still there.

The cause is a list: the forget path clears the four per-video memory stores plus moments and the typed note, and these four were
never on it. They also cannot simply be added to that loop, because each keeps a copy in memory and merges it on save - a row deleted
behind its back is written straight back by the next save, the same hazard w11 named for the lyric timing store.

So each of the three modules now publishes its own removal, in the shape 12505 gave the lyric timing store: `__vpTnoteForget`,
`__vpVphotoForget`, `__vpVnoteForget`, each answering `{ gone, kept, res, had }`, each deciding from the store's answer rather than
from memory, and each putting the entry back when the device refuses. The forget path calls all four (the lyric timing one included)
and folds any refusal into the flag that withholds the "Forgot everything" line.

Red first: on the bundle without this round the guard fails at "nothing about the video is left in any store", listing the four that
survived.

### What the guard catches

| mutation | wrong behaviour it produces | caught by |
| --- | --- | --- |
| drop any one hook from the forget path (the base behaviour for that store) | that store keeps the video under a toast that says everything went | "nothing about the video is left in any store", naming the store |
| the hook keeps memory but not the store (the shape of a naive fix) | the store keeps it and the next save carries it on | the same assertion, which reads the stores and not memory |

Premises, not behaviour: the six-store check before the forget proves each store really held the video.

## Round 12582 - the Undo puts every store back

12558 made "Forget everything about this video" reach the timed note, the photo note, the voice note and the lyric timing. The Undo
under it did not follow: it put back the four per-video memory stores, the moments, the typed note and the history row, and said
"Everything restored." over four notes that stayed gone.

The lesson, in the words it should be kept in: **12558 removed a false claim and created a false claim of the same shape one step
later, because the Undo never followed the forget.** That is the pattern to look for - a fix that moves a promise without moving the
thing that keeps it.

This round gives each of the three removals its other half - `__vpTnoteRestore`, `__vpVphotoRestore`, `__vpVnoteRestore`, beside the
lyric timing's restore from 12505 - and the forget records what it took (`{ id, res }` per store) so the Undo can put each entry
back through the module that owns it.

Red first: on the bundle without this round the guard fails at "the Undo put every store back", listing the four that stayed empty.

### What the guard catches

| mutation | wrong behaviour it produces | caught by |
| --- | --- | --- |
| drop the restore calls from the Undo (the base behaviour) | "Everything restored." over four notes that stayed gone | "the Undo put every store back", naming all four |
| record the entry but never call the restore | the same, because the snapshot is taken and unused | the same assertion |
| make `__vpTnoteRestore` write nothing | the timed note stays gone, the other three come back | the same assertion, naming only the timed note |
| skip recording the lyric timing, forget still clears it | the timing stays gone while the toast says everything | the same assertion, naming only the lyric timing |
| `__vpVnoteRestore` writes into the photo note's map | the voice note stays gone and the photo note is overwritten | the same assertion, naming only the voice note |

One mutation is caught at the premise rather than at the Undo: removing the lyric timing from the forget list itself fails
"the forget cleared every store", because that list is the forget's list too. It is a real catch, but it proves the forget, not the
Undo, so the lyric half is proved by the fourth row instead.

Premises, not behaviour: the six-store check before the forget and the six-store check after it prove the forget really cleared
everything, so the Undo's failure cannot be mistaken for a forget that did nothing.

## Round 12688 - the notes family names the store it clears

The app keeps four kinds of note for a video: the written note, the timed note, the photo note and the voice note. Three chips act
on the written one only - Clear all notes, Copy all notes, Save all notes as text file - and the notes card they sit in shows the
other three kinds on the same screen. All three said "No notes saved yet." over a card that was at that moment listing a voice note,
and Clear all notes said "All notes cleared (1)" over three stores that still held the video.

Measured before claiming anything: a video with a timed note, a photo note and a voice note, no written note, and the chip said
"No notes saved yet." while the card's own voice notes library listed that video. With a written note as well, the chip cleared it
and said "All notes cleared (1)" while the timed, photo and voice notes stayed.

The words now name the store: "Clear all written notes", "No written notes saved yet.", "Written notes cleared". The shared empty
sentence is one key used by all three chips, so qualifying it fixes the false claim in all three at once. The Hindi uses the app's
own "लिखा हुआ नोट" (from "लिखा हुआ नोट होना चाहिए") and the Gujarati its own "લખેલી નોંધ" (from "લખેલી નોંધ હોવી જોઈએ"); no new phrase
is introduced.

The two export chips are the same family and the same false claim, so they are in this round too: "📋 Copy all notes" and "Save all
notes as text file" become "📋 Copy all written notes" and "Save all written notes as text file", with "Written notes copied" and
"Written notes saved as a text file" behind them. Without that, the honest empty sentence would sit above a button that still claimed
every note, which is a worse shape than either the old one or the fixed one.

### What the guard catches

| mutation | wrong behaviour it produces | caught by |
| --- | --- | --- |
| the empty sentence back to "No notes saved yet." (the base behaviour) | "no notes saved" over a card listing a voice note | "it does not say no notes are saved while the card lists one" |
| the chip label back to "Clear all notes" (the base behaviour) | a promise over four kinds that acts on one | "the chip names the notes it clears" |
| the success sentence back to "All notes cleared" | "all notes cleared" over three stores that still hold the video | "the clear does not claim every note when it clears one kind" |
| the chip widened to clear the voice note too | the voice note disappears without being asked for | "the voice note is still there" |
| the copy chip's label back to "Copy all notes" | a button claiming every note over a store holding the written one | "the copy chip names the notes it copies" |
| the save chip's label back to "Save all notes as text file" | the same, for the file export | "the save chip names the notes it saves" |

One mutation is not a mutation: reverting only the TR_MSG entry for the empty sentence leaves the three T() calls asking for the
new key, T() falls back to the key text, and the sentence on screen is unchanged - it passed, and that is correct, because nothing
the person sees changed. The real mutation reverts the entry and all three calls together, and that one is red.

Premises, not behaviour: the card really lists the voice note, and the timed, photo and voice notes are still in their stores after
the clear, so the sentence cannot pass by the app having nothing to say.

## The seam's record after the 12582-12688 night

### What landed from this lane

12303 refused moment rename keeps the stored name; 12411 refused moment add and delete keep the list; 12440 refused photo and voice note
deletes keep the note; 12450 and 12458 auto lyrics never claim a save or a timing it did not make; 12474 lyric timing chips never claim a
refused write; 12489 refused timed-note delete keeps the note; 12501 per-video tag removal reads its own write; 12505 the lyric timing
store gets a forget and a restore for the Remembered videos card; 12517 and 12544 the review desk's "1 day" and its remaining-card count;
12558 forget everything clears the four stores that fix added; 12582 the Undo puts those four back; 12688 the notes family names the
store it clears, export chips included.

### The lesson the seam keeps teaching

A fix that moves a promise without moving the thing that keeps it. 12558 removed a false claim and created one of the same shape one step
later, because the Undo never followed the forget. 12688 is the same shape one level out: three chips and one shared sentence speaking
for four stores while acting on one.

### Readings to keep, so the next person starts from them

- The app keeps four kinds of note per video: written (vp-notes.v1), timed (vp-tnotes306.v1), photo (vp-vphotos.v1), voice
  (vp-vnotes.v1). The notes card shows all four.
- Convention, now consistent: unqualified "notes" means the written kind; the other three are always qualified. The library's
  "Include notes: on/off" searches the written note only and is consistent with that, so it is not a defect.
- "Notes for this video 0 / 600" is the textarea's character budget, not a count of the video's notes. With a timed note and a voice note
  saved it still reads 0 / 600, and that is not a false claim.
- "Find everywhere" names four sources in its hint and reads exactly those four stores (vp-marks, vp-tnotes306, vp-notes, vp-lyrics).
  Honest, four named and four read.
- Timed notes count reads "📝 One note" for one. Moments has "1 new moment added." beside "{n} new moments added.", and 10411 fixed
  "1 moments across 1 video". Both fine, measured, no round.
- Tags across two tabs: with alpha and beta saved, a second tab that adds gamma produces alpha, beta, gamma - the add merges rather than
  overwriting. The add path is not a lost update.

### The tag question, with how to drive it

Untested: a tag removed in one tab while another tab holds it. The tags card is #tagsCard (a details element) with #tgVid, #tgIn, #tgAdd
and #tgChips; #tgList is EMPTY until the card is expanded or a video's tags are listed, so a probe must open the card first, then find the
per-video remove chip (12501's "Remove tag from ..."). page.context().newPage() gives a real second tab on the same origin and the same
localStorage - verified working. The probe: in A remove beta; in B add gamma from the tab that still holds beta in memory; read
vp-tags.v1. If beta comes back, the save wrote a stale list over the newer one and that is the round. If it stays gone, there is no round
and the seam should say so.

### Lifecycle seam, measured

Queue removal and history-row removal leave every store alone (right). "Forget everything" was the only silent orphan, fixed by 12558. A
saved lyric timing is never attached to a local file, because curId is null for local files, so the store is never keyed by one. "Find
dead videos" needs the real internet and cannot be measured in the harness; reported as unmeasurable, no defect claimed.

## Round 13172 - a landing that aborted before its sample is reported with its abort

round13097's guard drives a real landing and then asserts the landing printed its guard-sample line. When the landing cannot get that
far - on a box with no /downloads/vp/node_modules it stops with "ABORT: playwright is not loadable, so the page-load guard and the
--test files cannot run" - the guard said "the landing ran its guard sample: <tail>", which reads as a fault in the sample. At 22:22
this lane read exactly that and spent a pass hunting a sampling bug that did not exist.

The message now carries the landing's own ABORT line when there is one, and says so plainly when there is neither a sample line nor
an abort, because those are different faults and neither may hide behind the other. A knob, VP_13097_HIDE_PLAYWRIGHT, points the
inner landing at a directory with no playwright so the abort case can be driven on purpose, and the new guard runs the 13097 guard
with that knob and asserts the failure names the abort.

What this fixes is diagnosis, not behaviour. The app was never wrong here, nothing in the player changed, and the landing's abort was
correct and loudly worded; the defect was that the guard spoke over it.

### Environment fact worth recording
land.py looks for playwright in /downloads/vp/node_modules and in the fixture's node_modules. On a box where the modules live in the
repo instead, browser guards of this family abort the same way. The fix on such a box is a symlink
`/downloads/vp/node_modules -> <repo>/node_modules` plus VP_NODE_PATH set for the landing call; the symlink alone is not enough.

### What the guard catches

| mutation | wrong behaviour it produces | caught by |
| --- | --- | --- |
| the old message back ("the landing ran its guard sample: <tail>") | a landing's abort read as a fault in the sample | "and it says the landing aborted rather than blaming the sample" |
| no abort line carried at all | the reader sees a tail and no cause | "the failure carries the landing's own ABORT line" |

## Round 13222 (w9): the moments card says what it does in Hindi, not what the English words mean

The card's Hindi rows were translations of English words rather than sentences a Hindi speaker would say. Four of them were
wrong in the same way, and one was wrong about the action:

| English | it said | it says | why the old one was wrong |
| --- | --- | --- | --- |
| Loop to moment | लूप से क्षण | इस पल तक दोहराएं | "से" is from: it read as a loop *from* the moment, the opposite of the chip |
| Copy as chapters | चैप्टर की तरह कॉपी करें | अध्याय के रूप में कॉपी करें | one card named chapters two ways; the chip beside it already said अध्याय |
| Save all as text file | सब टेक्स्ट फ़ाइल में सेव करें | सब कुछ टेक्स्ट फ़ाइल में सेव करें | "सब टेक्स्ट" reads as "all text", not "everything, as a text file" |
| Saved moments | सेव किए पल | सेव किए गए पल | missing गए: "moments that were saved" |

English is unchanged and no behaviour moves - this round is the words. The guard is the sentence a person meets in both
languages, driven through the card: it asserts each label in English, switches the page to Hindi, asserts each label again, and
checks that the two chapter controls in one card name chapters with one word. Red on the base by name ("सेव किए पल" against
"सेव किए गए पल"), green after.

A note on why this is a guard and not a one-off edit: a translation is a promise about what a control does, and the loop chip's
Hindi promised the opposite. The card is driven at 390 wide and each control is scrolled into view before it is read, because
a control below the fold takes no click and reads as hidden when it is only off-screen.

## Round 13256 (w9): the Hindi word for chapters is one word, and it is the one YouTube uses

Hindi has two words for a chapter and the app used both. The chapters panel alone said अध्याय in five places and चैप्टर in
the next control down, and 21 rows in all said चैप्टर while the moments card, the shortcut sheet and the seek tooltip said
अध्याय. A person who learns the feature on one screen meets a second name for it on the next.

The word is **अध्याय**, and the reason is not the count of our own rows. YouTube's Hindi interface calls chapters अध्याय, so
that is the word the people watching this app have already seen on the screen where they learned what a chapter is. Matching
the platform beats matching the majority of our rows; if someone later wants चैप्टर, this is the weighing to argue with.

Gujarati keeps ચેપ્ટર, and not out of inertia: YouTube's own Gujarati Help calls chapters ચૅપ્ટર
(support.google.com/youtube/answer/12825599?hl=gu, read 2026-12-22 - "ચૅપ્ટર અનુસાર વીડિયો જોવા"), so the same
platform-matching argument that decided Hindi decides Gujarati the other way. The one difference worth knowing is spelling,
not naming: our row says ચેપ્ટર and the platform writes ચૅપ્ટર with the ૅ sign. That is a spelling question for whoever owns the
Gujarati rows, not a second name for the feature, and this round does not touch it.

The guard is what a person meets: it opens the chapters panel in Hindi and reads it off the page - the panel names chapters
अध्याय, does not name them a second way, and no rendered sentence on the page still says चैप्टर. It reads the panel's text, not
the bundle's source, so a comment or a variable name cannot make it fail. Red on the base with the panel quoted (it shows
अध्याय and चैप्टर in the same paragraph), green after.

## Round 13449 (w9): VP_GUARD_COST is a timeout, not a budget

`VP_GUARD_COST` reads like a budget a lane can lower to make a landing fit inside one call. It is not a budget. It is the
per-guard node timeout: the base pass runs each guard with `timeout=min(budget or GUARD_COST, left)` (land.py:3814), and the
second pass, for the guards the wall did not reach, runs them again at the same number (3852 passes no budget, so it falls
back to `GUARD_COST`). Its only other use is subtracting it from the wall estimate when a round passes `--no-guards` (2319).
The knob for fitting a call is `VP_CALL_BUDGET`.

The half that bites is what a kill means on the base pass. Line 3821 is `except subprocess.TimeoutExpired: return rel`: a guard
killed there comes back as red on the base, and `split_guard_failures` files every red-on-base guard as inherited, which is the
waived list. On the tree side a guard killed twice alone does land in `failed` and `over_budget` (4054-4060), but
`over_budget_blockers` only blocks when the landing edits that guard (3746). Put together: lowering `VP_GUARD_COST` on a round
that does not edit the slow guards kills them on the base, inherits them as if main were red, waives their own failure, and
prints a green landing that measured nothing while the log claims main was red.

So a guard killed on the base pass is not evidence that main is red, and it must not be inherited as if it were. Read a kill
as unmeasured. The over-budget block stays exactly as it is, because a check the round itself edited has to run.

Measured 2026-12-23 08:07 at tip 3e2d6c88: `git grep VP_GUARD_COST` over `scripts tests .github docs` finds only the
definition at line 648, no land log on this box names the variable, and no commit message on main does either. So no landing
is known to have run with a lowered value. That is what one box can see, not what every lane's box saw.

## The one version in the backfill with no tag

`45.8.1` at `161ddd31` carries no tag, and that is deliberate rather than a miss. Every other version in the backfill got a
signed annotated tag, 56 of them pushed in one push on 2026-12-22 at 18:10, and each reads `verified:true` at GitHub. This one
is left alone because a tag is a claim that a version shipped; writing one after the fact makes the claim retrospectively.

## Round 13475 (w9): a browser guard over its budget declares it, and the costs are kept where the next landing reads them

The sweep and a landing now agree on the kind default, 60 s for a .browser.cjs and 30 s otherwise. That closes the class w6
found, and it is worth recording what the class actually was: not slow guards, but an instrument. w6's four worst are all under
the default as it now stands - 13435 at 56.9 s here (53.94 s on w6's box), 13447 at 17.8 s, 13437 at 19.9 s, 13416 at 21.5 s -
and the sweep was killing them at five seconds. A guard killed at its budget records as nothing, which reads as a pass.

So the sweep's own document is kept as docs/guard-costs.json, and scripts/record-guard-costs.py merges a sweep into it. The
guard beside it holds the rule: a guard whose measured cost is over its effective budget has to declare a GUARD-BUDGET at or
above that cost, and a record naming a guard that no longer exists is stale and fails rather than passing quietly. A list of
names would be true today; a record plus a rule stays true while the sweep keeps refreshing it.

The first slice, browser guards 1..12 of 6321: twelve ran, twelve passed, none over its budget, slowest 56.9 s (13435). That
last number is the one to watch - it is 3.1 s under the default, so the next time that guard grows the ratchet is what says so.

6205 of the 6318 browser guards declare no GUARD-BUDGET, which is fine while the kind default covers them and is exactly why
the record matters: the declaration is only needed by the guards that outgrow the default, and without a record nobody knows
which those are.

## Four silences that read as passes, found on 2026-12-23

1. Browser suite, workflow 455061025, total_count 0: the file reads like a promise and has never executed. 6318 browser guards
   have never been run by CI, so every claim about browser coverage was about guards run by hand on a lane's box.
2. verify-tip, by contrast, is real: it first ran on a7f6dfc4 (run 51236510805, 03:19Z), the first release after 13445
   merged, and has succeeded on every release run since (3f15ac88, 11777efb, d5a9ccd1) - a dispatch survives the next merge,
   which is the whole reason the tip check moved off the cron.
3. The sweep's browser slice is the rotation a nightly needs: "browser slice 1 of 527 - guards 1..12 of 6321, next run starts
   at offset 12", with the offset kept in a cache file. Anything that wants to run browser guards on a schedule should call
   that rather than invent a sampler.
4. When a probe finds nothing, check the selector before concluding anything about the app. A probe of mine looked for the
   timed-note delete in an element called noteTimes, which is not the list; the real one is tnoteList306, and two runs went
   into a conclusion about the app that was really a conclusion about my own selector.

## Round 13507 (w9): the announcement class, measured before it was swept

The app moved a series of announcements from card lines to toasts, one sentence at a time, so guards that read the sentence
off a card element have been reading a place the app no longer writes. 61 guards reference plMsg. 27 of them assert a sentence
that also exists among the app's 842 toast string literals - and that overlap is where a sweep would have gone wrong.

Seventeen of those 27 are right and must not be touched: the app still writes "Could not save: browser storage is full or
blocked. Your latest changes may be lost - export a backup." into plMsg. It is one of only two writes into that element, so a
guard reading either the card line or the toast for that sentence is reading a place the app really speaks.

The rest: one sentence moved to a toast (the shuffle, re-pinned in 13490), one the app stopped saying (the park, re-pinned
here), one stale control label (round10177 presses "Sort A-Z"; the chip says "Sort A to Z" since round 12503), and eight guards
that already read the toast. So the class is two guards, and the measurement is what kept the other seventeen working.

## Round 13551 (w9): a sandbox without a timer turns a success into an error and a guard into a false accusation

round8873's static half slices `qNext` out of the page and drives it in a `vm` sandbox. It had been measuring nothing for
three reasons, and the third is the one worth carrying: the queue's success path appends a hidden frame with `setTimeout`,
and a `vm` context has no timer, so that handler threw, the row took the error path instead of the done path, and the drain
never saw a finished row. The guard read `alerts: []` and blamed the batch policy for its own sandbox.

Any source-shape guard that evaluates a slice with a `setTimeout`, `setInterval`, `queueMicrotask` or `requestAnimationFrame`
in it will hit this: the failure looks like the behaviour under test, not like a missing global. Stub the timers, then read
the assertion.

Two other rules from the same afternoon, both paid for twice:

- The run list is a lead, the tip's file is the truth. Two reds I started on were already green by the time I opened them
  (round536, round524-bin-writeback), because another lane had landed the fix minutes earlier. Run the guard on the fetched
  tip before taking a red off any list.
- A round that commits `rounds/NUMBERS.md` conflicts about every forty seconds while the fleet is landing. Fetch immediately
  before the launch and pass `--contends`; with that, a landing took one attempt instead of five.

## Round 13671 (w9): the note's 600 limit, and three ways a round of mine died before the commit

The written note has one limit, 600 characters, and it is the product's own number in four places: the box's maxlength, the
notes import (`slice(0, 600)`), the backup restore (`data.note.slice(0, 600)`), and the checklist refusal ("Task is too long
for this note"). Round 12942 made the box show only what the store keeps, so a note longer than the limit - which only a
store written before the limit can hold - was shown cut with an empty status line, and the first keystroke saved 600 back
over it. 13671 keeps that note whole while it is only being read, says the limit and what an edit will do, and cuts it with a
sentence at the moment of the first edit rather than under "Note saved".

Three instrument lessons, each paid for once tonight and worth carrying:

- **Setting `.value` and dispatching `input` is not typing.** A probe that did that measured 700 characters stored under
  "700 / 600" and I reported a data-loss path; a real keyboard stops at maxlength, and the store held 600. maxlength is
  exactly the property a programmatic assignment walks around, so a probe about a limit must type.
- **A previous attempt's untracked bundle sits beside the tracked one.** After a relink, `app-1.NEW.js` is untracked and
  `app-1.OLD.js` is still in the index until the commit lands, so `ls app-1.*.js` in a prep finds two and the patch is
  ambiguous. Take the bundle from `git ls-files app-1.*.js`.
- **A prep that prints a module path without writing the module** is a landing that dies at the gate with "the patch module
  declares a whole-file hash this tree does not have". The prep must run `mkpatch.py` on the base it just applied to, and
  the file list it prints must be the one mkpatch was given.

Also: a new `T()` sentence fails the gate's own static check (`tests/round373-trcoverage.test.cjs`) until it has a Hindi and
a Gujarati row. Two sentences cost one full gate cycle tonight; write the rows with the sentence.

Still open on this seam: the export/import round trip at exactly 600 needs its own guard file. A second seeded note in the
same tab is not reliable - the textarea is handed back the previous case's text across a reload and across a new URL, with
sessionStorage cleared, so an assertion built that way reads the wrong note. One case per file, fresh context.

## Round 13728 (w9): the lyric line that lights up, measured at last

Round 13715 recorded the gap in its own header: line sync is keyed on a saved video by design, and the harness had the
timeline without the id (a file from the device) and the id without a timeline (the embed fixture, whose clock never
moved). The gap closes by building the state a person has rather than by writing into the app: a fixture on the embed
route that reports a duration and a clock the test moves, through the same postMessage path the real player uses, so
the app's own handler is what moves `curTime`; the saved video id comes from the link box; the words sit in the store.

Measured with the fixture's clock set before each tap. Four taps at 2, 12.4, 25.6 and 33 stored exactly
`[2, 12.4, 25.6, 33]` - the stamp is `Math.round(curTime * 10) / 10` of where the video was, so a tap lands on the tenth
of a second it happened. The overlay took its synced dress, each line carried its own `data-t`, and the lit line was
line one at 3s and 12s, line two at 13s, line three at 26s and line four at 40s. After a page reload with the video
opened again from the store, the same times were there and the same lines lit at 13s and 26s. The sync is right, on the
line and after a reload; the guard is `round13728-a-saved-lyric-line-lands-on-its-moment.browser.cjs`.

Red-first, named mutation: with the tick's comparison moved from `curTime >= syncA[si] - 0.15` to `+ 12`, the guard
failed at 13s ("line one" lit where line two was due), so the guard measures the tick and not its own scaffolding.

Two things this pass saw and did not take:

- **Before the first line's moment, the first line is lit.** At 1s, with line one stamped at 2, the overlay shows line
  one in the current-line dress. `idx` starts at 0, so this lasts until the first stamp, and there is nothing earlier
  to show - recorded as it stands, not claimed as wrong.
- **An unfinished sync is dropped with no word when the video changes.** The times are written only when the last line
  is stamped; Cancel says "Sync cancelled.", but `renderLyrics` calls the stop silently when the video changes. A
  person who stamps six of ten lines and then opens another video loses those taps with nothing said. The next round
  in this lane, if the parent wants it.
## Round 13730 (w9): a half-finished sync says what it dropped, and that the taps are gone

Round 13728 measured the sync and saw this beside it: the times live in the sync bar and reach `vp-lyr-sync.v1` in one
write at the last stamp, so a video opened mid-sync discards them. Measured on that state with ten lines and six stamps:
the bar closed, the store stayed empty, and no sentence anywhere said so - the six taps were gone in silence, which is
the family that costs a person work they cannot get back.

The card now says it at the moment of the drop, with the count read from the bar's own state, and it says the taps are
gone rather than implying they wait somewhere: the app has no draft to return to, so a sentence that suggested one
would be false. The guard is `round13730-an-unfinished-sync-says-what-it-dropped.browser.cjs` - six of ten stamped, a
second video opened, and it asserts the bar closed, the store empty, the second video unsynced with its own lines, and
one sentence naming 6 of 10 and saying "gone". Red-first: with the toast line removed the guard failed on the empty
sentence list.

Not taken: keeping the partial stamps against the video they belong to. `lyrSyncValid` wants one time per line, so a
partial array would sit inert in the store until a resume UI existed; that is a bigger round and the sentence is honest
without it.
## Round 13740 (w9): the cleared-recently chip reads its age from the clock

The chip a person sees right after clearing a list said how long ago the clear happened, and it was painted once. Measured
with the device clock moved while the page stayed open: "Cleared recently: Restore History (1 video · just now)" still read
"just now" at +20 minutes, still at +3h20m, and still after ten minutes with the tab hidden and brought back. The age had no
refresh path, so the one sentence a person reads exactly where they look after clearing was false within a minute.

The age is read from the stored clear time now, through one helper used by both the first paint and the refresh, and it is
refreshed two ways: a 60-second interval for a tab that simply stays open, and a `visibilitychange` repaint for the tab that
was away. Only the chip's text is rewritten, so a chip being tapped keeps its place. The guard is
`round13740-the-cleared-recently-chip-says-how-long-ago.browser.cjs`: clear, mark the chip node, go away twenty minutes and
come back (reads "20 minutes ago", same node), then three more hours with the tab open (reads "3 hours ago" off the tick).
Red-first: with the interval and the listener removed the guard failed at "just now" where twenty minutes was due.

The rest of the family is its own round, and it is not measured here: "played today/yesterday/{n} days ago" on playlist rows,
"Last backup: 2 days ago." (measured: still "2 days ago" 26 hours later, so it is wrong across a day boundary), "Oldest
parked · today", library "Added today", the round-12916 deadline row, "Next review in {n} days", history-on-this-day
"N weeks/months ago", "Reminder hidden until tomorrow" and "Today: under a minute". The sleep timer readout is the model:
"Pauses in 29:59 (12:08 AM)" was "Pauses in 24:56 (12:08 AM)" five shimmed minutes later, so it is live.

What this round could not drive, said rather than implied: the playlist rows need a playlist played through, the
review/deadline rows need spaced-repetition state the harness cannot build, and the hidden-tab case is a proxy - the
visibility flag and the event are fired by the test, not by a real backgrounded browser.
## Round 13763 (w9): the age sentences read the clock again when the tab comes back

The day-granularity sentences read the clock once, when they were painted. Measured with the device clock moved while the
page stayed open: "Last backup: today." still read today after twenty-six hours, and so did "Oldest parked ... today" and
a playlist row's "played today". The case that meets this is ordinary - the app left open overnight, or a tab hidden
across midnight and brought back.

One registry now repaints them: a minute tick for a tab that stays open, and a repaint on `visibilitychange` when the tab
comes back. The three sentences that were cheap to repaint in place are registered - the parked line, the backup line, and
the playlist rows' "played ..." (the row's stamp is kept on the element so the label can be rebuilt without touching the
list). The guard is `round13763-the-age-sentences-read-the-clock-again.browser.cjs`: it seeds a backup, a playlist and two
parked videos from earlier today, hides the tab, moves the clock twenty-six hours, shows it, and asserts all three now say
yesterday; it also reads the sleep countdown twice two seconds apart, so the live per-second sentences are shown to stay
live. Red-first: with the tick and the visibility repaint removed the guard failed at "today" where yesterday was due.

Two instrument notes from this round, both paid for here:

- **A `Date.now` shim is not a clock.** `vpDayDiff8777` and the sentences built on it go through `new Date()`, so a guard
  that only overrides `Date.now` measures the real day boundary and passes or fails by the hour it runs. The guard replaces
  the Date constructor, keeping parse, UTC and the prototype.
- **A repaint pushed from another scope fails silently.** The backup repaint was registered lazily with
  `typeof bkRender === "function"` from a block in a different bundle section, where that name is not in scope; the entry
  ran, threw nothing, and did nothing. It is registered beside `bkRender` itself now. A guard that reads the sentence is
  what caught it - the entry's own try/catch never would.

What this round could not drive, said rather than implied: the library rows' "Added ..." age is left out on purpose
(rebuilding a list on a tick would move rows under a person's finger), the round-12916 deadline row and "Next review in
{n} days" need spaced-repetition state this harness cannot build, and the hidden-tab case is a proxy - the test fires the
visibility flag and the event itself.

Parked, not landed: no app round goes to main untagged while the version path is being closed, so this round waits for
that fix and then lands in this lane's slot.

One more lesson, paid for at 01:33 on this round's second attempt: a landing that dies leaves its allocated version in the
tree, and the next attempt then aborts with "package.json in this tree says 62.8.0 and its base carries 62.3.0 ... a merge
whose version equals its base's can never be released". The fix is one line in the prep - `git checkout -- package.json`
after the reset - and the prep now prints the tree's version and HEAD's side by side before it applies, so the mismatch is
visible in the log instead of arriving as an abort. It is the same shape as the bundle snapshot from the other side: a
prep must start from its base's file every time.

Landing recipe that got furthest while the lock was contended, worth keeping until the tooling catches up: a round whose
prep script is untracked cannot be re-applied by land.py in a fresh tree (it exits 127 - the file is not there yet). The
workaround is an absolute copy outside the repo: copy the apply and prep scripts to /tmp, point the prep's python call at
the /tmp apply, pin its `cd` to the repo, and pass `--prep /tmp/prep13763.sh`. That prep gated green twice on two trees
before the lock re-point failures ended the attempts, which were tool failures rather than this round's.
## Round 13796 (w9): the review row's "in N days" reads the clock again

The first of the three sentences 13763 left out. Measured on the base with the device clock moved while the page stayed
open: a review seeded three days out read "Review 2 of 5 - in 3 days" and still read "in 3 days" twenty-six hours later,
because the count was written when the row was built and nothing repainted it.

It rides the 13763 registry now: the row keeps its id in `data-rvid13796` (only the "Coming up" rows, which carry a
count), and a painter rebuilds the text from `rv[id]` on the minute tick and when the tab comes back. Text is rewritten in
place, so the row does not move under a finger. Guard: `round13796-the-review-row-counts-days-from-the-clock.browser.cjs`
- seed three days out, read "in 3 days", hide the tab, move the clock twenty-six hours, show it, read "in 2 days" on the
same row. Red-first: with the registry push removed it stayed at "in 3 days".

Not covered, said rather than implied: a row that becomes due while the page is open has to move from "Coming up" to "Due
now", which is a list rebuild rather than a text rewrite - its own round if it matters; and the hidden-tab case is a proxy,
since the test fires the visibility flag and event itself.

Still to do from that list: the Watch later rows' "Added ..." age and the bin row's "today" plus its "N days left", both in
the 13763 shape, with the days-left number named in that round's body as its own clock-derived sentence.
## Round 13846 (w9): the Watch later row and the bin row count their days from the clock again

The other two of the three sentences 13763 left out, and they are two different clocks off one timestamp. A Watch later
row said "Added today" because the age was written when the row was built: measured with the device clock moved and the
page left open, it still said "Added today" twenty-six hours later. The bin row carries two numbers off the removal time -
"today" counting forward, "N days left" counting back from the 30 days the panel names - and both were written once, so a
row two hours old read "today - 30 days left" a day later, with a day of its thirty gone.

Both ride the 13763 registry now, the text rewritten in place so no row moves under a finger: the Watch later row keeps
its saved time in `data-lts13846`, and the bin row's two sentences are their own spans carrying the removal time and the
window the panel names (`data-bat13846`, `data-bkeep13846`), so the deadline cannot drift from the constant the load
filter drops rows by. Guard: `round13846-the-watch-later-and-bin-rows-count-days-from-the-clock.browser.cjs` - seed a
row saved a minute ago and two bin rows (28 days and two hours old), read "Added today" / "2 days left" / "today", hide
the tab, move the clock twenty-six hours, show it, read "Added yesterday" / "1 day left" / "yesterday". Red-first: with
the two registry pushes removed, the three sentences stayed where they were.

Not covered, said rather than implied: a bin row whose deadline passes while the page is open is dropped by the load
filter, and a repaint is not a re-read - that would need the list rebuilt; and the hidden-tab case is a proxy, since the
test fires the visibility flag and event itself.
## Round 13850 (w9): a review row that comes due moves to Due now, and the list is not rebuilt around it

The last of the family 13763 left out, and a different shape: the three rounds before this one rewrote a sentence in
place, this one moves a row between two lists. The review card builds "Due now" and "Coming up" once, when it is
painted, so a row whose deadline passed while the page stayed open kept sitting under "Coming up" with no Play button -
and it never said "in 0 days", because daysTo clamps at one, so a due row claimed it had a day left.

The tick re-reads each row's deadline now and rebuilds only the row whose side changed, putting it at the top of the
list it belongs to and dropping the "Nothing is due" line when one arrives. Every other row keeps its node. The guard
checks exactly that: it marks the untouched row on the DOM node itself, and after the move it requires the same node, the
same text, and the moved row carrying Play and no days left. Red-first: with the registry push removed the row stayed
under "Coming up" with no Play.

Not covered: a row leaving "Due now" (only "Reviewed" does that, and it repaints the whole card already), and a real
backgrounded browser.
## Round 13862 (w9): the review card says a refused write instead of leaving its old claim standing

Round 9330 taught both review sentences to ask the store before they speak, and that half holds: a refused write puts
the row back to the step the device holds. What it did not do is take back the sentence already on the card. So the
sequence a person meets is: press "Reviewed", the write lands, "Next review in 7 days." appears; a week later the row is
due again, press "Reviewed" and the device refuses the write - the row correctly goes back to "Review 3 of 5" and the
line beside it still says "Next review in 7 days." while the row sits due. The claim outlived the state it described.

The card says what happened now, in the sentence the app already uses for a refused write ("Could not save. Device
storage may be full.", round 9992's sentence, already translated), on all three presses that make a claim: "Reviewed",
the press that finishes the series, and "Add for review". The guard drives the first and the third: a refused add, then a
step that lands and claims seven days, then a week on and a refused step, and it requires the old claim to be gone and
the store to be untouched. Red-first: on the base the refused add says nothing at all, and the refused step leaves
"Next review in 7 days." standing.

Not covered: a refused write on the series-finishing press (same edit, one line, not driven here), and a real full
device: the refusal is a Storage.setItem that throws, which is the shape a full device takes.
## Round 13891 (w9): the picks card's "Parked N days ago" reason reads the clock again

Measured on the base with the device clock moved while the page stayed open: two videos parked five and three days ago
read "Parked 5 days ago" and "Parked 3 days ago", and twenty-six hours later, after the tab was hidden and shown again,
they read exactly the same. The reason is written when the card is painted and nothing repaints it - the same shape as the
age sentences in 13763, 13846 and 13796, on a card none of them covered.

The card rebuilds its list when it is opened, so this only bites a tab left open. The tick rewrites the reason in place
now: each parked reason carries the parked time in `data-pkts13891` and a painter on the 13763 registry rebuilds the
sentence from it, so no row moves under a finger. Guard:
`round13891-the-picks-reason-reads-the-clock.browser.cjs` - two parked rows, "5 days" and "3 days", hide the tab, move
the clock twenty-six hours, show it, read "6 days" and "4 days" on the same rows. Red-first: with the registry push
removed they stayed at five and three.

Not covered, said rather than implied: the other two reasons ("Rated N stars, not played lately", "You started this but
never finished") carry no clock - they are fixed phrases - and the list is still rebuilt when the card is opened, which is
the card's own design rather than a staleness.

## Round 13902 (w9): the note is lifted only for a control it can see

`--vp-cap-h` is the note's lift above whatever stands in its strip. It had two faults, both from round 11617: the strip was
measured against `window.innerHeight`, the layout viewport, which does not shrink when the keyboard opens, so a control
behind the keyboard still lifted the note - on 390x844 with a 420 px keyboard, 365 px to y -16 with its top off the screen -
and the lift was only recomputed when a note was composed or its show class flipped, so it outlived the state that caused
it: bottom 461 in an 844 px viewport with the keyboard closed.

What is in the tree now: `vis13902 = max(0, vh - __vpKbPx7541)` bounds both strip tests (the caption bar and Load video),
and a visualViewport resize/scroll listener beside `subCapVar9226` re-runs it when the keyboard height changes. It is
registered from app-5, after app-1's `kbFit7541`, so it reads the height that is already in force; and it re-runs only when
the height actually changed, so a viewport scroll that moves neither does not pay for a layout read.

Guard: `tests/round13902-the-note-clears-what-it-can-see.browser.cjs`. Three states, each with its premise asserted, so a
state that stops exercising the lift is a named failure: keyboard open (wholly on screen, above the keyboard, with Load
video behind it), keyboard closed with the same note still up (back at the bottom edge), and 320x568 with the button in the
strip (still clear of it - 11617's promise). The older `tests/round3332-toast-above-keyboard.browser.cjs` measures the
first two of those without stating either premise; it goes green with this change rather than being rewritten.

Not measured, said rather than implied: a note whose own height changes while the keyboard is open (a second line arriving
in the same note) still only recomputes on the keyboard, the show-class flip or a page resize, which are the three owners
that exist. And the note-room ceiling still uses the 48 px fallback when a note is not yet shown, so a very tall note in a
very short picture can still be capped to the top edge - round 9275's territory, untouched here.

## Round 13924 (w9): the caption-bar note guard paints its note before it measures it

`tests/round9273-the-note-never-sits-on-the-caption-bar.browser.cjs` was red on main with "the note really did move
(18px)". It was the guard's blindness, not the app's lift. round538-harness runs every round twice, and the second pass -
a coarse pointer at 320 wide - boots with the app's landing stage up (`html.vp-land-on vp-land-lp`). index.html:14143 has
`html.vp-land-on #vpToast{display:none!important}`, so `#vpToast` kept its `show` class with `display:none` and a 0x0 box.
The overlap test and the "still on screen" assertion both hold on a 0x0 box, so four viewports and the 200% phase passed
on a note that was never painted; only the last assertion caught anything, and it blamed the app.

What the guard does now: it ends the landing stage the way a person does - the app's own exit chip, `#landExit7578`, which
`enter()` appends and `leave()` removes - and it ends it BEFORE scrolling the frame into view, because `leave()` restores
the scroll position the stage saved: measured, clicking the chip after the scroll put the caption bar at y 3521 in a 600px
viewport and the note "clear" of it for no reason. Before any overlap is asserted, every phase requires the note to be
painted: computed display is not none, `offsetWidth > 0`, `offsetHeight > 0`, with a named failure otherwise.

Red-first: with the two `leaveLanding` calls removed, the coarse pass fails on "320x160: the note is painted (display none,
box [0,0], landing stage true)". Green with them in place, both passes, and the app was never touched.

a phase that paints nothing measures nothing; a 0x0 box passes every overlap test.

## Round 13966 (w9): a refused read is not an empty store - the notes, moments and lyrics cards say which

w3 measured this shape in the shelf: when the browser blocks a read, the reader answers `{}` and the card says
"No suggestions yet". The three cards in this lane had the same hole, measured on 2026-12-24 at 390x844 with one key's
`Storage.prototype.getItem` throwing `SecurityError`:

- `vp-marks.v1` refused -> `#markList` still said "No moments saved for this video yet.", word for word what an empty
  store says, so a person whose storage the browser blocked was told they had saved nothing.
- `vp-notes.v1` refused -> `#noteStatus` empty, `#noteCount` "0 / 600", the box empty.
- `vp-lyrics.v1` refused -> `#lyricsStatus` empty, `#lyricsCount` "0 / 4000", the box empty.

Each reader now records a storage refusal where it reads (the notes load, both marks loads, the lyrics load) and each
card paints the sentence the export path already owns - "Could not read this video's saved items - the browser is
blocking this device's storage." - instead of its empty-state sentence. The empty sentence stays for a store that really
is empty, and a damaged store keeps the corrupt-store notice it already had: the flag is set only for `SecurityError` and
`QuotaExceededError`, not for a parse failure. The sentence's Hindi and Gujarati rows already existed in the bundle, so
this round adds no translation rows.

Guard: `tests/round13966-a-refused-read-is-not-an-empty-store.browser.cjs`, three states per surface - data (the row,
the note and the line are painted), empty (the empty-state sentence and no refusal sentence), refused (the refusal
sentence and NOT the empty-state sentence). Red-first: on the tree before this round the refused phase fails on all
three surfaces; with the three flag assignments removed again it fails the same way. A phase that paints nothing is a
named failure here, because this file's subject is an answer given about nothing.

## Round 14010 (w9): the backup names the store it could not read, and never calls a dropped store saved

The export line counts what it carried: "Moments included: 1. Notes included: 1. Lyrics included: 1." Round 11327 added
the unreadable-store counter to the loop over `VP_RAW_KEYS`, but these three stores are written from in-memory maps whose
loaders run outside that loop, so a refused read of one was dropped from the file while the line still said "Backup
saved". Measured on `0ef0c57269` at 390x844, clicking `#libExport`:

- normal -> "Backup saved (0 queued, 0 favourites, 0 playlists). History included: 1. Watch stats included. Moments
  included: 1. Notes included: 1. Lyrics included: 1."
- `vp-notes.v1` refused -> the same line with "Notes included" gone and no word about a refusal
- `vp-marks.v1` refused -> "Moments included" gone the same way
- `vp-lyrics.v1` refused -> "Lyrics included" gone the same way

`vpBuildBackup282` now counts those three refusals into `expUnreadableNEXT` before it sets `data.unreadable`, so the line
says "1 saved store could not be read and is not in this file." - the sentence round 11327 already added, Hindi and
Gujarati rows included - and still names the two stores that did read. A refused store is counted even when it may have
been empty: the app cannot know, and saying "saved" over a store it never read is the one lie a backup cannot afford.

Guard: `tests/round14010-the-backup-names-the-store-it-could-not-read.browser.cjs` - a healthy phase plus one refused
phase per store, each asserting the line names every store it carried, says the unreadable sentence, and does not name
the store it could not read. Red-first: with the three counter lines removed the guard fails on all three refused phases.
A phase that paints nothing is a named failure here: a line that never rendered cannot be evidence about what it said.

## Round 14028 (w9): a restore that could not write the notes or moments says so

The export side was closed in round 14010. The import side had the same hole: the notes and moments merges roll a refused
save back so the result line cannot count rows that never landed (rounds 10013 and 10413), but the rollback was silent, so
a restore that lost the notes read exactly like a backup that carried none. Measured on `031ff059` at 390x844, importing
a backup with a note, a moment and a lyric line while one store's `localStorage.setItem` threw `SecurityError`:

- `vp-notes.v1` refused -> "Imported 0 queued, 0 favourites and 0 playlists. Moments restored: 1." and the note was gone
- `vp-marks.v1` refused -> "Imported 0 queued, 0 favourites and 0 playlists. Notes restored: 1." and the moment was gone

Both rollbacks now increment `impStoreRefused14028`, and the result line adds the sentence round 11290 already owns for a
store the browser refused to write - "Could not store the saved rows from that file - the browser refused the save. Free
some space or allow storage for this site, then import again." - while still naming the store that did land. The count
stays what landed: the rollback still drops it, so nothing is claimed that was not written.

The lyrics merge takes the same rollback. This round does not claim it: driving its refusal produced no line at all in
three attempts, so there is no measured difference to guard and it is left for a round that can produce one.

Guard: `tests/round14028-a-restore-that-could-not-write-says-so.browser.cjs` - a healthy phase plus one refused phase per
store (notes, moments). Each phase builds its premise: the backup the file imports is checked to carry all three stores,
and a refused phase that finds the store still holding data is a named failure, so a refusal that did not happen cannot
pass as one. Red-first: with the two increments removed, both refused phases fail ("the line says nothing about a store it
could not write").

## Round 14039 (w9): the restore does not count the lyrics when the browser refused to write them

Round 14028 gave the notes and moments rollbacks a voice. The lyrics rollback could not fire, and the reason is a shared
helper: `lyricsSave()` returns true unless something throws, and `vpMergeSave467` - the helper it calls - catches the
refused write and returns the value the store already held (round 9324's rule, and a good one for the store). Measured on
`84872a75` at 390x844, importing a backup with one lyric line while `vp-lyrics.v1` refused:

- before: "Imported 0 queued, 0 favourites and 0 playlists. One more kind of saved data restored." over an empty store
- after: "Imported 0 queued, 0 favourites and 0 playlists. Could not store the saved rows from that file - the browser
  refused the save. Free some space or allow storage for this site, then import again." and no kind counted

`window.__vpLyricsHeld14039` reads the store back and answers whether every row the map holds is on the device; the import
rolls back and increments `impStoreRefused14028` when it is not. The helper sits beside `lyricsSave`, not inside the import
block, because round 13807 runs that block in a `vm` with no `localStorage` and no `window` - the first shape of this fix
turned that guard red and the landing refused it. The `typeof window` test in the block keeps the isolated run working.

Guard: `tests/round14039-the-restore-does-not-count-lyrics-it-could-not-write.browser.cjs` - healthy (the kind is counted,
the line is in the store, no refusal claimed) and lyrics refused (the store is empty as the premise, the line says the
browser refused, and the kind is not counted). Red-first: with the helper made to answer true always, the refused phase
fails both assertions.

## Round 14065 (w9): the refused-store sentence is said once, however many stores refused

Round 11290 gave the raw-key stores a sentence for a refused write and round 14028 gave the notes and moments the same
sentence. Both clauses fired independently, so a restore where a raw-key store and the notes both refused printed the
200-character sentence twice. Measured on `44ade791` at 390x844 with `vp-favsort.v1` and `vp-notes.v1` refusing:

- before: "... Could not store the saved rows from that file - the browser refused the save. Free some space or allow
  storage for this site, then import again. Could not store the saved rows from that file - the browser refused the save.
  Free some space or allow storage for this site, then import again. Settings restored. Reloading to apply..."
- after: the sentence once, and the stores that did land are still named

Both counters stay, because each still says which stores refused; one clause now reads both.

Guard: `tests/round14065-the-refused-store-sentence-is-said-once.browser.cjs` - healthy (no sentence, the note named),
notes only (one sentence, the note not named), raw only (one sentence, the note still named), and notes and raw (one
sentence, not two). Each phase asserts its premise: the note store empty after the refusal, the raw key absent, and a
phase whose store still holds data is a named failure. Red-first: with the two clauses restored, the both-refused phase
fails with "the sentence appears 2 times".

## Round 14084 (w9): the Search box opens on a first visit, and a real dialog still blocks it

This started as the two finder rows round 9164 asked for (`offlineFixNow342`, `offlineStaleDismiss13266`) and turned into
the reason no finder row can be reached on a fresh device. The palette refuses to open while any element with
`aria-modal=true` is visible - a rule written for a closed saved-frame dialog left in the DOM. `#lp360`, the language card
on a first visit, is an inline div that carries `aria-modal`, sits below the fold, and stays until a language is picked.

Measured at 390x844 on `727b67658a`:

- `#palBtn` clicked -> focus stays on the button, `#vpPal` never appears
- the same click after `#lp360`'s `aria-modal` is cleared -> the palette opens with `#vpPalIn` focused

The check now asks for an open `dialog[aria-modal=true]`, so a real modal still keeps Search shut and the language card
no longer does. The two finder rows are not in this round: they are the next one, and they can be driven now that the
palette opens.

Guard: `tests/round14084-the-search-box-opens-on-a-first-visit.browser.cjs` - first visit (the card is present, below the
fold, aria-modal=true as the premise, and the Search chip opens a focused palette) and dialog open (a real open dialog
still keeps it shut, with the dialog's own state asserted as the premise). Red-first: with the old check back, the first
visit fails with "the Search chip did nothing while the language card was on the page".

## Round 14104 (w9): the finder reaches the two offline chips, in their own words

Round 9164 named `#offlineFixNow342` and `#offlineStaleDismiss13266` as controls the finder cannot reach. Both exist at
load and are hidden: the repair chip is created for an incomplete copy, the dismiss chip appears when the check says the
copy is old (a week-old copy, or a deployed build newer than the running one - round 13358 asks the worker). A row that
scrolled to them would land on nothing.

Two palette rows now name them, and the finder's existing hidden-destination answer says when each appears, in that chip's
words:

- `#offlineFixNow342` - "Repair the offline copy" / "This chip appears when a check finds the saved copy incomplete - it
  opens the repair and starts it."
- `#offlineStaleDismiss13266` - "Dismiss the old-copy offer" / "This chip appears when the check says this copy is old -
  it silences that offer for this build."

Hindi and Gujarati rows ride with the sentences. The palette could not even be opened before round 14084 (the language
card carried `aria-modal`), which is why this round waited for it.

Landing lesson, recorded here because it cost three refusals on this round: the landing writes its own version into
`package.json` **after** the prep runs inside the lock, so the lane must not declare that file as a whole-file copy.
A prep that appends `BASEFILE_99 = "package.json <sha256 of $BASE:package.json>"` pins whatever base the prep happened
to see; when another round moved the base under the waiting lock (79.8.0 -> 79.9.0 here) the gate aborted with "the copy
it carries drops a line no patch script accounts for: '"version": "79.9.0"'". Leave `package.json` out of the patch
module and let the landing write the version bytes itself - the tag and the file then match by construction.

Guard: `tests/round14104-the-finder-reaches-the-offline-chips.browser.cjs` - repair chip (hidden at load as the premise,
row present, pick answers that chip's own sentence), dismiss chip (the same), and a visible control (its row still runs,
and is not answered with a when-it-appears line; on its own page, because the app keeps a toast queue). Red-first: with
both branches removed, each pick falls back to "This one shows up only when it can be used."

## Round 14161 (w9): the calendar plan line says there is nothing to schedule

The calendar card's plan line counted the list it would save: with the queue empty it read
`0 videos - Blocks out 1 hr 0 min - length not known, one hour is used`. Nothing was scheduled - the Save button refuses an
empty list with "Nothing in that list to schedule." - so the line promised an hour's block for a list it had already
decided not to save, and "0 videos" is not how this app says zero anywhere else ("No videos in this list", "Nothing in
Watch later yet").

The line now says the button's own sentence, which already carries its Hindi and Gujarati rows, on both sources (Queue and
Watch later). Guard: `tests/round14161-the-calendar-line-says-there-is-nothing-to-schedule.browser.cjs` drives the line on
an empty queue, the line on an empty Watch later, and the button's refusal on its own page, and asserts all three are the
same words.

## Round 14177 (w9): the moments and notes time seam, measured

Four things were measured on 2026-12-25 against `tests/fake-player-iframe.cjs`, which reports the time it is told and records
what the app sends.

The marker follows the player's report: with the player at 42, 60 and 5 s, "add current time" wrote `[0:42]`, `[1:00]` and
`[0:06]`. The marker matches `vp-notes.v1` and comes back after a reload with the same video loaded again (the note is keyed
by video, so a reload without the video shows an empty box and that is not a lie). A moment saved at 4 s stores
`{"t":4,"name":"0:04"}` in `vp-marks.v1`, and clicking its row from 100 s sends `seekTo [4,true]`.

One thing that looks like a lie and is not: the app takes `curTime` from each `infoDelivery` and runs it forward between
reports, so with the player silent for a few seconds a marker names a second the player never reported (`[0:45]` after a
report of 42, `[0:04]` after a stalled report of 42). A real player reports every few hundred milliseconds, so that gap is
the harness's, not the app's - no round for it, by main's call.

Not measured: whether the lyrics line-timing follows the song. `#lyricsBox` is empty for the video the harness can load and
no fixture carries timed lyrics, so there is no state where a line has a time to compare against `currentTime`. That is a
state that was not reached, not a defect, and it is written here as not measured.

## Round 14715: an Undo says what it did

Measured on the Note and Lyrics cards: Clear, then Undo, and the line still read "Note cleared" / "Lyrics cleared" over
words that were back on the screen and back in the store. `attachUndo9075` hid the note and removed its chip, then printed
a done sentence only when the surface passed one - and neither card passed one, so the last thing the line said was the
clear that had just been undone.

Two parts to the fix. The helper may not leave that sentence standing for a surface that names no done message: once the
undo has run it empties the line rather than describing the thing undone, so a surface without words of its own says
nothing instead of something false. The Note and Lyrics cards name theirs - "Note restored", "Lyrics restored" - and both
now reach the helper's done path, which still withholds the sentence when the undo returned false or threw (rounds 8851,
11213, 13057).

`tests/round14715-an-undo-says-what-it-did.browser.cjs` asserts both halves: the words and the store come back, the line
no longer says "cleared", it says "restored", and no Undo chip is left to press again. On the base the run stops at "the
line no longer says it was cleared: Note clearedUndo (Alt+Z)".

## Round 14751: a .lrc line the offset moves before the start is kept

Measured on the base with a real 12 s file: an .lrc carrying `[offset:2000]` and lines at 0:00, 0:03 and 0:09 loaded as
"Subtitles loaded: seam-off.lrc (2 lines)". The 0:00 line had been thrown away because the offset moved it to -2 s, and
nothing said so - while the row beside this loader names its own cut ("Only the first 6000 subtitle lines were loaded.",
round 9687, and round 12950 for the timing lines it cannot normalise). A line lost in silence is out of line with that.

`lrcToVtt` now keeps such a line at the start (`Math.max(0, t0)`) instead of skipping it, so nothing in the file is lost
and the count the sentence gives is the count of the file. The offset still moves every other line, which the guard
asserts separately.

`tests/round14751-a-lrc-line-before-the-start-is-kept.browser.cjs` loads the file, reads the sentence, and checks the
active cue at 0 s and at 4 s. On the base it stops at "all three lines of the file are loaded: Subtitles loaded:
seam-off.lrc (2 lines)".

## Round 14771 (w9-notes): Auto lyrics names a missing video name

The Auto chip had one sentence for two states. With a video open but its name unknown - the oEmbed answer never came,
because it failed or was blocked - the guard over the search term said "Load a video first, then tap Auto lyrics." to a
user who had just loaded a video.

The no-video state keeps that sentence, and the unknown-name state now says the name is the reason and that the search runs by
itself once the name shows - which it does: the oEmbed answer that brings the name calls it again. The line says what the
app does, not what the user should do. Measured with a link load
whose title fetch was blocked, then with the same load after the title was known.

## Round 14966 (w9-notes): a 5 min chip on the sleep timer row

The sleep row was Off / 10 / 15 / 30 / 45 / 60 minutes. Five minutes had no chip: a short wind-down meant arming ten and
switching it off early, or tapping the -10 min chip that refuses once eleven minutes are left. The shortest preset is five
now, between Off and 10 min, and it arms exactly what it says - the label counts down from 4:59 and the stored end is five
minutes away. Off still clears it.

## Round 15025 (w9-notes): the lyrics hint names timings that run past the end

A .lrc for a longer edit, or one for another song, carries times the video never reaches, and the card said nothing while
the last line could never show. Measured with a 100 s video and lines timed 0 / 30 / 300: the hint stayed silent.

The hint now ends with "The last line is timed past the end of this video, so it may never show." when the last saved time
is more than five seconds beyond the video's end, and goes back to its own sentence the moment the times fit or another
video is open.

## Round 15037 (w9-notes): the lyrics hint names two lines that share one time

Two lines stamped at the same time leave one of them invisible: the later line wins and the earlier can never be the
current line. Measured on the base with lines timed 10 and 10 - "Copy this line" at 20 s copied the second one, and the
card said nothing about a line that sits in the box and never shows.

The hint now ends with "Two lines share the same time, so only the later one shows." beside the past-the-end sentence, and
goes back to its own words when the times are all different.

Probe trap for this card, worth keeping: seeding vp-lyrics.v1 before boot does not survive (the app writes an empty map at
boot). Seed vp-lyr-sync.v1 and type the lyrics into #lyricsBox instead.

## Round 15050 (w9-notes): the lyrics count names the timed lines

The count under the lyrics box read "8 / 4000" for a file whose timings arrived and for plain words alike, so the only way
to tell whether the lines follow the video was to tap Copy this line and watch for "No synced line at this moment."

The count now ends with "· timed lines: N" when every line in the box carries a time, and says nothing extra otherwise - a
box edited after its timings were saved keeps the plain count rather than a stale number.

## Round 15064 (w9-notes): a timed .lrc pasted into the lyrics box

Pasting "[00:00.00]LINE ONE / [00:03.50]LINE TWO" into the lyrics box stored the brackets as words, so the pane on the video
read "[00:00.00]LINE ONE" and the times in the file were ignored - the person had to retype the words and then tap Sync
lines through the whole song.

A paste that carries timestamps now keeps the words and takes the times: the box holds "LINE ONE / LINE TWO", the times go
to the sync store, the count says "timed lines: 2" (round 15050) and a toast says how many lines came with their times. A
paste with no timestamps is unchanged, and the length warning still fires for a long paste.

## Round 15094 (w9-notes): a mixed lyrics paste

The most common real lyric file has some lines timed and a chorus with none. Pasting
"[00:00.00]LINE ONE / PLAIN TWO / [00:05.00]LINE THREE / PLAIN FOUR" on the base left only the two timed lines in the box -
the words of the untimed lines were gone - and the toast said "Timed lyrics pasted - 2 lines now follow the video", which
never mentioned them. Round 15064 had read the whole paste as timed.

A mixed paste now keeps every line's words in file order, writes no times (a sync needs one time per line, so the times a
few lines carried are dropped rather than half-applied) and says both things: "Timed lyrics pasted - 4 lines kept, times
ignored because 2 lines had none." A fully timed paste and a paste with no timestamps at all behave as before.

Probe lesson, for every lane that measures a paste: a synthetic ClipboardEvent only inserts text when the handler calls
preventDefault. A plain-paste control through a synthetic event reads empty and looks like a defect; measure the plain case
with typing or p.fill, and trust a synthetic paste only where the handler takes it over.

## Round 15133 (w9-notes): the mixed-paste toast counts in the right number

Round 15094's sentence put a plural noun on a count of one - measured: pasting "[00:00.00]A / PLAIN B / [00:05.00]C" gave
"Timed lyrics pasted - 3 lines kept, times ignored because 1 lines had none." A count of one now has its own sentence ("...
because 1 line has none."); every other count keeps the plural one. Same shape, same kept lines, same no-times decision.

Probe note: a toast can be read a case late when a probe pastes several shapes in a row - wait for the sentence you are
looking for ("kept") rather than a fixed sleep, or the previous case's words read as this one's.

## Round 15149 (w9-notes): the mixed-paste toast names the app's reason, not the file's

Round 15094's sentence said a line "had none" - a claim about the file. Measured: a fully timed file carrying `[offset:+500]`
pasted as "[00:00.00]FIRST / [00:10.00]SECOND" said "2 lines kept, times ignored because 1 line had none." FIRST had a stamp;
the offset moved it before the start and the lyric panel drops such a line (rounds 3305 and 3304 pin that drop, and this round
does not touch it). The same sentence also covered the real no-stamp case.

The reason now belongs to the app: "... because 1 line could not be timed." / "... because {m} lines could not be timed." It
is true whether the line carried no stamp or the offset pushed it before the start. The kept words and the no-times decision
are unchanged, and the guard pins all three shapes - offset only, no stamp only, both - against the store.

## Round 15169 (w9-notes): a timed paste the box has to cut keeps no times

The box holds 4000 characters and the paste handler counted the lines the paste parsed, not the lines the box kept. Measured:
150 timed lines pasted (about 6000 characters) left 109 lines in the box with the last one cut in half ("LINE"), the toast
said "150 lines now follow the video", and the sync store held 150 times over 109 lines - which lyrSyncValid reads as no sync
at all, so nothing followed. The mixed shape said "150 lines kept ... 50 lines had none" over the same 109 lines.

The box now cuts at a line boundary, so the last line it holds is a whole line. Every count is the count of the box. A paste
the box had to cut keeps no times and says so ("Timed lyrics pasted - the box holds the first 109 lines, so the times were
left out."); an uncut timed paste writes one time per kept line, so it follows; an uncut mixed paste keeps round 15149's
sentence. Nothing about the drop of a line the offset moves before the start (rounds 3305 and 3304) changed.

`tests/round15169-lyrics-timed-paste-cut.browser.cjs` pins the cut shapes and both uncut ones against the box and the store.

## Round 15185 (w9-notes): the cut-paste toast counts one kept line in the singular

Round 15169's sentence put a plural noun on a count of one. Measured: one timed line of 5000 characters pasted into the box
said "Timed lyrics pasted - the box holds the first 1 lines, so the times were left out." A box that keeps a single line now
says so in its own words ("the box holds only the first line"); two or more keep the counted sentence. The kept line, the
line-boundary cut and the no-times decision are unchanged.

## Round 15277 (w9-notes): a timed paste cut inside its first line says the line was cut

A cut between lines loses whole lines, and round 15169's counted sentence names how many the box kept. A first line longer
than the box is different: the box holds 4000 characters of that one line, so the end of the line is cut. Measured on the
base, one timed line of 5000 characters said "Timed lyrics pasted - the box holds only the first line, so the times were left
out." over a line whose words had been cut, and nothing said so - a plain paste names that cut ("Pasted text was longer than
the 4000-character limit - the end was cut off."), and round 15064 replaced that sentence for timed pastes.

A cut inside the first line now says "the first line was cut at the 4000-character limit, so the times were left out." A cut
between lines keeps the sentence it has, because no line was cut there. The kept words and the no-times decision are unchanged.

Version and guard notes carried from this round's landing:
- The repo numbers `major.minor.0` and the minor rolls after `.9` (`153.3.0` -> `153.4.0`), so a round that declares
  package.json bumps the minor and sets the patch to `0`. A patch step (`153.3.1`) has no tag shape and the gate refuses it.
- A base whose version is already tagged refuses a round that declares no package.json - "the merge would carry a number
  another merge already owns, and no tag could be cut for it" - so such a round declares package.json and lets the landing
  write its own number into it.
- A guard reads a rendered sentence from its own element with `innerText`, polling for it. Never from
  `document.body.textContent`: that carries the page's inline `<script>` source too, so the bundle's own string makes a silent
  chip look green.

## Round 15459 (w9-notes): an import names the notes it cannot file

A note is filed under its video's id, and the app keeps only an 11-character video id or a device file's name up to 300
characters (`impKey14028`). An import that met a note filed under anything else dropped it in silence - measured: a backup
holding one note for a device file whose name is 320 characters imported as "Imported 0 queued, 0 favourites and 0
playlists. Settings restored." with the note nowhere on the device and nothing said about it.

The import now counts those notes and names them: "Not added because the name it is filed under cannot be kept: 1." The
counter is separate from the cap counter, because a full list and a name the app cannot keep are different reasons and a
person can act on only one of them. A note the app can file is counted as restored exactly as before, and the preview card
is unchanged.

## Round 15390 (w9-notes): a saved line-by-line sync reaches the count

The count beside the lyrics box names the timed lines since round 15050 ("28 / 4000 · timed lines: 3"). It is recomputed by
`lyricsCounter()`, and the path that saves a line-by-line sync never called it. Measured: a mixed paste keeps four lines and
writes no times (rounds 15094 and 15149), then "Sync lines" and four taps of Next line store four times and toast "Lyrics
synced - lines now follow the song exactly." - while the count still read "9 / 4000", the plain count of a box with no
timings. The card made two claims and only one of them knew about the save.

`lyrSyncStop` now recounts, so the count names the lines the save just timed. The store, the toast and the bar are unchanged.

## Round 16437: the restore names the lyrics timings

The import line names every kind a person builds (History, Restore points, Notes, the shelf,
the bin) except the line-by-line lyrics timings, which came back as "One more kind of saved
data restored." They are named now, in the same shape as the others.

Guard lesson from the same measurement: after an import the page reloads ("Reloading to
apply…"), so a read taken straight after the import throws "Execution context was destroyed"
and the queue list is briefly empty - a click then opens nothing and a read looks like "the
note did not restore". Wait for the load state and for `#queueList .lib-open` rows before
reading anything back.

## Round 16489: the note-to-moments press names what it skipped

"Times to moments" answered only "Moments added from the note: 1" - the lines it left behind
were never named. Measured on a 100 s video with a note timed 0:05 (already a moment), 0:09
twice and 5:00: one moment added, three lines gone in silence.

It now names each reason, reusing the strings the paste path already carries: "skipped: past
the end of the video.", "skipped: already in the list.", "skipped: a video keeps up to 30
moments." - so no new Hindi or Gujarati rows were needed.

## Round 16616 - the study sheet chip names the video whose sheet it saved

The notes card's study sheet chip builds a markdown file named `study-<id>.md` whose first line is the video's
own title, and then answered the press with "Study sheet saved" alone. Measured on the tree at 16610 with one
library video titled `fixture` open and a written note saved: the toast read exactly "Study sheet saved", so a
person saving sheets from several videos had no way to tell which one had just landed. The chip's own handler
already holds `titleFor(id)` - it is what the sheet is titled with - so the toast now says
"Study sheet saved - fixture".

Red first: on the bundle without this round, `tests/round16616-the-study-sheet-names-the-video.browser.cjs`
fails at "the toast names the video whose sheet it saved", reading "Study sheet saved".

The sheet's refusal path is unchanged and still right: with no note and no moment for the open video it says
"Add a note or save a moment for this video first." and writes nothing.

## Round 16617 - the study sheet carries the timed notes

The notes card's study sheet chip says it joins this video's own notes and moments, and its file carried the
written note and the moments and nothing else. Measured on the tree at 16616 with a video holding a written
note, two timed notes (0:05 and 1:05) and one moment: the sheet had `## My notes` and `## My saved moments`
and no timing at all - and the timed notes are the study-relevant ones, the ones a person writes at 12:40
for the formula at 12:40. An export that drops them still looks complete, because it has a notes section.

The sheet now carries a `## Timed notes` section, in time order, each row keeping its jump link, read with
the store's own rule (`__vpNoteUsable8217`) and escaped like every other line. The refusal path counts them
too: a video holding only timed notes now writes a sheet instead of saying there is nothing to save.

Red first: on the bundle without this round,
`tests/round16617-the-study-sheet-carries-the-timed-notes.browser.cjs` fails at "the sheet carries the first
timed note", with the sheet reading `# fixture ... ## My notes ... ## My saved moments`.

## Round 16627 - the copy and save-notes chips count the notes they took

Measured on the tree at 16620 with a written note on two different videos: "Copy all written notes" answered
"Written notes copied" and "Save all written notes as text file" answered "Written notes saved as a text
file", while the Clear chip beside them has counted since round 93 ("Written notes cleared (2)"). Same card,
same list, same `ids` array - so a person exporting notes from several videos could not tell whether both
made it into the clipboard or the file.

Both toasts now carry the count in the clear chip's own shape, `" (" + ids.length + ")"`. The save path takes
it as an optional suffix on the shared `dl()` helper, so the favourites and history exports that call the
same helper are unchanged.

Red first: on the bundle without this round,
`tests/round16627-the-export-chips-count-the-notes.browser.cjs` fails at "the copy toast says how many notes
it took", reading "Written notes copied". The guard also reloads with one note and asserts (1), so a constant
in place of the count would fail it.

## Round 16706 - the voice note and the photo note take two taps to delete

The typed timed note has asked for a second tap since round 306, with the reason written next to it: "so a
stray tap cannot wipe it". The two notes on the same card that a person cannot retype - the spoken memo
(vp-vnotes.v1, up to 90 seconds) and the photo (vp-vphotos.v1) - both deleted on the first tap, with no undo
and no arming step. Measured on the tree at 16702: one click on the voice note's delete emptied the store and
said "Voice note deleted."; the photo note did the same. The cheaper note was the better protected one.

Both deletes now arm on the first tap, saying "Tap again to delete the voice note." / "Tap again to delete the
photo note.", and only the second tap inside three seconds deletes. The refusal path is unchanged: when the
store refuses the write the note goes back and the app's own sentence is shown (round 12440).

Red first: on the bundle without this round,
`tests/round16706-the-voice-and-photo-notes-take-two-taps.browser.cjs` fails at "the first tap asks for a
second", reading "Voice note deleted." over an emptied store.

## Round 16740 - Copy lyrics counts the lines it copied

Measured on the tree at 16733 with two lines in the lyrics box: pressing "Copy lyrics" answered "Lyrics copied"
and nothing else. The notes copy chip on the same app has counted its list since round 16627 ("Written notes
copied (2)"), and the box this chip reads holds the lines, so the number was in hand - a person pasting a whole
song into a chat had no way to tell from the toast whether every line made it.

The toast now reads "Lyrics copied (2)", counted from the same `text` the clipboard receives, with blank lines
dropped. Both paths (the clipboard API and the execCommand fallback) go through the one `cpOk()` the chip already
had, so the count is the same whichever route the browser takes. The empty-box refusal is unchanged.

Red first: on the bundle without this round, `tests/round16740-copy-lyrics-counts-its-lines.browser.cjs` fails at
"the toast says how many lines it copied", reading "Lyrics copied".

## Round 16768 - the study sheet refusals are pinned

Test-only. The study sheet chip has two refusals and neither had a guard: with no video open it says "Load a video
first, then write a note." (even when notes for other videos are on the device), and with a video open that holds
no written note, no moment and no timed note it says "Add a note or save a moment for this video first." Neither
writes a file.

Measured on the tree at 16763, both green. Pinned now because rounds 16616 (the toast names the video), 16620 (the
sheet carries the timed notes) and 16740 (the copy chip counts) all changed sentences around this chip, and the
refusal path is the one that would break silently: a person with an empty video would get a download with nothing
in it, or a success sentence over a file that was never written.

`tests/round16768-the-study-sheet-refusals-name-what-they-need.browser.cjs` counts `URL.createObjectURL` calls in
both states and asserts zero, so a future change that writes a file on a refusal fails here rather than in a bug
report.

## Round 16798 - round 466's guard presses the voice-note delete twice

Test-only. Round 16706 made the voice note's delete take two taps (the first arms it, the second deletes). Round
466's guard, written when one tap deleted, still pressed once and then asserted the other tabs' notes survived -
measured on the tree at 16790: it failed with all three keys still in the store, which is the product doing what
16706 asked and the pin reading the old contract.

The guard now presses twice, 400 ms apart, and keeps its own subject (the two notes another tab saved survive this
video's delete). Found by the parent's spread of eight old guards at the tip; the other seven were green.

Nothing in the app changed, so this round is tooling: no version, no tag.

## Round 16772 - Copy moments counts the moments it copied

Measured on the tree at 16763 with two moments saved: pressing the moments copy chip answered "Moments copied" and
nothing else. The notes copy chip has counted its list since round 16627 ("Written notes copied (2)") and the lyrics
copy chip since round 16740 ("Lyrics copied (2)"), so this was the last of the three that took a list and said nothing
about its size - a person pasting the marks of a match into a chat could not tell whether the whole list made it.

The toast now reads "Moments copied (2)", counted from the same `items` array the clipboard text is built from, on
both paths (the clipboard API and the execCommand fallback go through the one `ok()`). The empty-list refusal is
unchanged.

Red first: on the bundle without this round, `tests/round16772-copy-moments-counts-its-moments.browser.cjs` fails at
"the toast says how many moments it copied", reading "Moments copied".

## Round 16856 - the timed note save names the time it pinned

Test-only. Measured on the tree at 16850: with a video open, "Add a note at this time", a typed line and Save answer
"Note saved at 0:00" - the second it pinned - and the row in the list and the count line agree with it.
`tests/stack-s1-tnote-save-says-its-time.browser.cjs`, ~27 s.

## Round 16857 - the timed-notes finder counts and names its hits

Test-only. Measured with a timed note on each of two videos: typing a word both notes hold answers "Showing 2 of 2"
over two rows, each carrying its video's title, its time and the note's words.
`tests/stack-s2-the-timed-notes-finder-counts.browser.cjs`, ~19 s.

## Round 16858 - the notes glance line counts both stores

Test-only. Measured with one written note and one timed note on the same video: the line reads
"2 notes · 1 video · 5 words · Longest: fixture" (round 14915 made it sum both stores).
`tests/stack-s3-the-notes-glance-counts-both-stores.browser.cjs`, ~17 s.

All three rounds are tooling: nothing in the app changed, so no version and no tag.

## Round 17033 - the moments text file says how many moments it took

The moments card has three chips that take the same list: Copy (counts since round 16772, "Moments copied (2)"),
Clear (counts, "Moments cleared (2)") and Save all as text file, which said only "Started the text file download."
Measured on the tree at 17000 with two moments on one video: the file chip named no number at all, so a person saving
a match's marks could not tell whether the whole list went in.

The line now reads "Started the text file download. (2) If no file appears, use Copy list ..." - the count taken from
the same `ids`/`marks` the file is built from, in the "(N)" shape the two chips beside it use. The download caveat
(round 16477) is unchanged.
