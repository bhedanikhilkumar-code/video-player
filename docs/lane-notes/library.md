---
id: lane-notes-library
type: notes
aliases: [library lane notes, search lane notes]
---

# The library and search lane

The library card and what it claims about its contents, the search box across titles, names and notes, the sort
controls, and the empty library or a search that matches nothing. Branches land under `library/`.

## Round 12728 (library lane): the automatic backup waits for the videos its line names

The Automatic backup row says: "When the last backup is that old, the app downloads a new backup file by itself. It waits
until you have saved at least three videos." Measured on the tip, with a weekly schedule set, no backup ever made and no
lists at all: three notes on three videos downloaded a backup file by itself, and so did three saved moments. The gate
asked bkCount(), which counts a video for being in a list, for being in a playlist, and again for having a note or a
moment - so the sentence's "saved at least three videos" was not what the schedule waited for.

The schedule's gate counts the saved rows the sentence names now: queue, favourites, Watch later and the videos inside
playlists. Three notes and no lists wait; three moments and no lists wait; two saved videos and a note wait; three saved
videos still download the file by themselves. Round 12705's own rule ("the gate counts what the sentence says it counts")
is what this round finishes for the two stores it left counting.

The reminder card keeps bkCount(). Its sentence is about this device holding data at all, and a device whose only data is
notes still needs the nudge, so the guard holds that half too: with three notes and no lists the card is up while no file
is downloaded. Weakening the reminder to make the schedule's line true would have been the wrong half to fix.

Red first: the guard drives three notes with no lists and reads the download the tip makes ("no file is downloaded by
itself" is the red), then three moments, then two saved videos and a note, and keeps three saved videos as its control.

## Round 13344 - the favourites card offers the way in

The favourites card answered an empty list with an icon and one sentence - "No favourites yet. Load a video and tap Add to
favourites." - and nothing to do either half with. Measured on the tip with an empty library: #favList held one
`<p class="lib-empty">` and no button.

The change is one surface and it uses the mechanism already in the file: fillList draws a `.lib-empty-acts` row when it is
handed `emptyActions`, and the queue's own empty state has passed it since it was written. The favourites call passes it
now - the same chip, in the same words ("Paste a link", already translated) and with the same behaviour: it presses the
paste-link control, scrolls the link box into view and puts the cursor in it. Nothing else on the card moves.

Why it is conditional: the argument is passed only when `lib.favs.length === 0` and `favEmptyMsg5608()` has something to
say. With a favourite saved there is a row and no empty state; with a filter or a search word hiding every row the
sentence names the filter or goes quiet, and a new link there would name the wrong fix.

Reading, before and after, on the same empty library: #favList goes from one child (the icon and the sentence) to two (the
sentence plus a .lib-empty-acts row holding one button reading "Paste a link"), and pressing it leaves
document.activeElement at #linkInput. With one favourite the card has its row and no action row, and with one favourite and
a search word that matches nothing there is neither a sentence nor a chip.

Guard: `tests/round13344-the-favourites-card-offers-the-way-in.browser.cjs`. Red on the base on "and offers the way in",
green with the repair.

Number rule, from tonight: a claimed number is reused when the failed attempt left no trace - nothing committed, no
branch pushed - and re-claimed only when it left a branch. Round 13338's first attempt died at the wall during its own
test, left nothing behind, and the retry landed on the same 13338.

## Round 13347 - the Watch later card offers the way in

The Watch later card answered an empty list with an icon and one sentence - "Nothing saved for later yet. Load a video and
tap Watch later." - and nothing to do either half with. Measured on the tip with an empty library: #laterList held one
`<p class="lib-empty">` and no button.

The change is one surface and it uses the mechanism already in the file: fillList draws a `.lib-empty-acts` row when it is
handed `emptyActions`, and the queue's own empty state has passed it since it was written. The Watch later call passed
`undefined` in that position and passes the queue's own chip now - the same words ("Paste a link", already translated) and
the same behaviour: press the paste-link control, scroll the link box into view, put the cursor in it. showAge, the argument
after it, is untouched.

Why it is conditional: the argument is passed only when `lib.later.length === 0` and `laterEmptyMsg()` has something to say.
With a video saved there is a row and no empty state; with a filter or a search word hiding every row the sentence names the
filter or goes quiet, and a link chip there would name the wrong fix.

The archive list in the same card is not in this round: it is a different list with its own sentence and its own control
("Nothing archived yet. Tap 📥 on a Watch later row to park a video here."), and it is filled only when a Watch later
row is archived, so the action that fixes it is the one on a row. It keeps its state unchanged, and the lane note says so.

Reading, before and after, on the same empty library: #laterList goes from one child (the icon and the sentence) to two (the
sentence plus a .lib-empty-acts row holding one button reading "Paste a link"), and pressing it leaves
document.activeElement at #linkInput. With one saved video the card has its row and no action row, and with one saved video
and a search word that matches nothing there is neither a sentence nor a chip.

Guard: `tests/round13347-the-watch-later-card-offers-the-way-in.browser.cjs`. Red on the base on "and offers the way in",
green with the repair.

## Answer the prompt before you read the store

Two probes on 2026-12-24 read "nothing was written" and were both wrong for the same reason: the app asked a
question first.

- Saved moments: the store only writes once the naming prompt is answered. A probe that skipped it read an empty
  store and called it a defect.
- Import backup: the import asks before it merges - a dialog with Cancel and Import. A probe that set the file and
  read the card seconds later saw no message, no rows and no undo, and called that a defect too. Answered, the same
  file restores: "Imported 0 queued, 1 favourite and 0 playlists. History restored: 1."

The rule: after any action, before reading a store, look for a visible confirm and answer it. A probe that does not
is measuring the prompt, not the app. The second signal is a second action in the same page saying "cancelled" -
that is the first prompt still open.

## Round 14035 - a list the browser would not open says so, and a Clear with nothing to clear answers

With the browser refusing storage (private mode, site data blocked), every list in the library drew its own empty line -
"Nothing to continue yet. Watch any video for 10 seconds and it will wait for you here." - over a store the app was never
allowed to open. Measured on the real page: `window.__vpReadBlocked13974` was true, the storage card already said "Could not
read this device's storage - the browser is blocking it.", and the library said nothing of the kind.

`fillList` now asks the store at paint time and, when the read is refused, says the storage card's sentence instead of the
list's empty one. With storage working every list keeps exactly the line it had.

The row Clear (#clearQueueBtn) also saved the empty queue and said nothing when there was nothing to clear; it now answers
"The queue is already empty.", the words the Clear queue chip already uses.

A note on the probe that found this: an earlier sweep clicked sixty queue chips in one boot and read every answer after the
first as silence. The toast queue holds one note at a time, so the sweep measured its own clicks. One chip per boot is the
measurement; two of the "dead chips" it reported answer perfectly well.

Guard: `tests/round14035-a-list-that-could-not-be-read-says-so.browser.cjs`.
