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

## Round 14107 - the measurements behind the empty states and the playlist import

Measured on 2026-12-25, after round 14035, in three states - genuinely empty, filtered to nothing, and storage blocked -
and the result was that every one of them was already telling the truth:

- Genuinely empty: "No favourites yet. Load a video and tap Add to favourites.", "Nothing saved for later yet. Load a
  video and tap Watch later.", "Videos you play will show up here.", "Queue is empty. Add links with Add to queue.",
  "No saved playlists yet. Fill the queue, type a name above and tap Save.", "Load a video first, then save a moment."
- Filtered to nothing: `#libSearchMsg` says "Nothing matches. Try another word.", the lists keep their rows (the search
  hides them rather than emptying them), and the playlists card draws no empty line while a playlist exists.
- Storage blocked: 14035 covers favourites, watch later, history, queue and the continue label; the moments card already
  said "Could not read this video's saved items - the browser is blocking this device's storage."

Two findings died on a second look, both from reading the wrong element: the downloader card read as empty because
innerText of a collapsed section is empty (its textContent is 1,495 characters, with the placeholder and the
"YouTube links can't be downloaded" sentence), and the playlists card looked as if it lied because the probe saved with
`#plBtn` (the YouTube import) instead of `#plSaveBtn` (save queue as playlist).

The playlist import itself was measured with the free server stubbed, five cases: a link with no list= never reaches the
server and says "Paste a YouTube playlist link first (it has list=... in it)."; an empty playlist says "No videos found in
that playlist."; sixty videos fill the queue to 50 in playlist order and say "Added 50 videos ... The queue is now full
(50)."; a queue at 48 takes 2 and says the same; an all-duplicate import says "Those videos are already in the queue." and
the row survives a reload.

All of it is pinned in `tests/round14107-the-import-and-the-empty-lines-keep-their-words.browser.cjs`, and each assertion
was proved able to fail by mutating the sentence it watches (the empty-playlist line and the cap note were both replaced
and the guard went red on exactly those two).

## Round w27 (tooling) - the scope chips, Enter and Slash, pinned

The search card says it can be used three ways beyond typing, and all three were measured true on this tree (base b0fa590)
before anything was written down:

- the seven scope chips read All / Queue / Playlists / Favourites / Watch later / Archived / History, and each shows exactly
  its own list: with one row in each of the six lists, picking a scope leaves that list's row visible and hides the other
  five;
- a scope whose list holds no match says "Nothing in this list. Use Search all lists to find the matches." and shows the
  "Search all lists" chip, which switches the scope to All and shows the row it promised ("Showing 1 of 5 · Queue 1");
- Enter on a word that matches opens the first match - the note reads "Opened the first match." and the player holds that
  video - and Enter on a word that matches nothing says "No match to open." and leaves the player on what it was playing;
- "/" from the page body puts the cursor in the search box.

Guard: `tests/round14204-the-search-card-does-what-it-says.browser.cjs`. It changes nothing on the page. Proved able to
fail: with the Enter walk's `hit.click()` removed, the guard goes red on "and the player holds that video" (the player holds
nothing) and the note still reads "Opened the first match." - which is the lie the assertion exists to catch.

## Round w27 - the player stops claiming offline when the connection returns

With the browser offline, pressing Load with a link answers in the player's error slot with "You're offline. Playing videos
needs internet - everything works again when you're back online." and keeps the link on the "Waiting for internet" card.
That sentence is right while it is offline. Measured on the base (65e7e8f), the connection then came back:

| after the online event | the banner | the app's own toast | the player's error slot |
| --- | --- | --- | --- |
| 1.5 s | hidden | "Back online - saved links are waiting." | "You're offline. Playing videos needs internet - everything works again when you're back online." |
| 11 s | hidden | gone | the same offline sentence, unchanged |

So the page said two things about one moment: the banner and the toast knew the connection was back, and the line beside the
player still said it was offline and that everything would work again when it returned. Round 470 already built the way on -
the saved link sits on the waiting card with Play, Queue and Remove - so the sentence only had to stop.

The offline sentence is now marked when it is written and dropped when the network returns, before the banner's own early
return. No new sentence anywhere, and nothing changes while the page is offline: round 10103's guard, which measures that
tap while offline still refuses in the app's own words, is untouched.

Guard: `tests/round14229-back-online-the-player-stops-claiming-offline.browser.cjs` (about 18 s). Offline it loads a link and
checks the sentence and the waiting card; back online it requires that nothing visible says "You're offline", that the player
slot carries no offline sentence, and that the saved link's Play still loads the video. Red on the base on the
"nothing on the screen claims offline" assertion with `playerError :: You're offline. Playing videos needs internet -
everything works again when you're back online.`; green with the change.

## Round w27 - the queue's Filter box answers a leave-out word the way the search box does

The queue card carries its own box (`#qFilter297`) beside the library search box, and since round 5579 it answers the search
box's operators. A leave-out word was not one of them. Measured on the base with six queue rows - "Video Alpha long",
"Video Bravo short", "Video Charlie long", "Video Delta short", "Video Echo", "Video Foxtrot":

| word | the queue box | the search box on the same page |
| --- | --- | --- |
| `-short` | "No queue rows match." and 0 rows | 4 rows |
| `-alpha` | "No queue rows match." and 0 rows | 5 rows |
| `-zzzz` | "No queue rows match." and 0 rows | 6 rows (nothing carries "zzzz") |
| `-long` | "No queue rows match." and 0 rows | 4 rows |

The raw substring path read each row for the string "-short", which no row carries, so a word whose whole job is to leave
rows out hid the entire queue and said no row matched. Any query that path cannot answer - an operator, a leave-out word, or
a quoted phrase - is answered by the library's predicate now; a single plain word keeps reading the row's own text, which is
what this box has always done, and the marking of the matched run is unchanged.

Guard: `tests/round14231-the-queue-filter-leaves-words-out.browser.cjs`. Red on the base on "a leave-out word leaves out the
rows that carry it" with `{"rows":[],"msg":"No queue rows match."}`; green with the change, where `-short` leaves 4 of 6,
`-zzzz` leaves 6, `-alpha` leaves 5, and the search box on the same page agrees on `-long` (4). The controls hold: the plain
word "short" still shows the two rows that carry it, `is:short` still answers 2 and `-is:short` 4.
