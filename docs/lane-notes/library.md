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

## Round w27 - the search headline counts the rows it drew, and the cap note's matches reach the total

Two sentences on the library search card disagreed with the list under them, both measured on the tip at 31 favourites and
again at 400.

**The headline.** 31 favourites, two of them matching "mango" and thirty matching "video", plus one queue row "Queue mango":
typing "mango" then "video" left `#libSearchMsg` reading "Showing 1 of 3 · Favourites 30" above the thirty favourite rows
the list had just drawn, and the same word typed again read "Showing 30 of 32". The favourites painter draws only the rows
that match the word (round 9882, capped at 150 by round 10910), so the pass that counts them was counting a list painted
for the previous word. Round 11325's repair notices the list is short of matches and repaints it mid-pass, but it patches
the local `shown` and the `parts` entry - and round 9872 had since moved the headline's two numbers onto the id maps
(`shownIds9872`, `totalIds9872`), so the number the person reads was never repaired. Two rounds, each right alone.
`applyLibSearch` now paints the favourites list for this word before the pass counts it; the second pass sees
`favCapQuery10014` naming the same word and does not come back.

**The total.** 400 favourites all matching "video": the list draws 150 and says "Showing the first 150 of 400 matches" while
the headline read "Showing 150 of 150" - the 250 matches past the cap were never drawn, so the walk could not count them.
They join `totalIds9872` under their own keys, and the headline reads "Showing 150 of 400" beside the note's 400.

A library under the fold (12 favourites) was never affected and keeps its line; that is the guard's control. The Watch
later list was measured and is not affected: its painter draws every row and the pass hides the ones that do not match.

## Round w27 (tooling) - every search tip does what it says, pinned

The tips line under the search box names twenty-six things: `"exact phrase"`, `-word`, `is:fav`, `is:later`, `is:queued`,
`is:new`, `is:played`, `is:short`, `is:long`, `has:note`, `has:moment`, `is:rated`, `is:snoozed`, `is:pinned`,
`has:reason`, `has:loop`, `has:lyrics`, `has:photo`, `has:voice`, `has:timed`, `is:archived`, `channel:name`, `tag:name`,
`has:tag`, `is:finished`, `is:unfinished`. All of them were measured true on this tree on 2026-12-25 (base 143b6539) with
one library that carries one of each thing a tip names, and the stores written in the shape the app itself writes:

| row | what it carries |
| --- | --- |
| Alpha | favourites, 900 s, 3 plays, a note, tag `exam`, rating 5, channel "BBC Earth" |
| Bravo | favourites, 60 s, never played, tag `music` |
| Charlie | Watch later, snoozed, pinned |
| Delta | queue, 60 s, pinned |
| Echo | history, finished |
| Foxtrot | history, 45 s in (unfinished), 600 s |
| Golf | Watch later, has a reason, 1200 s |
| Hotel | archived shelf |
| Moment, Loop, Lyric, Photo, Voice, Timed | one favourites row each, carrying only that one thing |

Each operator returned exactly its rows and nothing else; `"alpha video"` matched nothing while `"video alpha"` matched
Alpha (the phrase is an order); `video -alpha` returned the thirteen rows that do not carry the word; `-is:fav video`
returned the six that are not favourites; and a bare word did not match a tag. `is:new` and `is:played` need a stats store
the app accepts (`videos[id].plays` beside `plays`/`total`/`days`/`hours`), and `has:timed` needs a note shaped `{t, x}` -
the first two seeds this lane wrote were dropped by the app's own cleaners, which read as "the operator finds nothing" until
the seed matched the shape the app writes.

Guard: `tests/round14233-every-search-tip-does-what-it-says.browser.cjs`. Nothing in it changes the page. It is proved able
to fail: with `is:short`'s minute rule moved from `<= 60` to `< 60`, the `is:short` case goes red ("Nothing matches these
rules." instead of the two 60-second rows) and the other twenty-seven cases stay green.

## Round w27 - the card follows the video that just finished

The library card was open with two history rows - "Watched to end" at 0:10 / 5:00 and "Stopped halfway" at 2:30 / 5:00.
The first was opened and played to its end: the app wrote its own truth into the store (the row became `{t: 0, done: true}`)
and the card kept showing the state before it.

| what the person reads | before the end | after the end, on the base | after the end, with the change |
| --- | --- | --- | --- |
| `#histFinLine` | "0 / 2 finished" | "0 / 2 finished" | "1 / 2 finished" |
| Continue watching | both rows | "Watched to end 0:10 / 5:00 - 4 min left" still offered | the finished row is gone |

Neither a scope chip (History, then All), nor re-opening the library section, nor three more seconds repainted it; a reload
showed the truth. `saveResume` writes `done` and calls `updateWatchedBtn`, and the only `renderLib()` in that branch is
inside the "was it in Watch later" case - so a video that finished and was not in Watch later left the card stale. The
repaint now runs on the call that turned the row done, once, not on every later save of a video already finished.

Guard: `tests/round14237-a-finished-video-leaves-the-continue-card.browser.cjs` (about 20 s). It drives the same three
messages a real player posts at the end (time 300, playerState 0, onStateChange 0), checks the store really says done, and
then reads only the two sentences a person reads. Red on the base on "the line under History counts the video that just
finished, without a reload" with `"0 / 2 finished"` against `"1 / 2 finished"`; green with the change, where the finished
row has also left Continue watching and the row left is the one still half watched.

## Round w27 (tooling) - the continue card keeps every number it shows

Measured true on the tip (da442ab, 2026-12-25) with five history rows of a 5:00 video at 1:00, 2:30, 4:00, 4:54 and 4:55:

| what the card shows | measured |
| --- | --- |
| the row's own line | "1:00 / 5:00 - 4 min left", "2:30 / 5:00 - 2 min left", "4:00 / 5:00 - 1 min left", "4:54 / 5:00 - 6 sec left" - the time it is at, and the time left rounded down |
| the bar | 20%, 50%, 80%, 98% of its track - exactly t / dur |
| the five-second edge | 4:54 of 5:00 is in the card, 4:55 is not: the app counts the last five seconds as finished and the row leaves |
| "Start over" | loads the video at `start=0`, writes the position back as 0, and the row leaves the card at once |
| watching again | a position report at 3:20 is saved, and after a reload that row is first, reading "3:20 / 5:00 - 1 min left" with the bar at 67% |

Nothing here was broken. The guard exists because these are the numbers a person reads to decide whether to go back to a
video, and a later round that changes one of them can change it quietly: the round that made the card repaint when a video
finished (round 14237) touched exactly this list.

Guard: `tests/round14283-the-continue-card-keeps-its-numbers.browser.cjs` (about 25 s). It seeds the five rows, reads the
four sentences and the four bar widths, checks the fifth row is absent, presses Start over and checks the player starts at 0
and the row leaves, then reports a position at 3:20, reloads, and checks the row comes back first at 67%.

Shown able to fail: the same guard with the first row's position changed from 1:00 to 1:30 reports
`"1:30 / 5:00 - 3 min left"` against the expected `"1:00 / 5:00 - 4 min left"` and a bar at 30 against 20.

## Round w27 (tooling) - the numbers that describe a list, pinned

The cards put a number over each list: "2 unwatched · 15 min" on Watch later and Favourites, "4 / 6 finished" on Recently
watched. All of them were measured true on this tree first (2026-12-25, base b0fa590) with a store built to make each
number falsifiable: Watch later holds 5 min and 10 min unfinished and 15 min finished, favourites hold 5 min and 15 min
unfinished and 10 min finished, history holds six rows of which four are finished.

- `#unwLater280` reads "2 unwatched · 15 min" - the two unfinished rows and their lengths, not all three;
- `#unwFav280` reads "2 unwatched · 20 min" - 5 + 15 min, not the finished 10;
- `#histFinLine` reads "4 / 6 finished".

A line that describes the list steps aside when the view is narrowed: typing in the search box hides all three (rounds
5652 and 8951-8953), and a filter chip that empties the favourites list hides its badge with it. "Only unwatched" on Watch
later leaves the two unfinished rows and the badge still reads "2 unwatched · 15 min", because it is the same list.

One thing worth writing down for the next lane: a row's own `done` flag is not what "watched" means here. The badge and the
"Only unwatched" chip read the history row (`isDone`), so a Watch later row carrying `done: true` with no history row is
still counted as unwatched. That was this lane's first seed and it read as a lie - "3 unwatched · 30 min" over two
unfinished rows - until the history rows were added. The store was wrong, not the badge.

Guard: `tests/round14290-the-list-numbers-step-aside.browser.cjs`. It changes nothing on the page. Proved able to fail: with
`isDone` made to answer false, the guard goes red on "the Watch later badge counts the unfinished rows and their lengths"
with "3 unwatched · 30 min" where "2 unwatched · 15 min" belongs.

## Round w27b - the offline refusal is the player error slot's own cause

Round w27 dropped the player's offline sentence when the connection returned, by marking the element
(`data-vp-off12528`) and hiding it in `netState`. Two things came out of writing the sentence straight into the slot:

| the moment | the page | the player's error slot |
| --- | --- | --- |
| offline in English, Load with a link | English | "You're offline. Playing videos needs internet - everything works again when you're back online." |
| the language button tapped (page now `lang="hi"`) | Hindi | the same English sentence, unchanged |
| offline again after a video that never became ready | English | the watchdog's slow-load line with "Try again" |
| ... the connection returns | online | the slot hidden, "Try again" still on screen with nothing above it |

The first row is round 525's defect again: a player error frozen in the language of the moment it fired, while every chip
beside it repainted. The second is round w27's own clear taking a newer line with it, because the attribute it keys on
outlives the sentence it was set for. Both come from the offline sentence not being the slot's cause.

The offline refusal is now `lastPlayerErr = { kind: "offline" }` painted through `paintPlayerErr`, so it repaints with the
page language like the embed and slow-load causes, and `netState` clears only that cause when the network returns. No new
sentence: the same T() row, already translated in Hindi and Gujarati. The offline refusal, the waiting card and the saved
link's Play are unchanged, and round 14229's guard stays green.

Guard: `tests/round14285-the-offline-refusal-keeps-the-slot-s-own-state.browser.cjs` (about 34 s). Offline it reads the
refusal in English, switches the page to Hindi and requires the sentence in Devanagari, cycles Gujarati and English to
require the English sentence back, then has the watchdog take the slot while offline and requires the slow-load line and
its Try again to survive the return online. Red on the base on the Hindi assertion with the English sentence on a
`lang="hi"` page; red under a mutation that hides whatever is in the slot on the return, with
`shown: false, retry: true`.

## Round w27 (tooling) - the 150-match cap and the way out of it, pinned

Round 10910 caps how many favourites a search draws (150) so one keystroke cannot freeze the page, and round 11324 rebuilds
the note under the rows from the rows this word drew. Both were measured true on this tree first (2026-12-25, base b0fa590)
with 400 favourites whose titles all carry "video":

| step | rows drawn | the note |
| --- | --- | --- |
| search "video" | 150 | "Showing the first 150 of 400 matches - type more of the title to narrow it." + "Show more matches" |
| the chip once | 300 | "the first 300 of 400 matches" + the chip |
| the chip again | 400 | no note, no chip |
| the chip again | 400 | nothing to click; the list stays whole |

The guard asserts the note and the drawn rows at each step, not the summary line, so it holds on a tree with or without the
headline repair from the same lane.

Guard: `tests/round14302-the-match-cap-and-its-way-out.browser.cjs`. It changes nothing on the page. Proved able to fail:
with `FAV_MATCH_CAP10014` moved from 150 to 100, the guard goes red on "the list draws its first 150 matches" with 100 drawn.

## Round w13e - a landing runs only the guards that name its files

w3's app round measured 145 s against a 120 s shell - gate 27.6 s, 24 sampled guards 61 s, tests about 50 s - so it never
reached its merge. w21 ran only the 7 guards that named its own files and landed inside 120 s. The rotation a landing also
runs (guards chosen by sha1 so a landing proves something about files it did not touch) is worth having and belongs to a
sweep of its own: a landing that cannot finish proves nothing at all.

`--guards-subset` runs every guard whose source names a file the round touches and rotates none in. The default is
unchanged, the rotation keeps its own guard, and the budget bound that already decides what fits the call still applies.

Guard: `tests/round14316-a-landing-runs-only-the-guards-that-name-its-files.test.cjs` (about 2 s). It drives
sample_guards on the landed copy of scripts/land.py: the default path still rotates guards in and leaves some out, the
subset runs every candidate that names the file with none rotated and none left out, and the landing passes the flag into
its sample. Red on the base with TypeError (no subset argument).

## Round w27 (tooling) - the two filter chips and the headline agree at every step

Measured true on the tip (5996af0, 2026-12-25) with five favourites - A, B, C unwatched, D and E already watched (in history
with `done`) - and a rating of 4 on B and 5 on D:

| step | what the card shows |
| --- | --- |
| base | five rows, both chips "off" and `aria-pressed="false"` |
| Only unwatched | A, B, C - the two watched rows gone, chip "on", `aria-pressed="true"` |
| + the word "video" | three favourite rows, headline "Showing 5 of 5 - Favourites 3 - History 2": the watched rows are hidden by the chip, not by the word, and the number counts the rows on the screen across the lists |
| + Only rated | B alone, "Showing 3 of 3 - Favourites 1 - History 2" |
| search cleared | B alone |
| Only unwatched off | B and D, the two rated rows |
| both off | all five rows back |

Nothing here was broken. The guard exists because a chip that hides rows and a headline that counts rows are two sentences
about the same list, and the two are written in different places: a later round that changes one can leave the other saying
something the screen does not show.

Guard: `tests/round14319-the-filter-chips-and-the-headline-agree.browser.cjs` (about 21 s). It seeds the five rows and the
two ratings, walks the seven steps above, and at the two steps where a word is in the box it checks the headline's first
number against the rows the screen is showing in both lists.

Shown able to fail: seed only E as watched instead of D and E, and the "Only unwatched" step reports four rows where it
expects three (`{"favRows":4,"histRows":1,...}`).

## Round w27 (tooling) - the queue says what it left out

Measured true on the tip (5996af0, 2026-12-25): forty-eight videos in the queue, then five links pasted into the link box and
Add to queue pressed - four new ones and one already in the queue. Afterwards:

| what the person reads | measured |
| --- | --- |
| the queue | 50 videos, the cap it names |
| the line beside the box | "2 left out - the queue holds 50 videos." |

The app has a longer sentence for this ("The queue holds up to 50 videos. Extra links were skipped.") and the card uses the
shorter one; either way the count and the cap are on the screen, so five links becoming two rows is not a silent drop. The
duplicate is handled by the queue's own rule - a video already in the queue is moved to play next rather than added twice -
which is why the arithmetic is 48 + 2 = 50 and not 48 + 4.

Nothing here was broken. The guard exists because a cap that silently drops links is the kind of thing a later round can
reintroduce without touching any other test.

Guard: `tests/round14323-the-queue-says-what-it-left-out.browser.cjs` (about 20 s). It seeds the forty-eight, pastes the
five links, presses Add to queue, and checks both the queue length and the sentence.

Shown able to fail: paste seven links instead of five and the same guard reports
`"4 left out - the queue holds 50 videos."` against the expected `"2 left out ..."`.

## Round w13j - the Release is read back before it is reported

Round 14285 has tag v87.9 on its merge and no Release at all, and `--resume` said "the tag v87.9 is on this merge, so this
landing published it - the tag, its ref and the release dispatch are done" while only the tag existed. The user's rule is
tag + GitHub Release + package per app round, and the tool reported all three from the tag alone; v87.9's Release was
silently missing until an audit looked.

`release_exists(tok, tag)` reads GET /releases/tags/<tag> and answers from the server. Both places that speak about the
release now ask it first: the resume path says the Release is there or says it is missing and dispatches the workflow, and
`publish_release` reads it back after the dispatch and says which of the two is true - the tag published and the Release
owed, never "done" on the tag alone. One place dispatches the workflow, so there is one place to fix when it fails.

Guard: `tests/round14332-the-release-is-read-back-before-it-is-reported.test.cjs` (about 2 s). A stub answers 404 for one
tag and 200 for another, so a reader that always says true and one that always says false both fail; and both message
sites are checked to ask it first. Red on the base with AttributeError (no release_exists at all).

## Round w13k - the landing counts its own API calls, by phase

The fleet's ceiling is the shared GitHub API budget (5000 an hour, and w19 and w2 both lost landings to it with their work
green). The number that decides how many landings fit - how many calls one landing takes, and where - was measurable only
by a lane that knew to set `VP_API_LOG`, so a counter existed and nobody saw it.

The count now runs on every landing. Each count carries the phase the call was made in, so the tally says where the
budget went and not only to which endpoint, and `phase()` records the phase it announces - before this, the recorded
phase was written only at the lock and at the merge, so a tally would have said "start" for most of a landing.

Guard: `tests/round14335-the-landing-counts-its-own-api-calls.test.cjs` (under a second). Three calls in two phases
through `api()` itself, network stubbed, `VP_API_LOG` deliberately unset: a counter that needs the variable fails, and so
does one that drops the phase. Red on the base, where nothing is counted without the variable.

## Round w13m - the sample has two tiers, and names what it leaves out

--guards-subset runs every guard that names a touched file, and on an app round that is dozens: every app round touches
app-1's bundle, so w19's landing ran 38 guards at "up to 1260 s" and took twenty minutes. The subset removed the rotation
and kept the flood.

The sample has two tiers now. A guard whose own file is in this landing's files - the round's own test, and anything the
prep declared - always runs. The rest run while their declared budgets fit what is left of the call, and the ones that do
not fit are printed by name with what each would have cost, so the sweep owns them and the record says what did not run.

Guard: tests/round14343-the-sample-has-two-tiers-and-names-what-it-left-out.test.cjs (instant). It asserts the trimming
decision itself: with a budget that fits two of five guards, the landing's own guard survives and the others are named.
Red on the base, where nothing trims and nothing is named.

## Round 14349 (w5, tooling) - the search marks the run it matched, and a miss says so, pinned

Round 5558 marks the run a word matched inside the row's own text, and the empty state names a miss. Both were read on
the tip through the app's own paths - rows arrive by the backup import (`#libImportFile` after `vpConfirm` answers true,
which is how a device gets titled rows), and the search is the library's own box. Three favourites, `Zebra Crossing`,
`Mango Sorbet`, `Apple Tart`:

- `zeb` shows one row, marks exactly `Zeb` in the row's own casing, and the search line counts it: "Showing 1 of 3 · Favourites 1".
- `man` marks `Man`, and the `Zeb` mark is gone - the mark moves with the word.
- `zzz` shows no row, leaves no mark, and the search line says "Nothing matches. Try another word."
- Clearing the box brings all three rows back, leaves no mark, and the search line goes quiet.

The rows themselves stay in the DOM while a query is active and are hidden rather than removed, so a count of `#favList > li`
is always the whole list - a guard has to count the rows that are visible. The fold chip is separate: 35 imported
favourites render 30 rows and a "Show all (5 more)" row, and a search inside that folded list still finds its matches.

Guard: `tests/round14349-the-search-marks-what-it-matched-and-says-when-nothing-did.browser.cjs`.

## Round w27 (tooling) - an absent pair is decided against the tree the landing produces

From main and w12: a round that retires an old bundle declares

    WHOLEFILE_7 = "app-1.ea53202361.js e5890283...c8b3 absent"

and the gate answered `unauthored removal in app-1.ea53202361.js` for every line of it. Three things were verified
before this round: the declaration is a plain top-level literal, the file is really gone from the worktree the lane
prepared, and the declared base hash is the one `git cat-file blob origin/main:<path>` has. The gate still refused.

Measured here (base b9f74cec, 2026-12-25), on a throwaway repository with the same shape: the base carries the file, the
commit deletes it, and the worktree still holds it - which is exactly what a landing through `--delete` looks like,
because the commit is built remotely and the local tree keeps the file the prep removed. The gate printed

    unauthored removal in old-card.js: console.log("the bundle this round retires");
    NO - a removed line is not authored by any patch script

while the module declared the pair and the commit did not carry the file at all. The absent branch was skipped because
its test was `[ ! -e "$f" ]` - the working tree - and the path reached the audit from `git diff "$REFSHA"...HEAD`, the
commit side. The declaration was never mentioned in the output, which is why w12's lane could not see what failed.

| what the gate decides | on | before | now |
| --- | --- | --- | --- |
| is the file gone for this landing | `--commit` given | the working tree | that commit's tree |
| is the file gone for this landing | no `--commit` | the working tree | the working tree (unchanged) |
| a pair that says absent over a file the landing keeps | either | fell through to the line audit, no word | refused, naming the tree that still carries it |

With `--commit` the gate now says which tree decided it:

    OK - old-card.js is authorised by hash for its removal: wholesale, not line by line - it started at 6fd28f28 and the
    commit <sha> does not carry it (this worktree still has the file: a landing deletes it through --delete)

and a declaration that contradicts the landing is refused instead of passing quietly:

    the deletion of tests/a.test.cjs is not authorised: the patch declares it absent, but the working tree still has it -
    a declaration is not a deletion, so the landing would keep the file

Compatibility: `tests/round11146-the-gate-records-its-phases.test.cjs` copies the round's own `scripts/prepush-check.sh`
into a worktree of origin/main before it gates, so a round that changes the gate hands that tree a changed file no patch
module declares and the gate answers "your worktree has changes this patch did not make: scripts/prepush-check.sh". The
guard is about the phases, not that diff, so the prep teaches it to declare the copied script as a whole-file pair when
the bytes differ from the base's - the way a bundle round declares a file it rewrites wholesale. It is inert on a base
where the two are equal, and the guard passes either way (measured: exit 0 with the fix and exit 0 without it, 64 s each,
this box).

Guard: `tests/round14341-the-absent-pair-is-decided-against-the-commit-tree.test.cjs` (about 1 s). It builds a throwaway
repository - base carries the file, the commit deletes it, the worktree keeps it - and asks for both cases.

Shown able to fail: on the base it reports `unauthored removal in old-card.js` and exits 1 where the guard wants the
wholesale line; with the commit test put back to `[ -e "$f" ]` it fails the same way; with the new refusal sentence
removed it fails on the sentence. The existing gate suite (`tests/prepush-check.test.cjs`, 30 s budget) passes with the
fix, its five whole-file cases included.

## Round w13n - the trail check leaves the just-landed round out of the count

`Check the release trail of the last twenty-five app rounds` runs inside package-release.yml, on the newest merge's own
release - so the round it counts first is the round whose release this very run is creating. It had not been created yet,
the check called that a hole, and every merge went red on it in public: v90.2's release was created at 15:25:54Z after two
runs for it had already failed, and the same check passed locally minutes later.

The newest round is left out by default and the line says which one and why. The rounds behind it are checked exactly as
before - that is the half that found v87.9's missing release.

Guard: tests/round14358-the-trail-check-leaves-the-just-landed-round-out.test.cjs (about a second). The workflow's own
setup: a release list where every tag has a release except the newest round's. With it the newest round is a hole when
nothing skips it, is not one by default, and the skip can be turned off - so a real hole behind it is still reported.

## Round w13o - the gate is asked about the commit the landing will make

scripts/prepush-check.sh decides a declared-absent file on the commit when it is given one (--commit SHA, line 157) and on the
worktree otherwise. land.py never passed it, and a landing commits through the API - so a round that retires a bundle, with the
module declaring the file absent, was judged against a worktree that still held it: the absent branch was skipped and every line
of the retired file came back as "unauthored removal". w10's 14327 stopped twice on exactly this.

The landing now builds the commit it is about to make with local plumbing (git read-tree, git add -A, git write-tree,
git commit-tree) and passes its sha. The commit is local and unreferenced - asking the question pushes nothing - and if it
cannot be built the gate runs exactly as before.

Guard: tests/round14360-the-gate-is-asked-about-the-commit.test.cjs (about a second). It builds a tree in which a bundle is
retired and asserts what the gate will read: the commit does not carry the retired file, does carry its deletion, still carries
a file the round keeps, and the gate command carries the sha.

## Round w13p - inside the lock, the module is rebuilt from the tree the landing will gate

Tonight's refusals are one sentence in different words: "the patch module writes rounds/NUMBERS.md from a base that is not this
tip", "docs/lane-notes.md declares c954cc88, tip holds ca9e0c54", "the version went back". The lane builds its module against
the base it started from; the lock hands the round a newer base, the prep re-applies the change onto it, and the module still
declares the old tree's bytes.

The lander now rebuilds the module where the base moves - after the in-lock re-prep and after --reapply, before the gate - with
scripts/mkpatch.py, which takes the base hash from the base it is given and the result hash from the worktree as it stands. The
module then describes exactly the tree that is gated and merged. A module that cannot be rebuilt leaves the round's own module
in place and the landing goes on.

Guard: tests/round14363-the-module-is-rebuilt-from-the-tree.test.cjs (about a second). It builds a module against a base, changes
the tree the way a re-apply does, and asserts the module's own declaration afterwards: the result hash is the file as this tree
holds it and the base hash is still the base's. Red on the base, where nothing is rebuilt.

## Round w13r - the commit the gate is handed carries the round's deletions

Round 14360 gave the gate the commit the landing will make. w8's 14362 showed it wrong for a bundle relink: the round retires
app-1.14aa991c94.js through --delete, the landing commits that deletion through the API, and the file stays on disk - so
git add -A saw it present, the commit carried it, and the gate answered "the worktree has changes the commit 158f937f does not
contain: app-1.14aa991c94.js". Four shapes of that round failed on the same line.

The round's delete list is now removed from the throwaway index before the tree is written, so the commit the gate reads is the
commit the landing makes.

Guard: tests/round14366-the-gate-commit-carries-the-rounds-deletions.test.cjs (about a second). The retired bundle stays on disk,
the delete list names it, and the commit is asked three questions: it does not carry the retired file, it carries the deletion,
and it carries the bundle the round adds. Red on the base, where the commit carries the file.

## Round w13s - the landing lock is read and given back over the git protocol

Round 14335's own tally: 150 API calls for one landing, 133 of them the lock. The release alone is four - two reads to learn
whose lock it is, a delete, and a read-back - and every one of those questions is a git question. Git traffic is not charged to
the shared budget, and that budget is the fleet's ceiling (w19 and w2 both lost landings to it with their work green).

The release now asks git: the ref's sha from ls-remote, its commit message from a fetch of that one commit, the delete as a push
of a delete, and the read-back as one more ls-remote. A remote that cannot answer falls back to the REST path exactly as before.

Guard: tests/round14373-the-lock-is-given-back-over-git.test.cjs (about a second). It runs both helpers against a real bare
remote - a lock ref pushed, read, dropped, read again - so a helper that still asked the API could not pass.

## Round w13v - the absent pair for a retired file comes from the landing's own base

Three lanes hit the same abort - the patch module does not declare the deletion of app-1.<hash>.js, so the gate has no hash pair
to authorise the removal - and the hash changed with every attempt, because a bundle's name follows its content and the content
follows the base. The lane's prep writes the pair for the base it prepared on; by the time the landing gates, the base has moved
and the pair names a blob that is not in it.

The lander writes those pairs itself, from its own base: for every path in --delete it reads git rev-parse <base>:<path> and
appends WHOLEFILE_<n> = "<path> <sha> absent", replacing a stale pair for the same path when the round brought one. It runs where
the module is rebuilt, so the module the gate reads describes the tree and the base the landing will use.

Guard: tests/round14384-the-absent-pair-comes-from-the-landing-own-base.test.cjs (about a second). A module carrying a stale pair,
a base whose blob differs, and the pair written afterwards - asserted against the blob sha the base really has.

## Round w13v - the absent pair for a retired file comes from the landing's own base

Three lanes hit the same abort - the patch module does not declare the deletion of app-1.<hash>.js, so the gate has no hash pair
to authorise the removal - and the hash changed with every attempt, because a bundle's name follows its content and the content
follows the base. The lane's prep writes the pair for the base it prepared on; by the time the landing gates, the base has moved
and the pair names a blob that is not in it.

The lander writes those pairs itself, from its own base: for every path in --delete it reads git rev-parse <base>:<path> and
appends WHOLEFILE_<n> = "<path> <sha> absent", replacing a stale pair for the same path when the round brought one. It runs where
the module is rebuilt, so the module the gate reads describes the tree and the base the landing will use.

Guard: tests/round14392-the-absent-pair-comes-from-the-landing-own-base.test.cjs (about a second). A module carrying a stale pair,
a base whose blob differs, and the pair written afterwards - asserted against the blob sha the base really has.

## Round w27 (app) - only the sort chip that is in effect names an order

Watch later has two sort chips and one list. Measured on the tip (app-1.d687045895.js) with four videos: Delta 600 s,
Alpha 60 s, Charlie 1800 s, Bravo 300 s.

| pressed | the list | A to Z chip | length chip |
| --- | --- | --- | --- |
| nothing | Delta, Alpha, Charlie, Bravo | "Sort A to Z" | "Sort by length" |
| Sort A to Z | Alpha, Bravo, Charlie, Delta | "Sort: A to Z" | "Sort by length" |
| Sort by length | Alpha, Bravo, Delta, Charlie | **"Sort: Z to A"** | "Sort: shortest first" |

The third row is the defect: the list is by length and the A to Z chip is naming an order it is not in. Pressing that
stale chip then sorts A to Z - the opposite of what its own label says - so the two chips together cannot tell a person
which order the list is in, and one of them is wrong either way.

After the fix the chip that is not in effect goes back to its action label ("Sort A to Z" / "Sort by length"), the chip
that applied the order keeps its state label, and both survive a reload. Each chip's undo puts the other chip's state
back the way it was, so an undo is still a whole undo.

Guard: `tests/round14400-only-the-sort-chip-that-is-in-effect-names-an-order.browser.cjs` (about 20 s). It reads the
order the rows are drawn in and both chips' own words, presses A to Z, then length, then length again, and reloads.

Shown able to fail: on the base it reports
`and the A to Z chip does not claim the order the list is not in: Sort: A to Z`.
With the mirror removed from the length handler alone it fails the same way, which is the half of the fix that matters.

## Round w13m - the split is the default: the gate runs outside the lock

The landing lock was the fleet's ceiling, not the lanes' work. A landing took it before the prep and held it through the
prep, the round's tests and the gate - 95 to 120 s measured - while w8's three attempts died waiting for it and w3 counted
about fifty polls without a free one. None of that half touches anything another lane holds.

`split_plan(args, gate_ran, gate_base, report_base)` decides once: a landing whose own gate ran in this call is split, on
the base that gate used, exactly as a `--from-gate` call was; a call that never merges, a round with no `--prep` (it cannot
re-apply itself onto a base that moved) and `VP_FAST_MERGE=0` all keep the one-piece landing. `split_action` answers the
second question: a base that moved during this call's own gate falls back to the one-piece path - the lock is taken, the
round is re-applied onto the live tip and gated there - instead of stopping, because stopping spends a whole call to learn
that main moved. A two-call `--from-gate` landing still stops on a moved base: it spent no prep on that tree.

Guard: `tests/round14397-the-gate-runs-outside-the-lock.test.cjs` (about 2 s). It drives both decisions through the real
functions, checks the default and the kill switch, and checks the landing asks them. Red on the base with AttributeError
(there is no split_plan at all).

## Round w13s - a comment or a docs file does not put a guard in the sample

--guards-subset keeps every guard whose source names one of the landing's files, and "names" meant the substring appears
anywhere: in a comment, in a synthetic module string, in an assertion's expected list. w3 measured a two-file round drawing
70 guards; w8's bundle round drew 163, so the call ended at 150 s and the landing never finished. A guard that mentions a
docs file cannot be broken by a change to that docs file.

Two narrow changes: docs/**, rounds/**, *.md, package.json and package-lock.json are not match keys at all, and the match
reads each guard with its C-style comments removed, so a path in a comment no longer counts. The subset then answers the
question it was built for - which guards could this change break.

Guard: `tests/round14408-a-comment-or-a-docs-file-does-not-put-a-guard-in-the-sample.test.cjs` (about 1 s), red on the base.

## Round w27 (tooling) - the library's search, sort, filter and empty states, pinned

Four seams in the library lane were measured on the tip (2026-12-26, app-1.cf48fbebe5.js) and found clean. They are
guards now, one file each, because each one is a sentence a later round can quietly make false.

| seam | what was measured | guard |
| --- | --- | --- |
| search + sort | six saved videos, a word matching all six, then Sort A to Z and Sort by length: the order follows the sort inside the search and "Showing 6 of 6" holds through both | `round14423-a-search-and-a-sort-work-together.browser.cjs` |
| filter + search | the same six with three watched: "clip" plus Only unwatched draws 3 rows in Watch later and 3 in History, and the line reads "Showing 6 of 6 · Watch later 3 · History 3"; narrowed to Watch later it reads "Showing 3 of 3 · Watch later 3" | `round14423-a-search-and-a-filter-together-print-the-numbers-on-the-screen.browser.cjs` |
| zero results | "zzzz" says "Nothing matches. Try another word."; the same word scoped to an empty Favourites says "Nothing in this list yet. Clear the search to see how to fill it."; the word stays in the box across the scope change and the sentence follows it back | `round14423-a-zero-result-says-which-kind-of-empty-it-is.browser.cjs` |
| filter emptied the list | two saved videos, both watched, Only unwatched on: the empty row reads "Everything here is watched. Turn the filter off to see the full list." and the chip it names reads "Only unwatched: on" and brings both rows back | `round14423-an-empty-list-names-the-filter-that-emptied-it.browser.cjs` |

Nothing here was broken. The measurements were re-read once before they were written down: the first reading of the
filter case counted only Watch later's three rows and called "Showing 6 of 6" a lie, and History's three rows are three
more videos on the same screen - the sentence was true.

Each guard was shown able to fail on the tip, by taking the behaviour it measures out of the bundle and putting it back:

- the A to Z handler made to return early while the search box holds a word -> "Sort A to Z works while the box holds a
  word: [Foxtrot, Echo, Delta, Charlie, Bravo, Alpha]"
- the Only-unwatched chip made not to repaint the list -> "the filter leaves three rows in Watch later: {later: 6, ...}"
- the empty-list sentence replaced by the no-match one -> "a list with nothing in it says that, not that the word
  missed"
- the filter-empty sentence replaced by the no-match one -> "the empty row names the filter as the reason"

## Round w13q - the absent pair carries the content's sha256, not git's blob id

The gate authorises a deletion with `WHOLEFILE_<n> = "<path> <base sha256> absent"`. land.py wrote that pair from
`git rev-parse <base>:<path>`, which is git's own blob id - a sha1 - so every pair it wrote was a hash the gate could never
match, and a landing that declared a deletion was refused for not declaring it. w6 traced the format; w2, w24, w9, w6 and
w8 all died on that refusal, and it was one root behind most of tonight's aborts.

`absent_pairs_from_base` now reads the base's bytes (`git cat-file blob <base>:<path>`) and hashes them with sha256, exactly
as scripts/mkpatch.py hashes a file it can see. Guard:
`tests/round14422-the-absent-pair-carries-the-content-sha256.test.cjs`, driven against a real repository - a stubbed git
would pass while writing a number no tree has - and red on the base, where the pair is a sha1.

## Round w13f - a guard that cannot fetch origin skips instead of failing

round11608 failed inside the guard pool at 4.2 s with "Command failed: git fetch -q origin" and passes alone. Under load
several guards fetch the same repository at once, the fetch exits non-zero, and the guard threw - so a busy box stopped
landings for a reason that was never about the landing. Its own header already says a guard that fails only when the box is
busy measures the box.

A fetch this box could not complete is a skip with its reason now, exactly as a fetch that never answered already was. The
skip is about fetch alone: every other git command still throws, so a real fault is still a red. Guard:
`tests/round14427-a-guard-that-cannot-fetch-skips-instead-of-failing.test.cjs`, which runs four copies of the guard at once
and requires every one to end at status 0 - the pool's own condition, not a single quiet run.

## Round w27 (app) - the undo of Restore picked puts Watch later back

Measured on the tip (696ab903, app-1.ea53202361.js): forty-eight videos in Watch later, three on the Archived shelf,
Pick many -> All -> Restore picked. The screen says "Back in Watch later (2)" and the store holds 50 - correct. Then
Undo says "Archived rows brought back" and the shelf really does come back to its three rows, but Watch later stays at
50: the two restored videos sit in both lists and Watch later keeps two rows it should have given up, on its own cap.

| what the person sees | before the fix | after |
| --- | --- | --- |
| shelf after Undo | 3 rows | 3 rows |
| Watch later after Undo | 50 (the cap, with the undone rows still in it) | 48 |
| the undone row | in Watch later and on the shelf | on the shelf only |
| after a reload | 50 / 3 | 48 / 3 |

The cause is the library write's own merge (round 14155's fresh-write marker): a row this tab wrote in the last fifteen
seconds is kept against a store that does not carry it, because that is how a row another tab lost is saved from being
read as a removal. The undo removes two rows this tab wrote two seconds earlier, so the merge put them straight back.
The undo now says the removal is deliberate - `libWroteDrop7472(ids)` clears the marker for exactly those rows - before
it writes. The control is unchanged and pinned: without the undo the same steps still leave 50 in Watch later.

Guard: `tests/round14401-the-undo-of-restore-picked-puts-watch-later-back.browser.cjs` (about 40 s). It runs the restore
once as a control (50, shelf 1), then again with the Undo, and reads the store rather than the page - then reloads and
reads it once more, so a page that merely repainted cannot pass.

Shown able to fail: on the base the guard reports
`and Watch later goes back to 48, not 50 - the row is in one list, not two: {"later":50,"arch":3}`.

## Round w13c - the count-line guard carries its own two clips

`tests/round12521-the-count-line-counts-the-copy-that-works.browser.cjs` read `/tmp/clip.webm` and `/tmp/clip2.webm`, two
files that existed on one box. On a clean machine it died on ENOENT before measuring anything, and because it names a file
every bundle round touches, it stopped every bundle round that sampled it.

The guard carries its own two clips now - a 0.2 s black frame and a 0.3 s white frame, VP8 in WebM, 16x16, written into a
directory of its own at startup - so it has its fixture wherever it runs. Measured with no /tmp/clip.webm present: the
guard passes and reports the count line it is about ("Offline files: 1 - 0.7 KB of 250 MB" after one copy's bytes are gone).

## Round w13v - the version is allocated inside the lock

A version allocated before the lock is allocated against the base, not against main. Two lanes that prep on one base derive
the same number, the first claim wins, and the second round refuses and is run again. Main's own history shows the worse
case: 14405 carried 92.0.0 at 00:46, 14269 carried 91.6.0 at 00:55, 14400 carried 91.9.0 at 01:02 - versions that go
backwards, because the tag follows package.json.

The allocation moved to where the lock is ours and the commit is about to be built: after take_lock, before
check_version_free. The write into package.json is unchanged - _keep_ledger_row still does it after any re-apply, which is
the only moment the tree the commit is built from exists. Guard:
`tests/round14433-the-version-is-allocated-inside-the-lock.test.cjs` drives the order in the source, checks that the early
block only reads a version a ref names, and drives the function's three answers; red on the base.

## Round w13p2 - the merge does not wait for the Pages preview

The Cloudflare Pages preview starts on every push and takes about 80 s. The landing waited for it before asking for the
merge, and in that window the fleet moved main: the pull request's base went stale and the merge came back 405 after a wait
that bought nothing - and the round was re-applied, which cost a prep, a gate, a test and another lock. w17 lost a round
twice to it, w14's chain timed out on the lock three times, w4 lost five attempts.

The deploy happens AFTER the merge, on main. It cannot be a correctness gate on the merge itself, so no landing waits for it
now: the check still runs and still reports, and the log says the landing did not wait rather than leaving it silent.
--pages-watch asks the old wait back for a lane that wants to see the preview first. Guard:
`tests/round14437-the-merge-does-not-wait-for-the-pages-preview.test.cjs`, red on the base.

## Round w13r - the four guards that are red on clean main

round11618, round13292, round13601 and round13757 all name scripts/land.py, all fail on clean main, and every landing that
samples them shows 5-7 reds that are nobody's change - which is how a real red hides.

- 11618 and 13292 parse land.py's stdout as JSON, and round 14335's API tally printed there at exit ("Unexpected token
  'l'"). A measurement is not the program's output: the tally goes to stderr now.
- 13757 refused a call site that passes tok, because tok used to be assigned below it. Round w13v moved the call site
  below the lock, where tok IS assigned, so the fact it holds is the order: whatever local the call site passes has to be
  assigned above it.
- 13601's fixture guards named index.html in a comment, and round 14408 made a comment stop counting as a mention. The
  fixture names the file in its code now, the way a real guard does.

## Round w13b2 - a driver sample that does not fit is trimmed to the call

A declared GUARD-BUDGET is a ceiling, not a measurement. w16's 14434 drew ten driver guards that declare 120 s between them
(round12602 40 s, round8508 30 s, round11608 15 s) and aborted with "this round's own sample does not fit this call" - while
the same guards measured 12.4 s, 1.9 s and 7.4 s on the day. Only the second tier was ever trimmed; the drivers ran or the
landing died.

trim_drivers(dchosen, always, left_in_call, budget) prices every driver and keeps what fits: a guard whose own file this
round ships always runs, the rest run in ascending declared cost, and the ones left out are named for the nightly sweep. The
refusal stays for the case where even that cannot fit. Guard:
`tests/round14445-a-driver-sample-that-does-not-fit-is-trimmed.test.cjs`, red on the base.

## Round w13u - a spent call budget does not skip the decision that the round can carry on

round11618 was red on clean main for a real reason: a round writing app-1, meeting the landing lock held on app-5, stopped
with the wait-it-could-not-get sentence instead of carrying on beside the holder. The wait clock that 14103 put at the top
of the acquire loop fires before the refusal path, so a call whose budget was already spent never read who held the lock -
and the disjoint decision, the mine-self decision and the corpse break all sit one refused create past that point. The
give-up now needs the holder read once, so the one refusal that decides comes first; a round that must really wait still
stops with the same sentence. The guard's own registration assertion was also wrong - it counted the take's offset twice -
and now measures from the function. Guard: `tests/round11618-two-bundles-land-side-by-side.test.cjs`, red on the base.

## Round w27 (tooling) - the Continue card's saved positions, pinned

Four more seams in this lane, measured on the tip (2026-12-26, app-1.cf48fbebe5.js) and found clean. Each is a guard
now, because the card's numbers and its rules are what a person plans a break around.

| seam | what was measured | guard |
| --- | --- | --- |
| the numbers | history at 120 s of 600 and 60 s of 900 draws "2:00 / 10:00 · 8 min left" and "1:00 / 15:00 · 14 min left", and the line above them reads "Total left: 22 min · 2 videos" | `round14447-the-continue-card-prints-the-numbers-its-rows-are-in.browser.cjs` |
| the five-second line | a row at 297 s of 300 is not on the card; one at 120 s of 600 is. The card's own rule is `t < dur - 5` (with the finished-at preference able to make it earlier), and a video three seconds from its end is finished | `round14447-a-video-three-seconds-from-its-end-is-not-offered.browser.cjs` |
| the ten-second floor | a row saved at position 0 is not offered; the card's rule is `t >= 10`, so a video saved without being started is not something to continue | `round14447-a-video-saved-at-position-zero-is-not-offered.browser.cjs` |
| the ten-second jog | pressing the row saved at 2:00 opens the player at `start=110` and raises "Started 10 seconds early to jog your memory" - both halves in one guard, because a jog with no word is a lie and a word with no jog is a promise the player does not keep | `round14447-a-row-saved-at-two-minutes-opens-ten-seconds-early-and-says-so.browser.cjs` |

Each guard was shown able to fail:

- the card's five-second line removed (`t < dur - 5` -> `t < dur`) -> "the video 3 s from its end is not - five seconds is the line: ... Nearly done clip 4:57 / 5:00 · 3 sec left"
- the ten-second floor removed (`t >= 10` -> `t >= 0`) -> "the one saved at position 0 is not: ... Untouched clip 0:00 / 6:40 · 6 min left"
- the numbers guard seeded at 180 s instead of 120 -> "and it prints 2:00 of 10:00 with 8 min left: Halfway clip 3:00 / 10:00 · 7 min left"
- the jog guard seeded at 180 s -> "the row says the saved position is 2:00: Halfway clip 3:00 / 10:00 · 7 min left"

## Round 14431: the Undo's second cases, pinned

Round 14401 fixed one Undo of "Restore picked" putting the rows back. The cases around it were measured by hand
(`/tmp/undoA.cjs`, `/tmp/undoD.cjs`, `/tmp/undoE.cjs`) and all held, so this round pins them instead of changing them.

- The same rows restored and undone twice in a row: 48/3 -> 50/1 -> 48/3 -> 50/1 -> 48/3, no duplicate ids in the
  store, and after a reload the shelf holds all three and Watch later 48.
- Two rows move under one Undo and the sentence names the two ("Back in Watch later (2)").
- When the Undo window closes the app adds the reason if - and only if - a row really stayed. At the cap of 50, three
  shelf rows move two and leave "Arch Three" behind, so "Some stayed archived - Watch later is full (50 videos)." is
  true there; with room (40 in Watch later) all three move, the shelf is empty and no extra sentence appears.

`tests/round14431-the-undos-second-cases-hold.browser.cjs` asserts both directions of that sentence, so a fix that
simply drops it fails here as surely as one that always prints it. Shown able to fail on its own: with the sentence
forced on (`if (true)`) the run stops at "nothing stayed, so nothing claims it did"; forced off (`if (false)`) it stops
at "so the sentence names what happened"; the bundle was restored byte for byte after each.

## Round w13p - the version the landing allocates is written into its commit, and read back from the merge

The version is allocated inside the lock, after the row and the file list were settled outside it, and the fast merge path
never settled them again - so put_version_in_tree never ran and the commit carried the base's version. 14439 (merge 6b1d1f9eac)
and 14448 (merge 8ac7038db) both merged that way: app code on main, package.json untouched on both sides, no tag. The row and
the file list are re-established after the allocation now, and before anything is tagged the merge's own package.json is read
from GitHub and compared with the version this landing was given. Guard:
`tests/round14463-a-version-the-landing-wrote-is-in-the-merge.test.cjs`, red on the base.

## Round w13d - a version behind the registry latest publishes under its own dist-tag

v87.9 is tagged, has a Release, and the registry never took 87.9.0: the publish step refused any version below the
registry's latest, because publishing it as latest would move that tag backwards. The refusal was right about latest and
wrong about everything else - a round that shipped became a hole in the release trail, every Package-and-release run since
reports it, and that red skips verify-tip, so the gate is not dispatched after releases.

scripts/release-dist-tag.sh answers one question: the dist-tag this version publishes under, or nothing when it may take
latest. A version behind latest publishes as legacy-<version>: the registry holds the version, latest does not move, and the
trail closes. The publish step asks it and passes its answer, and the refusal that lost 87.9.0 is gone. Guard:
`tests/round14474-a-version-behind-latest-publishes-under-its-own-tag.test.cjs`, red on the base.

## Round w13f - a release run fetches one tag, confirms it, and can borrow main's scripts

Six publish runs ended cancelled after 11 to 18 minutes in actions/checkout fetching 450 MB of history for one tag. The
workflow now fetches one commit plus the tags, confirms the tag with ls-remote before fetching anything, takes a `scripts_ref`
input (empty by default - the tag's own scripts; main for a repair, where only scripts/ comes from that ref and the package is
still built from the tag), and reports a release-trail hole as a warning instead of failing a publish that already happened.
Guard: `tests/round14478-a-release-run-fetches-what-it-needs.test.cjs`, red on the base.

## Round w13d - a publish already in the queue is waited for, not dispatched again

The package-and-release workflow serializes every publish on one concurrency group. A landing that dispatches while a run is
queued only joins the queue behind it: six runs ended cancelled after 11 to 18 minutes in actions/checkout and four more sat
pending behind them. The landing now reads the workflow's own runs first - a queued, pending or in-progress run is the Release
on its way, and it says which one it is waiting for. An unreadable queue is not a dispatch either: the tag is cut and the
Release is owed.

Two smaller lander defects ride with it, both named by main. A guard that fails now carries its last twenty printed lines into
the log and into the lane's sentence, so a lane is not left reading "failed (0.0 s, exit 1)" with no reason. And a transient
server answer - 499, 500, 502, 503, 504, or a connection error - is retried once after three seconds, but only where repeating
the request cannot double an effect: a GET always, a GraphQL read yes, and a merge, a push or a ref write never, because the
server may already have acted on the first one.

Guards: `tests/round14485-a-publish-already-queued-is-not-dispatched-again.test.cjs` and
`tests/round14485-a-failed-guard-says-what-it-printed.test.cjs`, both red on the base.

## Round w13c2 - a re-applied tree that carries the gated bytes skips the second test and the second gate

The split gates and tests outside the lock, then re-applies inside it and used to re-run both. The landing now records the
sha256 of every touched file before the lock and compares the re-applied tree with it: identical bytes mean the proved result
still stands, so only the push and the merge are left in the window. Any difference keeps the old path - tests and gate again -
and names the files that differed. Guard:
`tests/round14489-a-reapplied-tree-that-carries-the-gated-bytes-skips-the-second-gate.test.cjs`, red on the base.

## Round w13c2 - a re-applied tree that carries the gated bytes skips the second test and the second gate

The split gates and tests outside the lock, then re-applies inside it and used to re-run both. The landing records the sha256
of every touched file before the lock and compares the re-applied tree with it: identical bytes mean the proved result still
stands, so only the push and the merge are left in the window. Any difference keeps the old path - tests and gate again - and
names the files that differed. Two fleet-blocking defects ride with it: a commit made through the API stub carries what the
fixture tree carries (the refusal that made round13097 red on clean main), and a round's own new test file is a sample
candidate by name, which it never was. Guards:
`tests/round14508-a-reapplied-tree-that-carries-the-gated-bytes-skips-the-second-gate.test.cjs`, and round13097 - red before
this round - now green.

## Round round14492: the Recommended shelf says how many files it shows

The shelf keeps up to 40 files in `vp-lphist.v1` and drew eight rows. Measured on the tip (2026-12-26, app-1.fcf169fe1b.js), seeded straight into the store and read off the card: twenty files open, eight rows - file19 down to file12 - and the card carried no line and no control about the other twelve. Twelve files a person had opened sat on their device and no surface said so. The 40-file cap has said which file it forgot since round 9442; the eight it does not draw had said nothing.

The short shelf stays at eight - it is a suggestions card, and eight is the shape it has held since round 505. What changes is the sentence: with more than eight files the card reads `Showing 8 of 20 files` under the list and offers one chip, `Show all (12 more)`, which draws the rest and turns into `Show less` - the words Watch later, favourites and history already use for their own fold, so the shelf folds in the app's voice rather than a new one; open, the line reads `Showing all 20 files`. Eight or fewer files and the card says nothing extra - no line, no chip.

Measured after the fix, same seed: 8 rows + `Showing 8 of 20 files` + `Show 12 more files`; pressed, 20 rows + `Showing all 20 files` + `Show less`; pressed again, back to 8 and `Showing 8 of 20 files`; with 3 files, 3 rows and no line and no chip. Both lists are read to the end now, so the number is the shelf's own count, not the number that fitted: the four saved-place rows still come first, the history rows still sort by opens then by time, and the slice is what the card draws.

Test: `tests/round14499-the-shelf-says-how-many-files-it-shows.browser.cjs` - twenty seeded files, the card's own words, the chip pressed twice, and a three-file control.

## Round w13c - a lost version claim takes the next version instead of spending the round

A version lost between the read and the claim aborted the whole landing, and three lanes lost attempts to it tonight. The
next version is what the abort told the lane to go and get, and the landing already holds the lock that makes the version
space safe to read again - so claim_version makes up to three tries, re-reading the next free version each time, and says
which version it lost. Three collisions in a row still stop in the old words. Guard:
`tests/round14515-a-lost-version-claim-takes-the-next-one.test.cjs`, red on the base.

## Round w13b - the page's bundle pointers are regenerated from the tree, not copied

Every bundle round changes the same one line of index.html, and a round that declares index.html as a whole file carries a
copy taken before it waited for the landing lock. Another lane's relink lands while it waits, the copy names the bundle the
tree no longer has, and the landing is refused for a conflict that is not about its own work - w21's kit blocked twice on
exactly that line. The name is not a thing a round should be copying: it is a fact about the tree the landing commits. So
`carry_bundle_pointers` reads the app-N bundles the tree carries and rewrites the page's script src lines and
`scripts/bundles.manifest` from them, after every prep (first run, in-lock re-apply, merge-conflict retry), before the gate
and the commit, and carries the paths it wrote even when the round's file list does not name them. Two files for one number
is refused, because a relink deletes the bundle it replaces. Guard:
`tests/round14516-bundle-pointers-regenerated-from-the-tree.test.cjs`, red on the base.

## Round w13e - the version is written after the last prep, not before the in-lock re-apply

put_version_in_tree runs once, after the first prep and before the gate. When the base moves, the round is re-applied inside
the lock, and a prep that resets package.json takes that write with it - so the commit carries the base's version, no tag and
no Release are cut, and the round is reported as landed. 14496, 14453 and 14492 all landed that way, and every one of them
waited for the lock. Main's order is the fix: re-apply the prep, compare the bytes, write the version, commit, merge.
`reestablish_version_after_prep` runs after the re-prep decision block and before the commit, writes only when the tree does
not already carry the claimed version (so the fast path prints nothing), and the landing carries the path it wrote. Guard:
`tests/round14518-version-written-after-the-last-prep.test.cjs`, red on the base.

## Round w13h - the lock is claimed over git, and a landing does not start below the budget floor

One landing spent 208 API calls tonight, about 130 of them on the lock: 36 creates, 35 reads of the lock ref, 29
heartbeats. The lock commit is a message and a tree this worktree already has, so `lock_commit_here` builds it with
`git commit-tree`, and `push_lock_ref` claims the ref with one `git push` - a rejected push is the same fact a refused
create reported, so the wait and the refusal path are unchanged. The wait already reads the ref over the git protocol.

And the budget: a landing that starts below the floor dies half way, after the guards, the tests and the gate are paid for.
The first response a landing gets carries the numbers, so `budget_note` reads them and stops before anything is spent -
"the GitHub API budget is low: N request(s) left and the window resets at HH:MM ... Nothing was claimed, locked, committed
or merged". Guard: `tests/round14543-the-lock-is-claimed-over-git.test.cjs`, red on the base.

## Round round14548: the unwatched count reads the same two places the row badge does

The Watch later and Favourites headings carry a count and a time: `Watch later2 unwatched · 15 min`. The rows under them badge `Watched` when either the item's own `done` flag is set **or** the video's Recently-watched row says it is finished. The heading asked only the second question. Measured on the tip (2026-12-26, app-1.44a166bc93.js): a Watch later row carrying its own `done` drew the badge and the line above it read `Watch later2 unwatched · 15 min` - two unwatched claimed over two rows, one of them badged watched, with that row's five minutes inside the fifteen.

Reachable state: the row's own Mark-watched chip writes a Recently-watched row, and the heading then follows it (measured: pressing it moved the line from `2 unwatched · 15 min` to `1 unwatched · 10 min`). A row carrying its own flag is the shape the badge already honours - the app's reader asks `item.done || hInfo.done` - so the two readers are one reader here, and the count cannot disagree with the badge beside it whatever wrote the flag.

Measured after the fix, same seed: one row badged watched and the line reads `Watch later1 unwatched · 10 min` - one video, its own ten minutes. The control, the same two videos with no watched row: no badge, and `Watch later2 unwatched · 15 min`.

Test: `tests/round14496-the-unwatched-count-reads-the-row-badge.browser.cjs` - it seeds the store the badge reads, reads the badge and the line on the same screen, and repeats the pair as a control.

## Round w13j - the lock push carries the token, and the retry's lock wait is bounded

Two failures from the same night. First: `git push origin` reads the remote from config, and a lane's clone has no
credentials - so the lock claim died with "fatal: could not read Username for 'https://github.com'", and every lane that
took the lock early was stuck. The tag push already carries the token in its URL; the lock push does the same now, and
scrubs the token out of anything it reports. Second: 14556 sat on a held lock for eighteen minutes while the tip moved
three times, because the RETRY take of the lock waited like a first take. The first take may wait out a landing - nothing is
proved yet - but a retry has already been proved, so it waits LOCK_RETRY_WAIT (90 s) and then says the round goes back to
the queue. Guards: `tests/round14570-the-lock-push-carries-the-token.test.cjs` and
`tests/round14570-the-retry-lock-wait-is-bounded.test.cjs`, both red on the base.

## Round 14597 (w12): the saved searches were deleted at every load

The store's reader parses an array of strings, but round 14510 added vp-saved-searches.v1 to the corrupt-store cleaner's
object-only list. An array was therefore damage: at load the bytes were copied to vp-corrupt-vp-saved-searches.v1, the key
was dropped, and the person was told "Could not read your saved searches. Starting fresh." Measured on a clean profile with
["lo fi study", "gujarati bhajan"]: one load left the key null, the copy holding the exact bytes, and the saved-search row
showing only its own button. The key is out of that list now; the reader still treats anything that is not an array of
strings as no saved searches, so nothing else changed.


## Round round14598: a list's own sort chip must not put back the rows the search hid

The library search box hides the rows that do not match the word. Measured on the tip (2026-12-26, app-1.7803fe49c8.js): four videos in Watch later, `alpha` in the box, and the card drew one row under the sentence `Showing 1 of 4 · Watch later 1`. One tap on the card's own `Sort A to Z` chip and the card drew all four rows again - alpha, bravo, mike, zebra - while the box still held `alpha` and the sentence still said `Showing 1 of 4`. Three rows the search had hidden came back, and the count over them did not move. The queue's own sort chip does not do this.

Cause: the search pass (`applyLibSearch`) hides painted rows after a list is built; the card's sort chip repaints its list through a narrow helper (`renderLaterOnly13375` -> `paintLater11358`) that rebuilds every row and never re-runs the pass. Continue watching already re-runs the pass after a repaint (round 5627) for exactly this reason.

Fix: the narrow repaint re-runs the search pass when the box holds a word, behind its own re-entry guard, so a repaint cannot put a filtered-out row back on screen.

Measured after the fix, same seed: `alpha` leaves one row, the card's sort chip leaves it one (`Showing 1 of 4 · Watch later 1`), a second tap leaves it one, and clearing the box shows all four in the order the chip chose (zebra, mike, bravo, alpha) - the chip still sorts.

Test: `tests/round14598-the-sort-chip-brings-back-the-rows-the-search-hid.browser.cjs` - it seeds the four titles, types the word, presses the card's own chip and reads the rows, the box and the sentence on the same screen.

## Round round14466: the cap does not keep the file it dropped

Measured on the tip (2026-12-26, app-1.ee5bfc39.js): forty files on the Recommended shelf, and a saved place on the oldest of them. Opening one more file made the card say `Recommended holds 40 files - k00.mp4 dropped off it.` and the same card still listed `k00.mp4`, as a `Continue from 0:30` row - its percentage gone, because the length it read was on the row the cap had just dropped. The place itself stayed in `vp-lp-pos.v1`: the store kept a row for a file the shelf no longer listed, which is the leak round 12867 closed and round 13031 re-checked.

The cause is a key shape that moved under the comparison. `gone505` holds history keys, and since round 13391 those are `file:<name>|<size>|<modified>`. The cleanup loop strips the place key down to its bare name and asks `gone505.indexOf(name)` - a bare name against identity keys, so it never matched and `posGone505` stayed 0. Round 13031's note ("the history holds bare names") was true before 13391 and has not been true since. The dropped keys are read for their names now (`gone505.map(histName505)`) and the place goes with the row the cap forgot, which is the rule the shelf's Hide row already follows.

Measured after the fix, same seed: the sentence names k00.mp4, the card holds no k00.mp4 row, and the place store is empty again. The control, one file short of the cap: no sentence, and k00.mp4 is still there as `Continue from 0:30 · 50%` - a fix that simply dropped places would fail that half.

Test: `tests/round14498-the-cap-does-not-keep-the-file-it-dropped.browser.cjs` - its own clip in `tests/fixtures/w27-cap-clip.mp4`, forty seeded files at the cap and thirty-nine under it.

## Round 14604 (w12): a refused import must leave the rows already on the device alone

Round 10413 proves a refused import does not count rows it did not keep, and 14028 proves it says the browser refused the
save. Neither seeds anything on the device first, so neither can see the other half of the same promise: the rollback has to
put back the rows the device already held, not an empty map. Measured with all four stores refusing the write and the
rollback aimed at {} instead of the pre-import snapshot - 10413 and 14028 both stayed green while the person's own moment,
note, lyric and sync line left the screen. The new guard seeds one moment, note, lyric and sync line, imports a file with
different rows, and asserts the device's rows are byte-identical afterwards, the moment list still shows its two rows, and no
refused store is counted as restored. It is red under that mutation and green on the app as it stands.

## Round 14618 (w12): the import undo record is a pair, and one guard could not tell its halves apart

Round 10408 guards the promise "put back what the last import changed and keep what was saved since". Its import record is a
pair - the state before the import and the state right after it - and the undo leaves a store alone when something was written
there after the import. With one note in one video the note typed after the import overwrites the imported one, so the record
read the same whether the second half was the state after the import or the state before it: aiming the second half at the
pre-import state left 10408 green, which is how the suite stayed quiet over a broken pair.

The new guard imports a note for one video and a moment for another, writes only the note afterwards, and then undoes. The
moment store was not written after the import, so the undo has to put it back the way the import found it: the imported
moment goes, the newer note stays. Under the mutation that aims the pair's second half at the pre-import state the imported
moment survives and the guard is red; on the app as it stands it is green.

## Round 14625 (w12): the guard health register

Nine guards were measured tonight by mutation and three more were written to be measured; the results live in
docs/guard-health.md, one line each: the guard, whether it is live or blind, the exact mutation, and what went red. The
point is that the next lane does not have to guess which guards carry weight - a green guard proves nothing until something
it names is broken. The file also carries the two shapes that made a green guard lie: a guard live for one half of a promise
and blind to the other (10413/14028/14604), and a scenario that cannot tell two states apart (10408, closed by 14618).

## Round 14633 (w12): four player guards were dead on a clean box for want of a fixture

Four guards hand the player's file input a path under /tmp - /tmp/fixture60.mp4, /tmp/fixture30.mp4 - that nothing in the
repo ever wrote. On a clean box each of them died with "ENOENT: no such file or directory, stat '/tmp/fixture60.mp4'" before
it reached a single assertion: the suite counted four guards that could not fail for the reason they name. Measured after the
helper: with /tmp empty, 14539, 14566, 14574 and 14605 each write the file they need and pass.

tests/local-fixture.cjs writes a plain PCM tone in a WAV container at those three paths, once per process, only when the file
is missing - the shape round 12883 writes for its own fixture. Each of the four guards requires it before the harness runs.

Five more guards name a fixture the same way (13997, 14122, 14200, 14205, 14268) and are not fixed here: 14200 failed its own
harness on the box while this was measured and 13997 produced no verdict, so their fixture shape needs its own measurement
before anything is claimed about them.

## Round 14647 (w12): the file the player floats had no picture

14205 presses q with a device file open and expects picture in picture, and it failed even after round 14633 gave it a
fixture - because that fixture was a tone in a WAV container with no video track. A file with no picture has nothing to
float: the app hides the PiP button for it (round 9805) and the key falls through, so the guard read as a broken promise
while the fixture was the wrong thing.

Measured: with the tone-only file, `q` left document.pictureInPictureElement null and requestPictureInPicture was never
called (the button was hidden); with a 30 s 160x120 file that carries a picture, the button is visible, q enters PiP, and
the guard passes.

The picture file lives at tests/fixtures/video-30s.b64.js as base64 - a round patch carries text, not bytes - and
tests/local-fixture.cjs writes it to /tmp/fixture-30s.mp4 when it is missing. The tone-only names stay tone-only: 13997
asks what a file with no picture says about its own controls.

## Round 14651 (w12): five more rows, and the two ways a green guard lied

The register gained five measured rows (14603, 14611, 14615, and 14268 which caught a real defect) plus two sections that
matter more than the rows: nine guards were dead for want of a /tmp fixture nothing in the repo wrote, and 14205 looked like a
guard that had drifted from the app when the app was right and its fixture had no picture to float.

## Round 14654 (w12): ten more guards were dead for want of a fixture

The same shape round 14633 fixed for the tone fixtures, in the guards that play a real video. Nine of them read
/tmp/clip.webm - scripts/make-clip.sh makes one with ffmpeg, and nothing in a test run calls that script - one reads
/tmp/clip2.webm, 14328 reads /tmp/probe.mp4. On a clean box each died before its first assertion; 12410 said it in words
("this guard needs a real webm clip at /tmp/clip.webm, and nothing in this repository creates one"), the others died with
ENOENT.

tests/local-fixture.cjs writes those three paths from the base64 files beside it, and the guards require it before they look
for the file. Measured with the clip paths emptied: 12410 now runs to its own verdict ("a saved copy survives an update"),
and 14328 passes.

9650 is not in this round: with /tmp/big.vtt written it reaches its own assertion and fails a timing threshold on this
one-core box (a keystroke measured 315/314/254/272/189 ms against a fraction of 303-417 ms). That is the box, not the
fixture, and it needs a quiet machine to judge.

## Round 14658 (w12): the clip fixture is wired in, and the patch must carry what it names

Round 14654 added the clip fixtures and said it had wired the ten guards to them; the merge carried the fixture files and
none of the wiring - tests/local-fixture.cjs and all ten guards went in as unchanged, so the guards stayed dead. A patch
that names a file and then declares it unchanged is the quiet version of a round that did nothing, and nothing in that round
noticed.

This round lands the helper and the nine guards that were measured one by one on a clean /tmp, and the prep now refuses to
finish when the patch declares any of its own files unchanged (BASEFILE_) instead of carrying their bytes.

Measured with the clip paths emptied, each guard run alone: 12410, 11814, 12478, 12508, 12523, 12526, 12557, 11614 and
14328 all reach their own verdicts and pass. Two are not in this round: 12552 could not launch a browser on this loaded box
("Target page, context or browser has been closed") and 9650 fails a timing threshold here; both need a quiet machine.

The clip itself is 30 s now, not the three seconds scripts/make-clip.sh makes: 11614 and 12557 play it while an update lands,
and a three-second clip had already ended, which the guards read as paused playback.

## Round 14659 (w12): the clip family, the not-judged pair, and a landing that carried nothing

The register now lists the nine clip-fixture guards (live again since 14658), says plainly that 9650 and 12552 are not judged
on a loaded box rather than dead, and records the lesson that cost a round: 14654 named ten files and carried none of their
bytes, so it landed as a no-op that read as done. The fix is two habits - a prep that refuses to land a file it does not carry,
and reading the merged tree after the merge.

## Round 14660 (w12): the clip family and the hollow landing in the register

The guard health register lists the nine clip-fixture guards (live again since 14658), says plainly that 9650 and 12552 are not
judged on a loaded box rather than dead, and records the lesson that cost two rounds: 14654 named ten files and carried none of
their bytes, and 14659 did the same for a docs file because its prep only checked the file was there. The fix is a prep that
writes the change itself and refuses to land a file it does not carry, plus reading the merged tree after the merge.

## Round 14666 (w12): the second pass in the register

Five guards from the rounds after the register was written, each measured the same way - green, then the subject broken, then
the bytes put back and the sha checked. 14622, 14624, 14630, 14640 and 14652 all went red; 14640 and 14652 are the
copy-and-merge family, so the data-loss guards are the ones this pass spent the browser time on. 14636 is not dead: it is a
python guard that wants the server's requirements, and the register now says so instead of counting it among the twenty.

One thing this pass taught about the method: 14630 stayed green under a mutation of `guard_slice_offset()`, because the guard
calls `guard_slice()`. The mutation has to break the function the guard actually drives, or the run says nothing.

## Round 14665 (w13): a re-prep that puts the base's bytes back is refused

w12's 14659 landed hollow. Its patch carried the docs bytes, but its prep only CHECKED the file instead of writing it, so when
land.py ran that prep again on the base inside the lock the base's own bytes came back - and the commit carried a file the
round had never changed. The landing knew: it printed "the re-applied tree does not carry the bytes the gate proved
(docs/guard-health.md)" and merged anyway. A line nobody reads is not a guard.

Now the comparison stops the landing. After the re-apply, every file the round names is read and compared with the bytes its
base carries; a named file still holding the base's bytes is a change that did not arrive, and the abort names it and says the
prep has to write the change itself rather than leave it to the patch. The round's own test drives the comparison on a temp
repo: a file at the base's bytes is reported, the same file once written is not.

## Round 14641 (w12): the player bar's clock was swallowed by its own comment

Round 14239 gave the player bar a spoken position and length built by one hour-aware clock, and wrote the function on the same
line as the comment that explains it - so the whole definition sat inside the line comment. The bar then called a name that
does not exist: with a device file open, every paint threw "clock9886 is not defined", and the spoken value the round was
about was never written.

Nobody saw it because four guards that would have: 13997, 14122, 14200 and 14268 each open a device file and each died before
their assertions for want of the /tmp fixture they name (round 14633 added tests/local-fixture.cjs for the other four). With
the fixture written, 14268 reached its assertions and reported the seven page errors; with the function on its own line it
passes.

Measured: /tmp emptied, round14268 before the fix = HARNESS-FAIL with errors ["clock9886 is not defined" x7]; after = passes.
13997, 14122 and 14200 pass with the fixture written. 14205 is not wired: with the fixture it reaches its own step and fails
"q with a file open turns picture-in-picture on", which is this headless box's business, not a fixture's.

## Round 14676 (w12): the retry, the refusal and the calendar day

Five more guards measured the same way, all live: 14634 (the last word after a refused save), 14637 (a bin row removed at
23:00 yesterday says yesterday on the first paint), 14649 (the failed attempt's chip does not stand over the new attempt),
14653 (an empty search names what the library holds), 14655 (a retry asks for the clip's end second). Round 14621 was run
green and not mutated, so it is not in the register - green alone is not a row.

14637 is the useful one: its own comment says the row disagreed with the trim and Watch later rows because it counted elapsed
24-hour blocks while they compared calendar days. The mutation put that arithmetic back and the guard caught the disagreement
at 00:30, which is the hour where the two readings differ.

## Round round14689: every repaint keeps the sentence on the rows the boxes leave

The library sentence counts what the lists draw. Measured on the tip (2026-12-27, app-1.44e87c9791.js): five videos in the queue, the queue's own Filter box holding `alpha` (two rows, `2 of 5 shown`), the library search box holding `one` - the card draws one row under `Showing 1 of 5 · Queue 1`. The queue's own chips each broke that sentence: `Sort A to Z`, `Sort by length`, `Sort by rating` and `Surprise me` all left `Showing 4 of 5 · Queue 4` over the same one row, while the queue's own line still said `1 of 5 shown`. The four is every queue row whose title holds `one`, counted without the queue's filter. A bare input event on the search box - the same word, not retyped - put it back, so the repaint is what leaves it wrong.

Cause: each of those handlers reorders the list and repaints the library, and the repaint redraws the lists without re-running the search pass, so the sentence keeps the count it took before the list's own filter was applied. One handler was fixed in round 14598; the other three still broke.

Fix: the library repaint itself runs the search pass again when the box holds a word, behind its own re-entry guard, so every chip that goes through it keeps the sentence right.

Measured after the fix, same seed: after Sort A to Z, Sort by length, Sort by rating and Surprise me the sentence stays `Showing 1 of 5 · Queue 1` over the one row, the queue still says `1 of 5 shown`, the sort chips still change their own labels, and clearing both boxes shows all five.

Test: `tests/round14689-the-sentence-keeps-up-with-every-repaint.browser.cjs` - it fills the queue filter, then the search box, presses the four queue chips in turn and reads the rows, the queue's own line and the library sentence after each.

## Round round14700: a filter the app does not know is named as unknown

The tips line under the library search box lists the filters the box understands (`is:fav` ... `is:unfinished`), so a person who types `is:banana` believes a filter ran. Measured on the tip (2026-12-27, app-1.44e87c9791.js): the box answered `Nothing matches. Try another word.` - true about the text, wrong about the reason. Nothing told the reader the filter does not exist, so the next move it suggests is a better word, not a real filter.

Cause: the spellings list in the search parser accepts only the operators it knows; anything else falls through to a plain word and is matched as text.

Fix: the summary line names the filter it does not know - `is:banana is not a filter. The filters are is:fav, ... is:unfinished.` - before the other empty-state sentences, the way round 8764 already names a filter missing its word after the colon.

Measured after the fix, same seed: `is:banana` names the filter and lists the real ones; `channel:alpha` keeps its own path, `alpha` still reads `Showing 1 of 3`, and a real word that matches nothing still reads `Nothing matches. Try another word.`

Test: `tests/round14700-an-unknown-filter-is-named-as-unknown.browser.cjs` - it types the unknown filter, then a real filter, a matching word and a missing word, and reads the sentence the box writes.

## Round 14710 (w12): declared budgets against the real ones

Eight guards that declare 240-300 s, run one at a time on a fresh main: 1 s, 92 s, and four browser guards that were still
running when the cut came at 95-101 s. Nothing came near what it declares, which is why the sample's trim - priced by the
declared number - keeps cheap guards out and lets slow ones in. The register has the table; `docs/guard-costs.json` has the
measured costs the ratchet reads, and the landing still does not consult it.

## Round round14740: the rules builder's count follows the lists it counts

The search rules builder previews its rules with a line of its own: `Matches: 2`, over the first few matching titles. Measured on the tip (2026-12-27, app-1.7a33bd252f.js): with the builder open on `Saved in list = Favourites` over two favourites it read `Matches: 2`, which was right. Removing one of those favourite rows from the list beside it left the builder still reading `Matches: 2`, and pressing Apply then showed one row under `Favourites 1`. The count is painted when the builder's own fields change, and a row leaving the library is not one of those.

Fix: the builder hands its painter to the page, and the library repaint asks for it again, so a row that leaves a list leaves the count right too.

Measured after the fix, same seed: the builder reads `Matches: 2` with two favourites, `Matches: 1` once one is removed, and Apply shows the one row it promised.

Test: `tests/round14740-the-builder-preview-follows-the-lists.browser.cjs` - it opens the builder, sets the list rule, removes a favourite from the list beside it, and reads the count and then the applied rows.

## Round 14744 (w12): the tip-card guard waits instead of sleeping

round8796 failed on w4's base run and passed on a quiet one: it slept 1.8 s after the page said it was up and then
required the tip card, so a loaded box made a sound tree look broken. It waits for the card now, and the reload path waits
for the tips paint rather than a fixed sleep. Nothing about the card's three promises changed - only what the guard waits
for before it asks.

## Round 14752 (w12): the sleep census

1976 of the 6785 browser guards sleep a second or more before they ask anything, and the suite spends 201 minutes in
`waitForTimeout` - 117 of them in sleeps of a second or more. The shape that actually lies is narrower: 103 guards sleep
one to three seconds and then assert that something is shown or hidden, which is what 8796 did. A first sample of seven
guards run twice each on a loaded box found none of them flaky; 8796 was the exception and it is fixed. The register
carries the table and says plainly that the sleep is a cost and a risk rather than a verdict.

## Round 14756 (w12): three sleeping guards wait for what they assert

10005 slept 1500 ms then read the queue bar, 10013 slept 1200 ms then read the app's answer, 10500 slept 1500 ms then read
the player error slot. Each now waits for that state (15 s ceiling) and asserts exactly what it did before - 12 to 10-11 s,
24 to 22 s, 24 to 18 s, two runs each. The wait is on the state, never on the conclusion.
## Round 14767 (lane w27): the Takeout import skips ads and removed videos

A Google Takeout watch-history.json carries entries that are not videos - "Watched an ad" and
"Watched a video that has been removed". The parser only looked at `details`, which only the ad case
carries, so both reached Watch later as ordinary rows: measured on the base, a four-entry file with two
real videos put four rows in the list and the summary said "4 videos found". Both kinds are skipped now
and the summary names them ("1 ad skipped, 1 removed video skipped"), so nothing disappears silently.

## Round 14776 (w12): a closed handle after a finished pass is not judged

w4's 14758 keeps a page from the first pass and uses it in the coarse pass, which dies on a closed handle after every
assertion has passed. The harness now reports that as `SKIP ... not judged (harness teardown)` and counts it apart, but only
when an earlier pass finished and the error is the closed-target one - a real failure in the first pass, or a close inside
the guard, still reads as HARNESS-FAIL. Census: 10 of 5726 harness guards close a handle themselves, 5 measure narrow enough
to take a second pass, and the one that does (round12661) passes both.

## Round 14789 (w12): the reachable control, and three browser guards at a time

w6's 14769 pressed a chip that was 0x0 and every assertion passed: the round changed nothing reachable. The census over
6802 browser guards finds 31 that click inside evaluate - the bypass that skips Playwright's actionability check - and 29
that never ask whether the control is visible at all. The register names the class and the rule: prove the rectangle before
driving the control, or click through the locator and let it refuse.

w8's measurement is the second half: six browser guards at once turned a 16 s guard into 127 s and three of the six never
finished, so a box runs three at a time, sample and sweep alike.

## Round 14796 (w12): fifty-three red under the lander

Over the first 800 node guards, run alone on a full clone with no live chrome: 53 red, 42 of them land.py's own, last
touched 18-24 December. Two shapes recur - a guard whose `git reset -q --hard main` fails because the tree is not the one it
expects, and round13761 watching for the unauthored-removal refusal that this register's hollow-landing section is about.
The point is not the count: it is that land.py has been changing while the net under it was already red, and the sample
prices those guards out because they name land.py.

## Round 14808 (w12): a red found three at a time is not a verdict

Nine of 24 hash-picked browser guards run alone: two reds that are green alone (round14672 and round3341, both on a hard
ten-second first-paint budget), one real red (round7647: the export dropped vp-scratch.v1). The cap protects the box and
manufactures reds, so every red is labelled "alone" or "not alone" before it reaches a list. The clone that swept was 370
commits stale and produced two phantom MODULE_NOT_FOUND reds; the tree is checked at origin/main first now.

## Round 14811 (w12): a red may name the wrong cause

round7647's red reads as an export bug. w22 measured the app: the scratch pad is deleted at boot (the writer stores a JSON
string, the boot reader calls it damage and clears it), so the export has nothing to carry. The guard was right that a red is
there and wrong about which step made it - a red is evidence of a difference, not of where it came from.

## Round 14835 (w12): the sample in full

All 24 hash-picked recent browser guards, each alone on a tree at origin/main: 21 pass, 1 red alone (round7647, the boot
clears the scratch pad - w22's app defect), 2 red beside another guard and green alone (round14672, round3341), 2 pass with a
process that never exits (round14609, round13270-remembered). No blind guard in this slice; the five blemishes are the box and
the harness, and the harness's missing exit is the remaining hole.

## Round 14840 (lane w27): the scratch pad survives a reload

The scratch box writes vp-scratch.v1 as JSON.stringify(text) - a plain string - but round 14595's damage
rule lumped that store in with the plain-object ones, so the app's own note was called damage and the key
was dropped at boot: measured, a typed note read back as null and the box was empty after a reload, and no
settings or full backup export could carry it either. A string is that store's shape now; anything else
that parses is still damage. The writer is untouched, so notes already saved as strings keep working.

## Round 14852 (lane w27): the settings export carries no list rows

The chip "Export settings, without lists" promised a settings-only file, but the settings object it
wrote carried vp-restorepoints.v1, and a restore point is a snapshot of the lists: measured on the base,
a Watch later row and a queue row sat in the file with their titles and ids. The export drops the
restore points now, so the file holds settings and nothing else - they stay on the device that made
them, and the settings they would have carried are in prefs already.

## Round 14870 (lane w27): the restore points file is named with today's date

Save all points as file named the file from the UTC date, so a file saved after midnight (before 5:30 am
in India) carried yesterday's date - measured at 03:18 IST on Dec 27, the file was named
restore-points-2026-12-26.json while the backup beside it, fixed in round 245 for exactly this reason, was
named for the 27th. The name reads the local date now, in the same shape the backup name uses.

## Round 14888 (lane w27): the before-restore point is made even when the lists are empty

The restore confirm says "Your current lists are saved as a restore point first", but add() refuses an
empty state unless it is forced: measured on the base, with the lists cleared the restore made no point
at all, so the one state the person was looking at was gone and the line above it was false. The save is
forced now, so the promise holds and every restore can be undone.

## Round 14892 (w12): the fifty-three, re-run

All 53 re-run alone on origin/main d62c68780: 9 pass, 44 fail. Six of the 44 are flask missing from the box (13940, 13951,
13953, 13964, 13990, 14017) and one printed PASS then never exited (13733). Two of the nine were fixed since the list (14818,
14830); seven went green because the ledger, the lane notes or land.py moved under them. A red here is a verdict about the
tree at that minute - quote the sha with the count.

## Round 14895 (w12): flask on the box, four of six

Flask 3.1.3 installed on the box; the six download guards re-run alone at d62c68780: 13953, 13964, 13990, 14017 pass
(unittest OK, 2 to 8 tests each), 13940 and 13951 stay red with `AttributeError: 'types.SimpleNamespace' object has no
attribute 'stderr'` - a fake result that never learned about a call the app makes now. A missing dependency hid a fixture
defect behind a red. Guards carry their last-run sha from here.

## Round 14937 (w12): second pass, fifteen green

All 53 re-run alone at cb63e6db2: 15 pass, 38 fail (37 the guards' own, round13733 the harness exit hole). None broke since
d62c68780. Six went green: round13940 and round13951 by w29's 14902 and 14909, which fixed the fakes rather than the guards,
and four by flask. The 37 that remain are the lander's own lock, wait, sample, version and whole-file guards, with the same
failure lines as the 05:28 pass.

## Round 14964 (w12): a first paint gets its own budget

round14672 reds in 14-17 s beside one other browser guard and passes in 20 s alone: the harness gave the first paint the same
ten seconds as a click. Navigation now has its own sixty-second budget on goto and reload, actions keep the ten-second
default, and the same guard passes in 63 s beside two others. The guard pins both harnesses.

## Round 14975 (w12): sweep from a branch called main

Third pass at db73a3834: 16 green, 37 red - and five of the reds were the box. round13082, 13124, 13138, 13782 and 13959 clone
the tree and reset to main; my tree was a detached head, so the clone had no main. On a real main branch four of them pass
(13959 stays red on its own claim), so the pass is 20 green and 33 red. A red whose line is `git reset -q --hard main` is a
red about the box until it is re-run on a branch.

## Round 14981 (w12): a reset red is a busy tree

The detached head was not the cause of the `git reset -q --hard main` reds: at the same sha, on a detached head, round13124,
13082, 13782 and 13138 all pass (4 s, 13 s, 2 s, 36.7 s). The tree was busy - a background git pack from my own landing held
it while the guards reset a fixture against it. Re-run such a red when nothing else has the repository, and never sweep the
tree a landing is landing in.

## Round 15010 (w12): a toast that queues is not a red

round3291 pressed Restart file, slept 200 ms and read the middle chip's sentence: the restart sentence queues behind it and
arrives at about 360 ms. The playhead went to 0 the whole time. The guard now waits for the sentence it expects and pins the
facts - where each chip lands and what it says - instead of the moment.

## Round 15034 (w12): fourth pass, twenty-one green

All 53 alone at a021d3b3f on a quiet tree: 21 pass, 32 fail (31 real, round13733 the harness hang). round14103 went green on
its own; round13082, 13124, 13138 and 13782 pass on a quiet tree with the fixture retry in place. Nothing that passed at
db73a3834 fails now.

## Round 15036 (w12): a toast names the press, not the state

On a Hindi phone with every section open the only English left is the app title and the four storage keys - the translation
surface is complete. And a toast describes the press that raised it: press Restart then Middle within 30 ms and the toast
says "वापस शुरुआत पर" for about 600 ms while the playhead is already at the middle. Guards read the toast for the sentence and
the playhead or store for the state.

## Round 15106 (w12): a partial clone cannot serve the fixture

The four `git reset -q --hard main` reds were neither the detached head nor a busy tree: this clone is a partial clone
(blob:none, promisor true), tests/fixture-repo.cjs resets through an alternates line into it, and 19,835 blobs of the tip's
tree were missing - "error: unable to read sha1 file of ..." then "fatal: Could not reset index file to revision 'main'".
Round13082, 13124, 13138 and 13782 are red on a partial clone and green on a full one. Sweep boxes must be full clones.

## Round 15147 (w12): fifth pass, fifteen green

All 53 alone at cf6c5baf0: 15 pass, 37 fail. The four partial-clone guards (13082, 13124, 13138, 13782) pass now because the
blobs were materialised since - the same fact 15106 records, from the other side. round13739 and round14103 went red on
land.py's current lock behaviour, and round13733 was killed on its re-run (exit 137, out of memory).

## Round 15131 (lane w27): the Off away-lock says a fresh open still asks

With a PIN set and "Lock after switching apps" on Off the card read as if the app never asks for the PIN.
Measured: the PIN is asked on every fresh load whatever that row says - the right behaviour, since a lock
a reload walks past is not a lock. The Off row now carries the sentence "A PIN is still asked when the app
opens fresh.", and it steps out of the way when the row is set to any of the away choices or no PIN is set.

## Round 15152 (lane w27): the Getting started card counts what is really saved

The card promises eight first steps, each ticked by itself from what the device really holds. Measured on
the tip: an empty device reads "0 of 8 done" with nothing ticked; a queue row and a favourite read
"2 of 8 done" with exactly those two steps ticked; every store filled reads "All 8 steps done. You know
your way around." with all eight ticked; a note that is only spaces does not tick "Write a note". The
guard pins those four readings and their wording.

## Round 15206 (w12): every undo note names the key

The w30 kit left the favourites removal unmeasured. Measured: it already names the key, because vpUndoKeySaid(msg) appends the
sentence to any undo note that lacks it. My hand read of the three call sites said otherwise, and the guard I wrote for the
favourites path passed on the base and stopped a repair that would have doubled the sentence. A code read is not a measurement.

## Round 15153 (lane w27): the Getting started tick is drawn, not emojied

On a device without an emoji font the card's two marks (U+2705 and U+2B1C) both drew as the missing-glyph
box: "7 of 8 done" showed eight identical empty squares, so the one glyph that says a step is done said
nothing. Measured on the tip with the whole card open. The mark is now an inline SVG drawn in the app's own
colour - a check inside a ring when the step is done, a dashed empty ring when it is not - so it reads the
same on every device.

## Round 15252 (lane w27): the count guard reads the drawn tick

Round 15152 read a step as done by the character U+2705 at the start of the row, and round 15153 replaced that
character with an inline SVG, so the landed guard read no ticks at all on the tip and failed two of its
checks while the card itself was right. It reads the drawn mark now (span.gs-tick.is-done) and still
understands the old character, so it holds on both bundles.

## Round 15160 (lane w27): the Getting started rows hold their line

On a narrow screen the "Show me" pill took so much of the row that the step's own words wrapped onto a
second line - measured at 320 px, "Make a favourite" and "Save a video for later" broke in two while the
other six stayed whole. The pill is compact below 430 px and drops below the words when it still cannot
share the line, so every label reads on one line and no button leaves its row.

## Round 15262 (lane w27): the UI glyphs are drawn, not emojied

Fifteen glyphs the UI leaned on - arrow, tick, filled and open star, pencil, plus, play, checkbox, calendar,
lock, cross, bookmark, bell, inbox, die - are emoji: on a device without an emoji font every one draws as the
missing-glyph box. Measured on the tip: queue chips, "Mix the rest", "Clear queue", "Search on YouTube" and
the Getting started card all showed empty boxes. They are drawn now as one inline SVG set (24x24, stroke 2,
currentColor), so the shape is the same on every device.

## Round 15291 (w12): the changed-guards pass since 15147

Ten changed guards measured alone on a clean tree, all green. The one that guards the lander's guard phase was mutated at its
subject - run_guard back to pipes and communicate() - and went red at 60 s, so its 0 s green is a measurement. The five
browser guards among the forty-five wait for the next pass.

## Round 15295 (w12): a docs round lands with --tooling, and the patch module is patch-module-<N>.py

Three aborts in a row on one docs round: an untracked scripts/patch-<N>.py is refused as source (15256, exit 2), no
package.json on a tagged base is refused as an unownable number (15270, exit 6), and package.json with nothing a user can see
in the changed set is refused as a tag for nothing (exit 6). The shape that lands is --tooling with no package.json in the
files and the module named scripts/patch-module-<N>.py, which .gitignore covers. Written into docs/landing-recipe.md so the
other docs lanes do not learn it the same way.

## Round 15301 (w12): the count was wrong, and the page's script is not its text

Two corrections in one pass. The changed-guards section said five browser guards; the changed set holds 34 of them, and the
ten I measured are every non-browser file except the stub fixture. And the fleet rule from main: document.body.textContent
carries the inline script's source, so a guard can read the bundle's own string and go green on a build where nothing on
screen says it - read innerText, poll it, join the note elements. Nine guards still read the body; none is this lane's.

## Round 15310 (w12): ten guards required their harness by an absolute path

Ten committed .browser.cjs guards required tests/round538-harness.cjs by the absolute path /home/sandbox/work/video-player,
which exists on no checkout but the one whose prep pasted it in - they died in 0 s and measured nothing. Fixed to a relative
require, and a guard over tests/ now refuses an absolute harness require.

## Round 15318 (w12): sixteen guards, and the words that said ten

Round 15310 fixed sixteen committed guards that required their harness by an absolute path into one clone - ten into
/home/sandbox/work/video-player, four into /tmp/vp, two into /downloads/vp - and said "ten" in its subject, its register
heading and its file list, because the count came from my grep and not from the guard. The guard found the other six on its
first run. Corrected in the register, with the families named.

## Round 15121 (lane w27): the handoff link offers its queue

The "Continue on another device" chip copies `?v=ID&from=N&q=<block>` holding the upcoming queue, and its
own sentence says the link "offers your upcoming queue on the other device". Measured: nothing read `q=`
(`get("q")` was zero), so the other device opened the video with the queue card still reading "Queue is empty" - the queue was silently dropped. The block is read now, and the queue card shows what the link
carries ("This link carries 3 videos. Add them to the queue?") with one chip to add them. A link someone
sent never changes a queue on its own.

## Round 15325 (lane w27): a guard reads the count the page draws, not a phrase it stopped saying

`tests/round5626-way-out-of-a-filter-dead-end.browser.cjs` was red on main and blocked every landing that sampled it.
The app was right: since round 14486 the search line reads "Showing 3 of 5 · Watch later 1 · Favourites 1 ·
History 1", and "matching rows" is in no drawn label any more - the guard was still matching a sentence the page had
stopped saying, so the failure named the round that changed the wording as if it were the defect.

The guard reads the count and the breakdown now: it requires "Showing 3 of 5" and each list part (Watch later 1,
Favourites 1, History 1), which is stricter than the phrase it replaced, and the second dead end requires "Showing 1
of 5". Proven red first on the base, green on the fix, and red again against a mutated bundle that draws "Showing 2 of
5" - so the count itself is what the guard holds, not the wording around it.

## Round 15329 (w12): two guards pinned a sentence the app had replaced

Reviving the sixteen dead guards turned four reds. Two of them, round15133 and round15094, asserted the pre-15149 mixed-paste
sentence ("N lines had none"); 15149 changed it to "could not be timed" on purpose and its own guard - one of the sixteen dead
ones - pins the new sentence. Dead guards let their neighbours drift without a red. Both now pin what the app says, measured
on the tip first.

## Round 15328 (lane w27): the shared loop link opens as a loop

With an A-B loop repeating, the share chip said "Copied. The link opens this video at 0:03. It loops
0:03 to 0:07." and handed out a link ending `&from=3&to=7`; the QR code beside it carries that same
link. Opening it put the A-B row at "Off": the page read `to=` as a clip end, so the video stopped at
0:07 and nothing on screen said why. A loop now travels as `?loop=A-B`, the shape the loop-link reader
already arms, so the friend's screen reads "Repeating 0:03 to 0:07" and the QR caption there repeats
the same sentence. A share with no loop is unchanged.

## Round 15335 (w12): the row was below the fold, not missing

The search guard's last failure looked like an app defect - the search counted a playlist row and the title was not in
document.body.innerText. Measured at 390x844: the span carries a 104x14 box with an empty innerText, because the lists run
content-visibility: auto; scrollIntoView then reads "Playlist Only Video" and the title appears in the body text. The guard now
finds the row by its text, scrolls to it, and asserts its box and text.

## Round 15353 (lane w27): a full store is not the same as already-there

A `?q=` shared queue link opened on a device whose queue was already at its 50-video cap said "Nothing new to add:
those videos are already in your queue." - about videos that were not in it at all. The cap was what stopped them, and
the sentence named the wrong reason; the same sentence sits on the Watch later mirror (`?wl=`).

Measured on the tip: a queue of 50 and a link of three new videos produced "Nothing new to add: those videos are
already in your queue. 3 not added: the queue is full at 50 videos." - the second sentence contradicts the first.
The already-there sentence is now only said when nothing was turned away for room; when the cap is the reason, the
cap sentence is the whole answer. Both mirrors, and the sentence is kept where it is true.

Guard: `tests/round15353-a-full-store-is-not-already-there.browser.cjs` seeds a full queue and a full Watch later
before the page boots, opens each link, clicks the Add chip and reads the note from a recorder that watches the toast
and the queue-mode line. Red on the base with the contradiction above, green with the fix.

## Round 15359 (w12): a sweep three at a time on one CPU measures the box

Two of the four reds from the sixteen-guard re-sweep pass alone in 22 s and 38 s (14966, 14167) - they were the box, not the
app. The two that survived (15133, 15094) failed on the toast sentence and are fixed. And the "PASS then rc=124" pair (15124,
15157) exits alone in 62 s and 75 s, so that was the ceiling too. Sweep one at a time on this box, and never write a boot
timeout, a page.evaluate timeout or a PASS-then-killed row down as a red.

## Round 15371 (w12): the seventeenth absolute-path guard landed after the guard that refuses it

round15277 requires the harness by /home/sandbox/work/video-player/... and dies in 0 s - the shape round15310's guard refuses.
The gate samples guards, so a rule that lives only in a guard is checked only when the sample includes it. Fixed to a relative
require; round15277 is also the guard that pins the current cut sentence, which is why round15185 is stale.

## Round 15102 (lane w27): a speed link above the ceiling says so

A shared speed link carries `&speed=1.75` and its sender sentence says "plays this video at 1.75x". On a
device whose Speed ceiling is 1.25x the chips above the ceiling are disabled and the applied speed is
capped - measured: nothing on that screen said the link had been reduced, so the promise was false and
the person could not know. The speed card now says it in the same breath as the ceiling: "This link asks
for 1.75x. Your speed ceiling keeps it at 1.25x." The line shows at load, before anything plays, and only
when the link really asks for more than the ceiling.

## Round 15379 (w12): the fifty-three, one at a time

21 green, 32 red when the fifty-three run alone - six more green than the three-at-a-time table, all six of them guards that
had been called red for being slow. The thirty-two that survive are listed in the register; two of them print PASS and exit 1,
which is a measurement to check, not a verdict.

## Round 15255 (lane w3-storage): a point saved as a file is named with the local date

The single-point export named its file with `new Date(p.ts).toISOString().slice(0, 10)` - the UTC date - while
the whole-card export beside it reads the date on the person's own clock (round 27241). In Asia/Kolkata a point
taken at 01:00 is named with yesterday's date, so "Save point as file" and "Save all points as file" disagreed
about the same day. Both read the local clock now.

Guard: `tests/round15255-rpexportdate.browser.cjs` seeds one point at 01:00 local, clicks Peek and then both export chips,
and reads the two file names the anchors set. It asserts the seeded point falls on a different UTC date than
its local date first, so it cannot pass by accident in a zone where the two agree.

## Round 15389 (w12): five lander-seam guards are red at every version sampled

The five reds in land.py's seam are not tonight's: with an older scripts/land.py dropped in, all five are red at 15203, at
15299 and at the tip, and two of them also at 15256, 15270, 15290, 15314, 15326 and 15367. They have not passed inside the
window, so they need the reverse search - the commit where each last passed. And the "PASS then exit 1" note was mine, not
theirs: they are multi-check guards whose first line is a PASS.

## Round 15395 (w12): the reverse search names the commit

round13959 (version floor) was green at 14946 and red at 14951 - "the write bumps past the claims" is where the guard and the
lander parted. round13812 is red at 14800 too, so its break is older. Each of the five gets its own measured commit instead of
a shared story about tonight.

## Round 15408 (w12): round13812 stopped passing at 14580

Bisect over land.py commits: green at 14570, red at 14580 - "the version is the landing's to write". That round made the
landing write its own version, so a tree carrying one it never allocated is overwritten, not refused; the guard still asserts
the refusal. Stale with a named cause; the repair pins the new rule.

## Round 15411 (w12): all five lander-seam reds have their commit

13809 -> 14442, 13812 -> 14580, 13821 -> 14408, 13823 -> 14408, 13959 -> 14951. Five lander rule changes, five guards still
asserting the rule from before, and no red anywhere because nobody ran them alone. The repair pins the current rule and keeps
the sentence the old guard was really protecting.

## Round 15414 (w12): round13812 pins the rule 14580 made

The two failing checks asked for a refusal that 14580 replaced - the landing now writes its own version over a tree's. The
repair pins what the guard was protecting (the landing decides the number and says so) and drops the mechanism that is gone.
Red first, green after; the tag-collision case still refuses and still names the tag. The guard makes a network call, so it
asserts the sentence, not the number.

## Round 15415 (w12): round13959 needed a stub, not a new rule

Its assertions were still true; its fixture had never learned the question 14951 added. put_version_in_tree now reads
versions_claimed(token()), so the driver that stubbed only tags_on_origin read the real repository's claims and bumped the
fixture's 71.5 to 170.5.0, failing four checks on a number the guard never chose. One stub with the function's own shape -
a set - and it is six of six with every assertion unchanged.

## Round 15420 (w12): two fixtures named the file only in a comment

round13821 and round13823 both broke at 14408: their fake guard was `// names thing.html`, and since 14408 the sample reads the
source with comments removed, so the runner was never called and each guard said its own fixture proved nothing. One line each
- the file named in code - and both are green with every check they had.

## Round 15422 (w12): 13809 pins the wait that became opt-in

The guard pinned a 90 s Pages wait that w13p2 removed for a measured reason (the base went stale inside the wait and w24 lost
two merges to a 405). On the tip all four cases return 0 s and read nothing. The repair moves each question to the door that
still answers it: no wait unless --pages-watch, and with the flag the wait still polls and still names the check. Call site now
reads the pages_watch argument too. Six of six.

## Round 15416 (lane w27): a video the undo put back leaves the recently removed list

The Undo beside "Removed from favourites" is finished at the next page load by the inline script that
applies vp-undo-give.v1. That script put the library back and left the bin row behind: measured on the
base, the video was drawn in Favourites again while the bin still read "Recently removed (1)" with
"Fav mango - Favourites" in it, and that row's Restore chip changed nothing and said nothing. A row
whose video is back in the list it was removed from now goes with the restore.

## Round 15418 (lane w27): a link that carries a queue says what it did to yours

A handoff link (`?v=<id>&from=<s>&q=<payload>`) opens the video, and because the queue is the play queue for the video
being played, the queue already on this device is emptied on the way in - with no word, and the banner that follows
offers to add the link's three videos to what is now an empty queue. Measured: a queue of 50, one handoff link, 0 left.

The line now says it: "This link's queue replaced yours - 50 videos. Alt+Z brings the old one back." The snapshot is
taken by an inline script placed before the bundle, so the old queue is still there when it runs; Alt+Z writes it back
and reloads with the query stripped, because a reload of the same link would empty it again. A link with no queue in
it says nothing (a plain video load is the session queue's own behaviour, and stays quiet).

Guard: `tests/round15418-a-link-that-carries-a-queue-says-so.browser.cjs` seeds 50, opens a handoff link carrying three
videos, checks the line names the loss and the key, presses Alt+Z and checks the 50 are back, then opens a link with no
queue and checks the line is absent. Red on the base (no line at all), green with the fix.

## Round 15540 (lane w27): the history copy carries the whole history

Copy list on Favourites handed over all 400 rows while the same chip on Recently watched handed over the 20
rows its cap draws - one app, two answers, measured with a history of 400 videos. The copy now carries the
whole history the card says it keeps (the drawn rows and the held ones), and a word in the search box still
narrows it: "zebra" copies the three held rows it matches.

## Round 15549 (lane w27): the search does not deny the older entries it holds back

A history of 400 videos draws the last 20 and says the other 380 stay on the device. Searching a word that
matches three of those held rows printed "Nothing matches. Try another word." above the list, while the
note under it counted "3 older entries match this word" with its Show them chip - one screen, two
opposite answers. The summary is corrected where that count is known, so the sentence names the older
entries instead of denying them; Show them still draws them and the headline then reads "Showing 3 of 23".

## Round 15559 (lane w27): the empty bin does not deny the removal it just made

With two rows in the bin - one out of Favourites, one out of Watch later - Empty bin put "Bin emptied -
press Alt+Z to undo." on screen and, under it, the panel said "Nothing removed lately. Videos you take out
of Favourites or Watch later wait here for 30 days." Two videos had just been taken out of their lists (that
is how they reached the bin) and the app said so a line above, so the first sentence is a claim the panel
cannot make. Round 14687 already drops it when a drop is what emptied the bin; a hand-empty is that same
state. The flag is set when Empty bin lands and read by the empty panel, which then keeps the 30-day
sentence alone. Undo still puts both rows back, which the guard also checks.

## Round 15572 (lane w27): the select panel says what the cap kept out

With 48 videos in the queue and four rows ticked in the select panel, Add to queue put two in and left two
out, and the note read "Added to the queue 2 2 left out - the queue holds 50 videos." Two counts with
nothing between them say neither how many went in nor how many did not. The sentence now names both, in the
shape the app's other queue sentences use, and a add that fits every ticked row keeps the plain wording
with no "left out" in it.

## Round 15571 (lane w27): a restored row the search is hiding says so

Favourites filtered with "alpha" in the search box, and a video called "Mango fav" in the bin: Restore put
"Restored to the top" on screen while the list drew one row ("Alpha one") and the headline went from
"Showing 1 of 3 videos · Favourites 1" to "1 of 4" - the row was not on the screen the note was about. The
note now reads the search: with a query on and the row not drawn it says "Restored - your search is hiding
it", and with no query it keeps "Restored" / "Restored to the top". The search is left alone, because
clearing it would throw away the list the person was reading.

## Round 16069 (lane w27): the select count and the row ticks agree

Four favourites, the select panel open, "alpha" in the search box: Select all put "4 selected" beside four
ticked rows. Clearing the search drew all four rows again with no tick box on any of them, the panel still
saying "4 selected", and Remove took all four. The search repaints the rows after renderLib has returned, so
decorate() had run against rows that were then replaced. The list is watched while the panel is open and
boxes are put back on rows that arrive without them, so the count and the ticks describe the same set.

## Round 16067 (lane w27): every clear chip names the list it empties

The queue head carries three chips that empty something: "Clear watched", "Clear upcoming" and a bare "Clear". The
third clears the whole queue - its own confirm asks "Clear the queue? N videos will be removed." - but its
accessible name was the single word "Clear", so a screen-reader user heard three chips that all say "Clear" with
nothing saying which list each one empties. Measured on the base: #clearPlayedBtn "Clear watched",
#clearUpcomingBtn "Clear upcoming", #clearQueueBtn "Clear" with no aria-label.

The chip keeps the word on it and gains the name it was missing: aria-label="Clear the queue". The label still
starts with "Clear", so voice and type-to-find still reach it. index.html only - no bundle change.

Guard: `tests/round16067-a-clear-chip-names-what-it-clears.test.cjs` reads index.html, takes each chip's
accessible name (aria-label, else its text), and checks the three are distinct, that the whole-queue chip is not a
bare "Clear", and that its name still starts with "Clear" and says "queue". Red on the base, green with the fix.

## Round 16092 (lane w27): the select panel's queue answer names the queue

With four favourites ticked and all four already in the queue, Add to queue said "Already in that list." - the
list the panel was showing was Favourites, and the rows were in it, so the sentence named the one list that
was not the reason and left the queue unnamed. The app already has the right words for this ("Already in the
queue", the row chip's own sentence); the select panel says them now. A add that puts rows in still says so,
which the guard checks beside it.

## Round 15510 (lane w27): a shuffle that cannot change says so

"Shuffle order" retried the shuffle up to five times when the dice landed on the order the playlist already had,
then saved the unchanged order and said "Playlist order shuffled" anyway. On a two-row playlist each try is a coin
toss, so about one press in sixty left the list exactly as it was while the app claimed otherwise. Measured with
the dice pinned (Math.random = 0.9, the same branch a person reaches by chance): before
["aaaaaaaaaaa","ccccccccccc"], after the same, toast "Playlist order shuffled: Mix - press Alt+Z to undo."

The change is real now: when the dice have moved nothing, the first pair of rows that are not the same video is
swapped, so a press always changes the order it can change. A playlist whose rows are all one video cannot change
at all, and says that instead of claiming a shuffle. One new sentence, with its Hindi and Gujarati rows.

Guard: `tests/round15510-a-shuffle-that-cannot-change-says-so.browser.cjs` pins the dice, presses Shuffle order on
two different rows and checks the order really changed and the same two rows are still there, then presses it on a
playlist of two identical rows and checks the order is untouched and the new sentence is the one that speaks. Red
on the base at the first check, green with the fix.

## Round 16168 (lane w27): a finished video is watched wherever it sits in the queue

"Clear watched" counted only the rows above the playing row. A queue holding two videos the history already had as
done, with nothing playing, answered "No watched videos before the current one." and removed nothing - measured on
the base: five queued, two of them finished, chip pressed, queue still five, that sentence in #libError. With
nothing playing the chip could not remove anything at all, whatever the history said.

Watched now means either thing: a row above the playing row, or a row whose video the history holds as finished,
wherever it sits. The chip removes both kinds, the playing row and pinned rows stay, and the count it names is the
rows it actually took ("2 watched videos removed", "1 watched video removed" - the app's own two sentences, no new
words). It says "No watched videos before the current one." only when there is genuinely nothing watched.

Guard: `tests/round16168-a-finished-video-is-watched-wherever-it-sits.browser.cjs` drives four cases - two finished rows and nothing playing, two rows above a real playing row,
nothing watched, and Clear upcoming with nothing playing - and checks the queue contents and the sentence each time.
Red on the base at the first case, green with the fix.

## Round 16219 (lane w27): the pinned row that is watched is named, not called unwatched

Round 16168 made Clear watched count a video the history holds as finished wherever it sits in the queue, and left
one answer wrong: when the only watched rows are pinned nothing is removed, and the chip said "No watched videos
before the current one." over a watched row on screen. Measured on the base: a queue of one pinned finished video,
nothing playing, chip pressed - the queue unchanged and that sentence in #libError.

The chip now names the pin as the reason: "Only pinned watched videos - pinned rows stay." (one new sentence, with
its Hindi and Gujarati rows). The existing "Only pinned videos before this one - pinned rows stay." still answers
when the pinned watched rows are above a playing row, where "before this one" means something, and "No watched
videos before the current one." is kept for a queue with genuinely nothing watched in it.

Guard: `tests/round16219-the-pinned-row-is-named-not-called-unwatched.browser.cjs` - a pinned finished row (the pin is named, the
queue untouched), a pinned and an unpinned finished row (the unpinned one goes, the count is named), and a pinned
row that was never watched (the queue untouched and "No watched videos"). Red on the base at the first case.

## Round 16245 (lane w27): the pin-chip guard reads the icon the page draws

round9229 checks that the queue's lock chip and a favourite's pin chip do not render the same icon. It read each
chip's `textContent`, which the app no longer has: the emoji-to-icon pass (`vp-ic`) replaces the label with an
inline SVG, so both chips now read as an empty string and the guard fails on its own premise on a page that still
draws two different icons. Measured on the base: `{"queueGlyph":"","favGlyph":""}` with the two chips present and
their aria labels intact ("Lock in the queue: Alpha" / "Pin: Alpha").

The guard now reads the SVG's own shape, and keeps the text as a fallback for a page that has not been converted.
Shown able to fail: with the queue chip's label changed to the favourite's emoji, both chips render the same shape
and the guard fails at "the queue chip and the favourite chip do not render the same icon". Guard-only change.

## Round 16282 (lane w27): round13020 presses the chip it names

round13020 failed on main with `locator.click: Timeout 8000ms exceeded` on `#clearPlayedBtn`, and the call log
said why: "element is visible, enabled and stable ... #qSkipWBtn ... intercepts pointer events". The chip sits far
down the library card, a locator click scrolls it to the nearest edge, and the queue head's own sticky row covers
that point - measured at 1200x900, `elementFromPoint` at the chip's own centre answers the chip itself once it is
scrolled to the middle of the viewport. So the app was fine and the guard could not reach its own chip.

The press is dispatched on the element now, after scrolling it to the middle - what a tap on it does. Guard-only
change, no app bytes touched.

## Round 16301 (lane w27): a handoff link names the videos it leaves behind

"Continue on another device" copies a link that carries the next 20 queued videos, and its line said "The link
opens this video at this second and offers your upcoming queue on the other device" whatever fitted. Measured on
the base: 30 queued, the copied link carried 20, and nothing on screen said ten were staying behind.

The line now names both numbers when the link carries fewer than the queue holds: "The link carries the next 20
queued videos; 10 stay on this device." (one new sentence with its Hindi and Gujarati rows). A queue that fits in
the link keeps the plain sentence.

Guard: `tests/round15454-a-handoff-link-names-the-videos-it-leaves-behind.browser.cjs` seeds 30, loads a video, presses the
chip, decodes the copied link to count what it carries, and checks the line names 20 and the 10 that stay; then it
repeats with 5 queued and checks the plain sentence has no "stay" clause. Red on the base, green with the fix.

## Round 16306 (lane w27): the queue answers in three hosts

A guard that asks "did the app say anything" has to ask the element the app answered in. Measured on the base,
one action at a time:

- the queue head's clean-up chips answer in the library card's own line `#libError` (Clear watched, Remove
  duplicates, Reverse order, Keep next 10) or in the toast `#vpToast` (Clear upcoming, Drop 30+ min, Clear the
  queue);
- the "+ Add to queue" chip's refusal lands in the link card's line `#linkError`: with 50 queued it says "1 left
  out - the queue holds 50 videos." while `#vpToast` and `#libError` both stay empty;
- a playlist row's "Add to queue" answers in the playlist card's line `#plMsg` ("Added 2 videos to the queue. 3
  not added: the queue is full at 50 videos.").

Two guards written this week read the wrong one and reported silence over a page that had spoken. Read the host
first: `scripts/message-hosts.py` lists every element the app writes into, and the row for an action is the chip
that caused it, not the card that happens to be on screen.

## Round 16318 (lane w27): a playlist queued next keeps the order it was given

plQueueNext202 builds the queue exactly as its comment says - prefix + the playlist + the rest - and every save
then undid it. saveLibInner merges the list against the store with the baseline read at load
(`libMergeList7472(stored.queue, libBase7472.queue, lib.queue, ...)`), and that merge re-places the rows it has
just been given: measured on the base, one queued row and a three-video playlist came out
[pp1, qq1, pp2, pp3] instead of [pp1, pp2, pp3, qq1], and two queued rows came out [pp1, qq1, pp2, qq2, pp3]. An
empty queue was fine, because the merge had nothing to place against.

The fix is at the writer: after a deliberate reorder this tab refreshes the merge baseline
(`libBase7472 = libSnap7472(); libBaseAt7472 = Date.now();`) before it saves, so the merge treats the new order as
this tab's own. The merge still exists for the other tab, and the guard checks it: a row another tab adds arrives,
and the reordered rows keep their places.

The same refresh belongs at every site that inserts rows at a chosen place (the queue-fill chips, the playlist
"Queue playlist unwatched"/"top rated" chips, the moment chips) - this round fixes the one the guard covers and
names the rest for their own round.

Guard: `tests/round16318-a-playlist-queued-next-keeps-its-order.browser.cjs` - the playlist queued next on an empty
queue, with one queued row and with two, each compared as a whole order, then a two-tab case where another row
arrives and the playlist still keeps its places. Red on the base at case B, green with the fix.

## Round 16411 (lane w27): a playlist already lined up next says so

plQueueNext202 counts every row it puts in the queue - including the rows that were already there, already in
that order - and then offers Undo for the write. Measured on the base: a queue that already held
[p1, p2, p3, q9] with the playlist "Mix" (p1, p2, p3) answered "Playlist lined up next: Mix (3) - press Alt+Z to
undo" and the queue did not change at all. The app says "already" in every other place it has nothing to do
("This playlist is already first.", "Files are already in A to Z order.").

The chip compares the queue it built with the queue it found, and when they are the same order it says so in
the playlist card line and writes nothing - no save, no undo offered for a write nobody made. A real reorder, a
partial one and an empty queue behave exactly as before.

Guard: `tests/round16411-an-already-lined-up-playlist-says-so.browser.cjs` - already lined up (says so, no Undo, store
untouched), behind another row (lines up, counts three, Undo offered, order checked), and an empty queue. Red on
the base at case A, green with the fix.

## Round 16424 (lane w27): removing a waiting download still says what is waiting

The download queue row own x removed the row and then rebuilt the card line from the finished and failed
counts alone (`queueResult9061`), which with nothing finished answers with the card opening sentence about
YouTube links. Measured on the base: two rows restored, the card read "2 queued downloads came back and are
waiting. Tap Start downloads."; one row removed and one still waiting, and the line read "YouTube links cannot
be downloaded - play them in the player above...". The queue below still showed a waiting row, so the card was
answering a question nobody asked while its own queue waited.

The chip keeps the restored count in step (`qCameBack922`) and re-says the same sentence with the new number
when the queue still holds a waiting row; with nothing left it goes back to the empty sentence as before. No new
words: the two rows this sentence already had are the ones it uses.

Guard: `tests/round16424-a-removed-waiting-row-still-says-what-waits.browser.cjs` - one of two waiting rows removed (the card names the one still waiting and does not fall
back to the opening line, one row left on screen and in the store), then the last row removed (the empty
sentence comes back, nothing left anywhere). Red on the base at the first case, green with the fix.

## Round 16510 (lane w27): the Compare panel names the playlists that exist now

The panel read the playlist it was opened from once, into `pl`, and painted from that object for as long as it
stayed open. Another tab that renamed or deleted that playlist left the panel printing the old name, offering the
renamed playlist in its own dropdown as the one to compare against, or listing rows of a playlist that was gone;
a deleted playlist on the other side emptied the panel to nothing, with no word. Measured on the base: gym renamed
to gym2 in another tab and the panel still said "Only in gym (1)" with gym2 offered as the comparison; gym deleted
and all three groups still listed its rows; hindi deleted and the panel went blank - no groups, no line.

The panel resolves its own playlist from the list it is looking at on every paint: the object if it is still
there, then the name it had, then - when that name is gone - the rule the playlist merge already uses for a
rename, a name that is new here and shares a video with it. The dropdown skips whichever playlist that resolves
to, and when either side is gone the panel says "This playlist no longer exists." instead of drawing rows for it
or standing empty. The words are the app own shape for a thing that is gone ("This circuit preset no longer
exists."), carried in Hindi and Gujarati with the rest.

Guard: `tests/round16510-the-compare-panel-names-the-playlists-that-exist.browser.cjs` - control (the other side renamed: the panel follows the new name and keeps its rows), then
the opened playlist renamed (the new name is printed, the old one is not, and it is not offered in the dropdown),
the other playlist deleted (no group is drawn and the panel says it is gone), the opened playlist deleted (no
group is drawn and the panel says it is gone). Red on the base at the rename case, green with the fix.

## Round 16513 (lane w27): the word drives the offer and the rows Show them drew

Two defects in one place, both in the offer beside Recently watched. The offer was recomputed only when
the box crossed between empty and a word, so a word typed after a word never asked the set-aside rows
again (60-video history: the second word read "Nothing matches. Try another word." over a row the store
still holds). And the rows the Show them chip drew stayed drawn for the word they were drawn for: a word
that matches nothing afterwards left that row on screen under the same sentence. The word in the box
drives both now.

## Round 16514 (lane w27): the search line counts playlists as playlists

The line above the lists counted every row it drew as a video. The playlists card draws playlist rows -
two playlists holding three videos read "Showing 1 of 2 videos" over rows whose own text says "1 video" and
"2 videos", while the part beside it said "Playlists 1". Playlist rows are counted as playlists now, in
their own words ("Showing 1 of 2 playlists"), and a search that matches both kinds says both ("Showing 1 of
1 video and 1 of 2 playlists"). The "- Playlists 1" part is unchanged.

## Round 16626 (lane w27): a local file is not told to load a video first

With a local file playing there is a video on screen, and nothing about it can be saved for later - local
files stay on this device. Both Watch later controls answered the press with "Load a video first, then save
it for later." (measured with a 12 second clip loaded through the file picker: the player showed it, the
chip was drawn and enabled), while the Watch later card went on saying "Load a video and tap Watch later."
The sentence names the real reason now, in one helper both controls use.

## Round 16628 (lane w27): the park chip answers a local file

With a local file playing there is a video on screen and nothing about it can be parked - local files
stay on this device. The park chip answered the press with "Load a video first." while the watched chip
beside it said "This needs a saved video, not a file opened from this device." (measured with a 12 second
clip loaded through the file picker: the player showed it, both chips were drawn, the store stayed at zero
rows). Both chips in that row answer a local file in the same words now; with nothing loaded the park chip
still asks for a video first.

## Round 16631 (lane w27): the favourites chip answers a local file

A local file has no id to save under, so "Add to favourites" was drawn and enabled and did nothing at
all: pressing it on a 12 second clip loaded through the file picker wrote nothing to the library and
said nothing, while the Watch later chip beside it answered. It names the reason now, in the same
voice as the Watch later chip.

## Round 16635 (lane w27): the smart list counts a row marked done as watched

Two controls carry the words "Only unwatched" on one screen: the Watch later card's chip and the smart
list's own chip. They answered by different rules. The Watch later card has counted a row's own done mark
since round 8923 ("one rule for the count and the filter"); the smart list read only a history entry's
done mark. Measured on one page with a Watch later row marked done and no history entry: the Watch later
chip hid it, the smart list chip listed it and counted "2 videos match". The row's own mark is read in
the smart list now, in the lists it draws from, so both chips answer with one rule.

## Round 16635 (lane w27): the smart list length chip sees the row's own length

The smart list's length chip (Any length / Up to 5 / 15 / 30 min) read a length from the learned cache or
the history row only. A Watch later row carries its own length - the list draws it as "Length 40:00" -
and that third source was added to Hide shorts in round 5561 but not here, so the chip changed its own
words and nothing else: measured with rows of 2, 10 and 40 minutes and no history entries, all three
stayed at every setting. The row's own length is read now, in the lists the smart list draws from.

## Round 16684 (lane w27): one pick does two jobs

With three rows picked in the queue ("3 picked", every row marked), "Watch later" saved them and then
threw the pick set away - the line read "Tap videos to pick them." and every row lost its mark - while
"Favourite picked" beside it kept the same picks (measured on c8f86a11a). The same three rows could be
favourited and then saved for later in one order, and not in the other. The picks stay after Watch later
now, so one pick does both jobs; a row that actually leaves the queue still takes its pick with it.

## Round 16697 (lane w27): the share row answers a local file in the same words

With a local file playing, six chips in the Share and save row asked for a video that was already on
screen: Never suggest this, Copy embed code and Copy as Markdown link said "Load a video first."; QR code
said "Load a video first, then make its QR code."; Open in YouTube said "Load a video first, then open it
on YouTube."; Video card said "Load a video first, then make its card." (measured on 409de1096 with a 12
second clip loaded through the file picker, the player showing it, every chip drawn and enabled, and the
store at zero rows). All six ask the same helper the park and watched chips use now, so a file from this
device gets "This needs a saved video, not a file opened from this device." and a YouTube video keeps the
sentence it had.

## Round 16698 (lane w27): a reorder keeps the picks, and a move that changed nothing says so

With two rows picked, "Move to end" said "Moved 2 videos to the end of the queue." when the two picked
rows were already the last two and the order did not change at all - and both reorder chips dropped the
pick set, so the line read "Tap videos to pick them." with the rows still on screen (measured on
a06fe0eeb). The picks stay now, the way the Watch later chip on this bar keeps them (round 16684), and a
reorder that leaves the order as it was says "Already at the start." / "Already at the end."

## Round 16702 (lane w27): the pointer hides over a local file too, while it plays

The settings row says "Hide the mouse pointer over the video while it plays". The rule that hides it and the idle
timer that arms it were both scoped to `#frameBox`, the YouTube frame box. A local file plays in `#lpViewWrap`,
outside that box, so with the setting on and a local video playing, the pointer stayed visible over the picture
for as long as it sat still. Measured on the base: the file played and no element ever carried `vp-hidecur286`,
and the picture kept `cursor: auto`.

The same class now covers `#lpViewWrap`, and the timer arms from a pointer move anywhere in the page as well as
over the frame box - a move over the YouTube iframe never reaches the frame box, because the iframe keeps its
own pointer events. The setting, its words and what it stores are unchanged.

Guard: `tests/round16702-the-pointer-hides-over-a-local-file-too.browser.cjs` - with the setting on and a local file playing, the picture goes `cursor: none` after the
pointer sits still; a pointer move brings it back; with the setting off it never hides. Red on the base at the
first case, green with the fix.

## Round 16713 (lane w27): Keep only picked says when there is nothing to remove

With three rows in the queue and all three picked, "Keep only picked" answered "Kept the picked videos and
removed 0 - press Alt+Z to undo." (measured on cb8bffe95): nothing was removed and an Undo was offered for a
no-op, while the bar rule is that a chip which cannot change anything says so (round 15510). It says
"Nothing to remove - every row is picked, playing or locked." now, and the picks stay. With one row picked
it still removes the other two and offers its Undo.

## Round 16762 (lane w27): Play next says when the picked rows are already there

With nothing playing and the picked row already first, "Play next" answered "Nothing playing from the
queue - moved 1 video to the top - press Alt+Z to undo." (measured on 2502b1e29): the order did not change
and the Undo had nothing to undo. Its sibling chips Move to top and Move to end say "Already at the start." /
"Already at the end." in that state (round 16698), and this one says "Already at the start." too. A real
move still names what it did and still offers its Undo.

## Round 16778 (lane w27): the watched chip follows the stored mark

A video already marked watched opened with the chip reading "Mark as watched" and aria-pressed="false",
and the press that followed cleared the mark ("Marked as not watched") - measured on 2502b1e29 with a
stored done row, the label unchanged for four seconds. The chip was painted before the load set curId and
nothing repainted it; it is repainted when the video loads now, so its label and aria-pressed match the
store. round8268, red on this tip, is the guard for it and goes green with this round.

## Round 16765 (lane w27): the auto-dim veil follows playback, not the clock alone

The row promises "While a video plays and you stop touching the screen, the light slowly sinks after the time
you pick; any touch or key brings it back." Round 16687 pinned the chips' labels; nothing pinned the veil, and
its three parts can each go wrong alone: it appears only while a video plays, it comes back on the first
pointer move, and it never dims an idle-but-paused page. Measured on the tip: with `autoDim285 = 30` and a
looping local file, `#vpAutoDimVeil285` carries `on` (opacity .78) after 31 s untouched, is clear 1.8 s after a
pointer move, stays clear through 33 s of a paused page, and never appears with the setting at 0.

Guard: `tests/round16765-the-auto-dim-veil-follows-playback.browser.cjs` - control (setting off: the same idle time never dims), then 30 s (no veil before the
time picked, the veil really drawn after it, a pointer move brings the light back), then playback stopping
(the veil goes at once and never returns on a paused page). Two traps the guard carries: a 30 s clip ends
before a 30 s idle window, so the file loops; and the veil fades in over 1.4 s, so the class arrives before
the paint and the guard waits for the opacity rather than the class.

## Round 16922 (lane w27): the share row's chips follow the store on load

A video already in favourites, in Watch later and marked watched opened through the link box with "☆ Add to
favourites" (aria-pressed false) and "🕒 Watch later" (not drawn as on) - measured on addb9f9f8. The chips are
painted before the load sets curId and the load path repainted none of them; the watched chip only looked
right when the favourites chip's own paint happened to run. All three are repainted on load now, and a video
in no list still opens with all three offering to add it.

## Round 16931 (lane w27): the unwatched-count pin reads the line the card prints today

Round 14548 pinned the Watch later card so a row it badges Watched is not counted unwatched. The pin read the
line as `^Watch later1 unwatched · 10 min$`; a later round added " in total" to that badge (`{n} unwatched · X
in total`), so the guard went red on wording alone while the numbers it guards were right. Measured on the base:
"Watch later1 unwatched · 10 min in total" over the badged row, exactly the one unwatched row and its ten minutes.

The two pins now accept that suffix and nothing else changes; the guard still fails if the count or the minutes
move. Green on the tree: "ok: the count and the badge agree".

## Round 16840 (lane w27): the open card follows a removed favourite

With the "Let go of favourites" card open over 1,200 favourites, removing one favourite from the list left
the card listing 1,200 candidates while the store held 1,199 - measured on 798ea9846, unchanged after six
seconds. The card repaints when renderLib runs, but a favourite's own Remove goes through the
favourites-only repaint, which never reached it. It repaints from that path now; round10905, red on this
tip, is the guard and goes green with this round.

## Round 17513 (lane w27): the undo puts the rows back in the order they held

Watch later [Watched One, Fresh Two, Watched Three, Fav Four], Fav Four also a favourite. Tidy Watch later
-> "Already watched to the end (2)" -> Remove -> Undo said "Watch later restored" and the list came back
[Watched One, Fresh Two, Fav Four, Watched Three] - measured on bbc1a1959, the same on a second run. The
undo wrote the right order; saveLibInner's cross-tab merge rebuilt it with min(cur, stored) positions, so the
two rows the store still held kept their stored places and the row the undo brought back landed after them.
A restore now tells the merge that this tab owns that list's order for that one save.

## Round 17550 (lane w27): the pointer-rest card says when the queue is empty

A YouTube video loaded and the queue empty: the pointer-rest card's "Next video in queue" and
"Previous video in queue" cells were drawn enabled, and a press answered "Action chosen: Next video in
queue" in the card's own line while nothing ran. The app's refusal ("The queue is empty.") went to
#libError in the library card - measured at 390x844 it sat at y=42055 with the page at scrollY 0, and at
320x568 at y=45730. The dock's step chip already relays that sentence into its own line (round 15201);
the card now does the same, and only for the two queue steps, so a working cell still names its action.

## Round 17563 (lane w27): the badge and row-name passes scan only what changed

Two inline passes answered every mutation batch with a whole-document querySelectorAll: the locked-badge
pass (round 15402, .badge-chip) and the row-name pass (li.lib-item). Measured on the base at 390x844 with
twelve characters typed into the library search: 33 and 16 whole-document scans. Each pass now reads the
batch it was handed - the added nodes' subtrees, and for the badge pass the parent of a changed text
node - and the boot scan stays.

## Round 17574 (lane w27): the continue-chip pass scans only what changed

The continue row's Remove-chip pass answered every mutation batch with a whole-document
querySelectorAll for #continueList li.lib-item - 17 of them in one twelve-key typing burst, measured on
the base at 390x844. It now reads the batch it was handed (added-node subtrees, and the parent of a
changed text node), and the one whole-document scan left is the boot pass.

## Round 17602 (lane w27): the pointer-rest card says when the queue is empty

A YouTube video loaded and the queue empty: the pointer-rest card's "Next video in queue" and
"Previous video in queue" cells were drawn enabled, and a press answered "Action chosen: Next video in
queue" in the card's own line while nothing ran. The app's refusal ("The queue is empty.") went to
#libError in the library card - measured at 390x844 it sat at y=42055 with the page at scrollY 0, and at
320x568 at y=45730. The dock's step chip already relays that sentence into its own line (round 15201);
the card now does the same, and only for the two queue steps, so a working cell still names its action.

## Round 17605 (lane w27): the pointer-rest card says when the queue is empty

A YouTube video loaded and the queue empty: the pointer-rest card's "Next video in queue" and
"Previous video in queue" cells were drawn enabled, and a press answered "Action chosen: Next video in
queue" in the card's own line while nothing ran. The app's refusal ("The queue is empty.") went to
#libError in the library card - measured at 390x844 it sat at y=42055 with the page at scrollY 0, and at
320x568 at y=45730. The dock's step chip already relays that sentence into its own line (round 15201);
the card now does the same, and only for the two queue steps, so a working cell still names its action.

## Round 17639 (lane w27): the pointer-rest card keeps its rest time across a reload

Measured at 390x844 with one local file: the pointer-rest card's rest time set to 3 s, the page
reloaded, and the select back on its 1.5 s default with no stored value anywhere - while every
other setting the app offers survives a reload. The value is stored with the other preferences and
put back on the card when it is built; the guard holds both halves, the select keeping the choice
and pointer rest really waiting the chosen 3 s.

## Round 17642 (lane w27, test-only): the marker list names my landed bundle rounds

Round 17615 left a list of the comments a bundle rebuild must keep. Two rounds of mine that are on main,
17602 (the pointer-rest card answers on both paths) and 17605 (the line names the missing file), were
not in it; they are now, so a rebuild that drops either one fails at that guard. Round 17621's comment
The list keeps index.html's own comments: the guard reads the page source as well as the bundles, which
was measured both ways here.
