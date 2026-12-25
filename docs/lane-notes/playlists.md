# Lane notes: the playlists card end to end

This lane owns the playlists card: create, rename, the order of the playlists and the order of the rows inside one, the
`.m3u` import, and what a playlist does when a row in it is unavailable. Rounds are numbered 98xx.

## What each surface promises, driven on 2026-12-16 on base 74dee87a, and the guard that pins these readings was re-run green on the base this note landed against

Driven in a browser on a seeded store, reading the card's own status line (`#plMsg`), its toast and the store, not the
code. Every sentence below is the app's, quoted from what it printed.

- **Create** (`#plName` + `Save queue as playlist`). With a queue it says `Saved "Alpha" with 1 video.`; an existing
  name asks `A playlist named "Alpha" already exists. Replace it with the current queue?` before replacing; an empty
  queue says `The queue is empty. Add some videos to the queue first.`; no name says `Type a name first, for example
  Study.` A refused write shows the storage line and the save sentence is suppressed (round 7345/7425), and the name
  box is cleared either way.
- **Rename** (`More ▾` then `Rename`, which opens `#vpAskBg` with `New name for this playlist`). Saving says
  `Renamed.` and the card, the store and the `#plPick` "choose a playlist" select all follow the new name. A name
  another playlist already holds is refused with `You already have a playlist named "Beta".` - case-insensitively,
  because `plFind` lowercases. A locked playlist refuses with `This playlist is locked. Unlock it with the Lock chip on
  the playlist.`
- **Playlist order** (`Sort: Newest` / `Sort: A to Z` / `Sort: Recent`, plus `To top`). `To top` on a playlist that is
  already at the highest place it can reach says `This playlist is already first.`; after moving it says
  `Moved to the top: "X".` and adds `Sort is A to Z, so the new order shows when you switch Sort back to Newest.` when
  that is true. Both are honest as measured.
- **Row order** (`🎬 Videos (N)` opens `div.plv-row`s, each with `▲`, `▼` and `✕`). The arrows say nothing at all; the
  move is the row on screen. This is where round 9804 found a defect, below.
- **`.m3u` import** (`Import playlist`, `#plImportFile`). Measured on a file with a header, `#PLAYLIST:Trip`, four
  `#EXTINF` titles, two watch/youtu.be links, one repeat of the first link, one Windows path and one plain sentence:
  `Imported playlist "Trip" with 3 videos. 2 lines were not YouTube links - skipped.` The repeat was dropped and is not
  counted anywhere. The JSON reader on the same card counts repeats (`rows were not videos or were repeats - skipped.`,
  round 7339), so the two halves of one chip disagree about what a dropped row is. **Changed since:** round 9821 counts
  the `.m3u` half's repeats too and both halves say the same sentence, and round 11341 makes both halves agree on the
  reason a file's rows could not be used. Cap sentences are present and
  correct: `A playlist holds up to 50 videos - the other N were left out.` A file with no link says `That file had no
  YouTube links.`; a JSON backup says `That file is a full backup. Use Import backup above to restore it.`
- **A row that is unavailable**: not measured yet, and it cannot be measured the way the rest was. The test harness
  aborts every request that leaves the page, so every embed fails identically and an unavailable video cannot be told
  apart from a blocked network. The code path that matters is round 293's auto-skip on an embed error and round 541's
  `Play next in queue` chip; both were read, neither was driven. Next candidate for this lane.

## Round 9813: a filtered row moved past a row the filter was hiding

**What was false.** With the playlist's own search box filtering the rows, `▼` moved the row to `i + 1` in
`pl.items` - the storage index - so a row whose next neighbour was hidden swapped places with an invisible row. The
list on screen did not change: the number went `1.` to `2.` and the two visible rows kept their order. Measured on a
playlist of `Red apple`, `Blue sky`, `Green apple` with the search set to `apple` (rows 1 and 3 shown, `Blue sky`
hidden): one `▼` on the first visible row left the visible list as `Red apple, Green apple` while the store became
`Blue sky, Red apple, Green apple`. A second press then swapped the two apples, so the first press was not a no-op
either - it rewrote the saved order behind an unchanged screen.

**What is true now.** The arrow's target is the next row the filters are showing (`__plLenOk304`, `__plTxtOk305`,
`__plWatOk306`), and the arrow is off when there is no such row that way. One press now swaps the two rows the person
can see, the hidden row keeps its place (store `Green apple, Blue sky, Red apple`), `▼` on the last visible row is
disabled, and with no filter on nothing changes because the next row the filters show is the next row.

**Why the target is worked out at press time.** The first attempt computed it when the box was built, and the test
stayed red against the fixed file: the search box hides rows by setting `display:none` without rebuilding the box, so
a target fixed at build time is the hidden one. Worth knowing for anything else added to a `plv-row`.

Test: `tests/round9804-a-filtered-playlist-row-moves-among-the-rows-it-shows.browser.cjs` - red on the base at the
first swap assertion, green now. Witnesses run on the patched tree: round7465, round7360, round7372, round7339 (all
green), and `scripts/ci-static.test.cjs` 125/125.

## Round 9820: a box rebuilt under a search can be cleared in place

**What was false.** The search box's handler only toggled `display` on the rows already built, and `plvPaint` skips a
row the filters hide. So after any re-render with a search on - a row move, a `✕`, a rename, anything that calls
`renderPlaylists` - the box held only the matching rows, and clearing the search in place could not bring the others
back: measured `built` 2 after a row move with `apple` typed on the three-row playlist, and clearing left `built` 2 and
two rows shown. The card's own sentence in that state is `No video in this playlist matches the search - clear the
search to see them all.`, which was then false; the only way out was to close and reopen `🎬 Videos`.

**What is true now.** The search box repaints the box from the query, so the search and the rows agree in both
directions: one row move with `apple` typed, then clearing, shows all three videos again in place. The "nothing
matches" line is written by the builder alone, so it cannot be left behind either: typing `zzz` shows no rows and the
sentence, clearing brings all three back with the sentence gone, and the `🎬 Videos (N)` chip keeps the playlist's true
count through both (3, not the number of matches).

**The trap in the fix.** A repaint replaces the input the person is typing into, so the caret has to be put back:
`plvPaint()`, then re-set the new input's value to the raw text typed, `setSelectionRange(caret, caret)` and `focus()`.
The test asserts the caret is still in the search box after a repaint, which is what fails if a later change repaints
without restoring it.

Test: `tests/round9820-a-videos-box-rebuilt-under-a-search-can-be-cleared.browser.cjs` - red on the base at
"clearing the search shows every video again" with two rows shown, green now. Witnesses: round9813, round7372,
round7465, round7360, round7339, and `scripts/ci-static.test.cjs` 125/125.

Considered and not taken: building every row and letting the filters toggle `display`. It reads simpler, but the
"Pick many" bar picks every `.plv-row[data-vid]` in the box, so hidden rows would be picked by "All" - a new false in
place of the old one.

## Round 9821: the import names every row it leaves out, and counts one rightly

**What was false.** The `.m3u` half of `Import playlist` dropped a repeated link without a word, while the JSON half
of the same chip counts its repeats - so one file of four rows gave two different accounts of what was left out. And
both halves counted one row with a plural: the `.m3u` half said `1 lines were not YouTube links - skipped.` and the
JSON half said `1 rows were not videos or were repeats - skipped.` Measured on four rows (two links, one repeat, one
plain sentence) and on a four-row JSON file with the same repeat: the `.m3u` import said only `Imported playlist
"Trip" with 3 videos.`

**What is true now.** Both halves say one sentence, and it agrees with the count: `Imported playlist "Trip" with 3
videos. 1 row was not a video or was a repeat - skipped.`, and `2 rows were not videos or were repeats - skipped.` for
two. A repeated link is counted as a skipped row on the `.m3u` side now, and the singular sentence
`row was not a video or was a repeat - skipped.` is the app's existing plural sentence with the agreement the app
already uses everywhere (`__vpCountLine`, round 9200). The old `lines were not YouTube links - skipped.` sentence is
no longer said; no test pinned it.

Test: `tests/round9821-an-import-names-the-rows-it-leaves-out-and-counts-one-rightly.browser.cjs` - red on the base at
the first assertion (the `.m3u` import said nothing about the repeat), green now. Witnesses: round7339 (which pins the
plural sentence), round7372, round9820, round9813.

## Round 9822: a playlist rename says when it cut the name

**What was false.** A playlist name is cut to the 40 characters the card keeps, and the rename answered only
`Renamed.` - so a pasted 60-character name came back shorter with nothing saying why. Round 7376 gave a video's custom
name the same word at 120 characters (`Renamed. · the name was cut to 120 characters`); the playlist rename kept the
silence. Measured: renaming `Alpha` to a 57-character name left the card holding the first 40 and the status line
saying `Renamed.`

**What is true now.** The same shape as round 7376: `Renamed. · the name was cut to 40 characters`, and a name that
fits still says only `Renamed.` The sentence is the existing one with the count this card uses, and its Hindi and
Gujarati rows sit beside the 120-character ones with the same words.

Test: `tests/round9822-a-playlist-rename-says-when-it-cut-the-name.browser.cjs` - red on the base at the cut
assertion, green now.

## Round 9823: an empty playlist's controls say why nothing happens

**What was false.** A playlist can be emptied by removing its last video with `✕`, and then `Play`, the cover mosaic,
`Shuffle play` and `Play unwatched` all returned without a word - four controls that answer a press with nothing at
all, and the card's status line kept whatever it said last. Measured on a playlist seeded with no items: pressing
`Play` left the status line on the card's own hint, `Add videos to the queue, give it a name, and save it.`, and the
queue empty.

**What is true now.** All three say the card's existing sentence for an empty playlist, `No videos in this playlist
yet.`, in its status line (`plSay`, which is where this card answers its own refusals), and a playlist with a video
still plays it and says `Playing "One".` The row's play-from-here keeps its bare guard: it cannot be reached with no
rows to press.

Test: `tests/round9823-an-empty-playlists-controls-say-why-nothing-happens.browser.cjs` - red on the base at the
first `Play`, green now, with the non-empty case in the same test so the guard cannot swallow a real play.

## Round 9824: Sort by most played announced a sort that never happened

**What was false.** `Sort by most played` reordered `pl.items` and then saved the **library** (`saveLib()`,
`renderLib()`), not the playlist. So the order it announced was never written to `vp-playlists.v1` and the card was
never repainted: the toast said `Playlist sorted: most played first` with an Undo for a change nothing could see, and
a reload showed the old order. Measured on a three-row playlist with play counts 1, 3 and 5 in that order: after the
press the store still read `Rarely, Sometimes, Often`, the card still showed one playlist, and the toast carried the
sort and its Undo; after a reload, the same. The same chip also had no lock guard, while every other chip that
rewrites the order - Reverse order, Shuffle order, Sort A-Z, By length, By rating, Keep first, Split - refuses on a
locked list.

**What is true now.** It saves the playlist and repaints the card, reads the save before claiming anything, and
refuses on a locked playlist with the card's own lock sentence. Unlocked, the store and the box both read `Often,
Sometimes, Rarely`, and the Undo restores the previous order through the playlist store.

**Both halves were proved able to fail separately.** On the base the test fails at the lock assertion. With only the
lock guard added and `saveLib` left in place, it fails at the store assertion (`Rarely, Sometimes, Often` after the
sort) - which is the never-persisted claim, measured rather than assumed.

Test: `tests/round9824-a-locked-playlist-cannot-be-resorted.browser.cjs` - green now. Witnesses: round9823,
round9822, round9821, `scripts/ci-static.test.cjs` 125/125.

## Round 9825 - every chip that writes a playlist, checked against the four things the sort chip lacked

Round 9824 fixed one chip (Sort by most played) that saved the library instead of the playlist, repainted nothing, read
nothing before it claimed, and ignored the lock. This round asked the same four questions of every other chip in the
card on bbf90d76: does it save the playlist, does it repaint the card, does it read the save before it claims anything,
does it refuse on a locked playlist.

Chips that only read the card and write something else - Play, Shuffle play, Play unwatched, All watched, Mark
unwatched, Add to queue, Queue playlist unwatched, Queue playlist top rated, To Watch later, Compare, Export, Copy list,
Save as text file, Save as .m3u - have none of the four to answer.

| chip | saves the playlist | repaints the card | reads the save | refuses when locked |
| --- | --- | --- | --- | --- |
| Sort by most played | yes (9824) | yes (9824) | yes (9824) | yes (9824) |
| Update | yes | yes | yes | yes |
| Add queue | yes | yes | **no - fixed here** | yes |
| Remove watched | yes | yes | yes | yes |
| Remove duplicates | yes | yes | yes | yes |
| Reverse order | yes | yes | yes | yes |
| Shuffle order | yes | yes | yes | yes |
| Merge into | yes | yes | yes | yes (the target's) |
| Split | yes | yes | yes | yes |
| Keep first | yes | yes | yes | yes |
| By length | yes | yes | **no - fixed here** | yes |
| Sort A-Z | yes | yes | yes | yes |
| By rating | yes | yes | yes | yes |
| Rename | yes | yes | **no - fixed here** | yes |
| Duplicate | yes | yes | **no - fixed here** | n/a - it makes a new playlist, the source's lock does not apply |
| Make a copy | yes | yes | yes | n/a |
| To top | yes | yes | yes | n/a - reorders the list of playlists, not a list's contents |
| Note | yes | yes | **no - fixed here** | n/a - the lock names Rename, Delete and removing videos |
| Pin | yes | yes | yes | n/a |
| Lock | yes | yes | yes | n/a - it is the lock |
| Delete | yes | yes | yes | yes |
| Save queue as Music | yes | yes | yes | n/a |

Four of the five that did not read their save were covered by accident: `savePlaylists` leaves `plFail7345` set when it
fails, and `plSay` swallows the very next sentence, so the claim never reached the card - a promise kept by the
neighbour's flag, and gone the moment anything between the save and the claim says something. The fifth, By length,
was not covered at all: its sentence went through that same swallow but its `toastUndo` did not, so a refused write put
"Playlist sorted, shortest first: Study" with an Undo on screen for a sort the store had refused.

Measured on the base with the device refusing every write to `vp-playlists.v1`: pressing By length left the store at
Long one, Short one and put up that toast. After the fix all five chips read their own save: the card says "Could not
save: browser storage is full or blocked...", no chip claims anything, and no toast offers Undo. With the writer put
back, the same By length press says what it did and the store reads Short one, Long one (then the queue row with no
known length at the end).

Three mutations, each run as its own measurement: removing the four new gates *and* the swallow goes red at "a refused
add is not announced"; removing only By length's toast gate goes red at the toast; removing only the swallow, with all
five gates left in place, stays green - so the fix no longer depends on the neighbour's flag.

Test: `tests/round9825-a-refused-save-is-not-announced-by-a-chip.browser.cjs`.

## Round 9826 - the queue's count at one, in all three languages

From worker 9's count sweep, by way of main: the paste-links box says "Added {n} to the queue." and that sentence is
reachable at one. English reads right there because the sentence carries no noun - "Added 1 to the queue." - so the
defect was invisible in English and in every test written with two links. Hindi printed "कतार में 1 जोड़े." with the
plural verb where the app's singular is जोड़ा, and Gujarati printed "કતારમાં 1 ઉમેર્યા." where the singular is ઉમેર્યો.

Measured on the base by pasting one bare video id into the box in each language: Hindi "कतार में 1 जोड़े.", Gujarati
"કતારમાં 1 ઉમેર્યા.", English "Added 1 to the queue." After the fix, one link reads "कतार में 1 जोड़ा." and "કતારમાં 1
ઉમેર્યો.", two links still read the plural ("कतार में 2 जोड़े.", "કતારમાં 2 ઉમેર્યા."), and English is unchanged.

The singular key is new and its Hindi and Gujarati are built from the verbs the app already uses for one video
("1 वीडियो कतार में डाला गया", "1 વિડિયો કતારમાં નાખ્યો"): जोड़ा / ઉમેર્યો. Both call sites take the branch - the toast
and the box's own line.

Checked in the same sweep and correct already, named so nobody re-checks them:
- The calendar's four day-count sites all branch `g.length === 1 ? T("1 video") : T("{n} videos")`.
- The queue's five "1 video added to the queue" / "{n} videos added to the queue" sites, the watched-removal pair, and
  the restore-row pairs all branch the same way.
- "Snoozed {n} videos for a day" would read "Snoozed 1 videos for a day" at one, but it is not reachable there: the
  chip is hidden below two unsnoozed rows and the handler returns at zero. Guarded by hiding, not by a singular branch.
  Leave the hiding in place; adding a branch without it would be dead code.

Test: `tests/round9826-the-queue-count-at-one-in-every-language.browser.cjs` - red on the base at Hindi one, and red
again at Gujarati one when only the Gujarati singular is reverted to the plural, so both halves are load-bearing.

## Round 9827 - the one-shot swallow is gone; the save's verdict is the only thing a chip can go by

`savePlaylists()` used to leave `plFail7345` set when it failed, and `plSay` swallowed exactly one sentence after it.
That made four of round 9825's five chips look guarded when they were only borrowing a neighbour's flag - and the flag
ate whatever sentence came next, which is not always the claim it was meant to swallow. Measured on the base: with the
device refusing every playlist write, pressing Delete (which reads the save and correctly says nothing) left the flag
standing, and the very next tap - Sort A-Z on a one-video playlist - was eaten, so the card still showed "Could not
save..." where the refusal "A playlist needs at least two videos to sort." belonged. The person taps a chip and nothing
answers.

The flag is gone. `savePlaylists()` returns the verdict (it always did), `plSay` always speaks, and the chips that had
been leaning on the flag read it themselves: Pin, Lock, the speed, volume, quality and Group chips, Save queue as Music,
the .m3u import, the .json import, and Add to playlist. Round 9825's five keep their own checks and do not fall back on
anything shared.

Correction to the round 9825 table above: Pin and Lock were marked "reads the save: yes". They did not - they saved and
then claimed, and only the swallow kept them quiet. The audit's window looked for `=== false` anywhere in a handler, and
both handlers carry it in their toast line, so the check passed on the wrong line. They are fixed here. A property check
has to look at the statement that claims, not at the handler.

Measured after the fix: the same two taps give "A playlist needs at least two videos to sort."; a refused Pin and a
refused Lock claim nothing; with the writer put back, the pin speaks and the store really holds it. Mutation: taking the
Pin gate back off goes red at "a refused pin is not announced", so the new gates are load-bearing.

Test: `tests/round9827-a-refusal-after-a-failed-save-is-heard.browser.cjs`.

## Round 9828 (source only) - the same audit again, at the statement that claims

The round 9825 table was built by searching each handler for the save's verdict, and round 9827 found that this passes
on the wrong line: Pin and Lock carry `=== false` in their toast line and claim on the next one. The audit was re-run
the way `docs/guard-discipline.md` rule 14 now says to run it - find the statement that puts the words on screen and ask
whether THAT statement is conditional on the write it describes, or on an early `if (ok === false) return;` above it.

Result on main after round 9827 (app-1.f81cc425eb.js), every chip in the card that claims something about the playlist
store: all of them are conditional. Reverse order, Shuffle order, Sort A-Z, Sort by most played, By length, By rating,
Keep first, Split, Merge into, Remove watched, Remove duplicates, Update, To top, Delete, Rename, Add queue, Duplicate,
Note, Pin, Lock, Group, speed, volume, quality, Save queue as Music, both imports, Add to playlist. The refusals on the
card (locked, needs two videos, nothing new, already first, and the rest) are refusals and have nothing to save, so
nothing to be conditional on.

Still not conditional, and left alone on purpose because they do not touch the playlist store:
- `Save as text file`, `Save as .m3u` and `Export` say "Playlist saved as a text file." / "saved as an .m3u file." /
  "saved as a file." after handing a blob to the browser. Whether the download really started is not something this card
  can see, and the copy fallback has its own catch ("Could not copy. Try again."). A round that measured it would have to
  intercept the download; it is a lead, not a finding.
- Play, Shuffle play, Play unwatched, All watched, Mark unwatched, Add to queue, the two Queue playlist chips and To
  Watch later claim about the queue or about playing, and they read `saveLib()` where they write the library. They are
  not this card's store and were not changed.

Round 9828 closed the export lead above, and it was not the sentence that was wrong. Reading the three download
chips side by side: Save as text file and Save as .m3u both wrap the blob, the anchor and the click in a try/catch;
Export has none, so when the anchor's click throws - what a blocked or sandboxed download does - the handler dies with
an uncaught error and the card says nothing at all. Measured by making `HTMLAnchorElement.prototype.click` throw: on the
base, pressing Export left the card on whatever it said before and put a pageerror out. It answers now with the app's
own "Could not save the file. Try again." (hi "फ़ाइल सेव नहीं हुई. फिर कोशिश करें.", gu "ફાઇલ સાચવી ન શકાઈ. ફરી પ્રયત્ન
કરો.") - a sentence already in the table and already the answer to this exact failure in three other catch blocks, so
no new wording entered the app. Mutation: emptying that catch goes red at the answer sentence.

Method note for the next person: the scan that produced the 9825 table is in this lane's history and it is wrong in one
way worth copying from - it looked for the verdict anywhere in the handler. The corrected scan looks for the claim
statement itself. Neither scan can see a claim written in a shape the scan does not expect, so the table is a starting
point, not a proof: the statements above were read, not only counted.

## Round 9829 - two chips claimed a queue the app had already rolled back

Add to queue and To Watch later are the two chips on this card that write the library, and both said what they had done
without reading the save. `saveLib()` puts every list back to exactly what the store holds when the write is refused
(round 8773) and says one sentence for it - so the card was claiming "Added 2 videos to the queue." over a queue the
device had refused and the app had already emptied again. Measured on the base with `vp-library.v1` refusing every
write: "Added 2 videos to the queue." and "Parked in Watch later: 2 (Study)." both said over empty stores.

Both read the save now. With the writer restored, both speak and the rows really land (queue 2, later 2). Mutations:
taking off the Add gate goes red at "a refused add is not announced"; taking off the Park gate goes red at "a refused
park is not announced".

Test: `tests/round9829-a-queue-claim-after-a-refused-write.browser.cjs`.

Round numbers: this lane's block was 9820-9829 and 9829 was the last of it. Main then allocated 9330-9339, but that band
is already fully used by older rounds (9330 through 9339 all appear in docs/lane-notes and tests), so it is not
available - the next allocator should check before handing it out again.

## Round 10000 - the playlist popovers measure the visible screen

From worker 5's viewport sweep via main: on a phone, `vh` resolves to the large viewport - the height the screen has
before the URL bar takes its share - so a popover capped in `vh` runs past what a person can actually see once the bar
shows. Round 9859 converted the rest of the page's pockets to `dvh` and did not reach these two. Read from main after
9859 landed (merge 7d8aff95): `.pl-pop` still `max-height:70vh` and `.pl-more-menu` still `max-height:min(70vh,480px)`.

Both are `dvh` now, at the same sizes - `70dvh` and `min(70dvh,480px)`. This is a unit fix and not a resizing: the
46/12/80 figures elsewhere on the page are those rules' own sizes, not a convention to copy, and matching them would be
a design change smuggled in under a unit change.

The guard, and what it can and cannot prove: with no dynamic browser chrome in the harness, `dvh` and `vh` resolve to the
same number, so the computed height is not the measurement. The measurement is the rule the script the page names
carries (guard rule 2), plus one behavioural witness that the rule still parses and applies - a misspelled unit leaves
the popover uncapped, which the computed style does show. Proven able to fail two ways: the text pin is red on the base,
and with the text pins removed and the unit misspelled `70dv` the witness is red on "resolves to a real length, not to
none".

Test: `tests/round10000-the-playlist-popovers-measure-the-visible-screen.browser.cjs`.

Round numbers: this lane's band is 10000-10009. 10000 is taken by this round; grep docs/lane-notes and tests for
"Round 1000x" before taking the next one.

## Round 10001 - the row remove never removed anything

The Videos box's row `✕` is labelled "Remove from playlist" and answers "Removed from the playlist." with an Undo. It
moved the video to the END of the list. Measured on main before the fix, on a three-video playlist: removing the first
video left the store at Second, Third, First, in the box and on disk, and it stayed that way across a reload.

The cause is the save's cross-tab merge. `savePlaylists()` merges this tab's copy with the stored one so a video another
tab added is not dropped, and for that it appends every stored video this tab lacks. It could not tell "another tab
added this" apart from "this tab deliberately removed this", so the removed video came back at the end. The merge
already keeps a `removed` set for whole playlists by name; it had nothing for videos inside one.

The merge now reads the baseline it already holds: a video in the baseline's copy of this playlist and gone from this
tab's copy was removed on purpose, and is not appended back. That is the same shape as the playlist-level `removed`
set, and it leaves the other-tab case alone - a video this tab never saw is not in its baseline, so it is still
appended.

Test: `tests/round10001-the-row-remove-really-removes.browser.cjs` - red on the base at the store assertion, and red
again when the one new condition is taken off. It also removes the row that becomes first after the first removal, so a
first-row-only fix cannot pass it, and it reloads to prove the removal survives.

Two things found on the way and left alone: the row `▲` move and the `✕` both save without reading the save's verdict,
so a refused write leaves the box showing a change the device did not take (the library lists got that rule in round
8773 and this box has not); that is a round of its own, and it is worth doing after this one, because until now the
remove never worked at all, so the refusal case could not be measured honestly.

## Round 10002 - the Videos box shows what the device kept

The row `▲` and `✕` in the Videos box wrote the playlist and then left the box showing a change the device had refused.
Round 8773 gave the library lists the rule - a refused write leaves every list exactly as the store holds it, so no path
can show a row the device did not take - and this box never got it. Measured with `vp-playlists.v1` refusing every
write: a refused move showed the new order in the box, a refused remove took the row off the page, and both were back
the way they were at the next open with only the storage warning to explain it.

Both read the save now and put the list back from a snapshot taken before the change, then repaint. With the writer
restored, the move and the remove both show and are written, so the guard refuses the refusal and not the chips.

Test: `tests/round10002-the-box-does-not-show-a-write-the-device-refused.browser.cjs` - red on the base at the move,
and each half mutation-proved: taking the move's rollback off goes red at the box order; taking the remove's rollback
off goes red one step later, because the box then starts the next step a row short.

The one trap worth writing down from this round: the snapshot has to be taken BEFORE the row comes out. The first
version of the patch snapshotted after the `splice`, so the rollback faithfully restored the removal, and the test said
so on the first run.

## Round 10003 - Shuffle play announced a queue the device refused

Shuffle play replaces the queue, then says "Playing in shuffled order: <name> - N videos." and starts playing. It read
the save for its Undo but not for its sentence or its play, so with the device refusing every library write the card
claimed to be playing a shuffled queue that saveLib had already put back (round 8773), and it started playing from the
rolled-back queue. Measured on the base: the card's line read "Playing in shuffled order: "Study" - 3 videos." over a
store that still held an empty queue.

All three - the sentence, the Undo and the play - read the save now. Nothing new is said on a refusal: saveLib answers a
refused library write with one failing toast (round 9445, "Could not save: browser storage is full or blocked..."), and
the card's own line simply stops claiming. That is the shape this card should keep: the store that refused speaks, and
the chip does not.

Test: `tests/round10003-shuffle-play-does-not-claim-a-queue-the-device-refused.browser.cjs` - red on the base at the
sentence, red again with the one new condition taken off, and the same chip still speaks and really fills the queue once
the writer is restored.

Trap for the next person, and it cost a run here: the assertion first looked for the refusal sentence on the card's
`#plMsg`, and it is not there - a refused *library* write is answered by a toast, while the playlist store's own
refusals use `#plMsg` through `plSay`. Check which store refused before deciding where the sentence should be.

## Round 10004 - a searched playlist leaves as the whole playlist, and the import agrees (measured, nothing changed)

Main asked whether the .m3u export's sentence and the import's sentence agree about a playlist whose card is searched.
They do, and this round records why rather than changing anything.

Measured on a three-video playlist with the card searched to two rows: pressing Save as .m3u wrote a file holding all
three links, and the card said "Playlist saved as an .m3u file." with no mention of the search. Importing that same file
back said "Imported playlist "Study (2)" with 3 videos." So the export does not narrow to the card's search at all - it
writes `pl.items` - and both sentences describe the whole playlist, which is what both of them do.

That is the opposite of the library's exports, and deliberately so as of this measurement: favourites, Watch later and
Recently watched narrow to the library search and say so (rounds 9455 and 9457, "{n} of {m} videos - your search and
filters narrow the file"), while a playlist's export is the playlist. Neither sentence is false. The difference is worth
knowing before anyone "fixes" the playlist export to match the library's: that change would need the narrowing sentence
added in the same commit, or the export would claim a whole playlist over a narrowed file.

The test pins the current behaviour so that a future change which makes the playlist export follow the search cannot
land silently: it captures the real download, counts the links in the file, and imports it back to compare the import's
count. Mutation: making the .m3u builder filter by the card's search turns the file into two links and the test goes red
at "the file holds the whole playlist".

Test: `tests/round10004-a-searched-playlist-leaves-as-the-whole-playlist.browser.cjs`. No product change.

## Round 10005 (source only) - the export and import pairs, first pass

Main's next seam: for each export/import pair, does the export's sentence describe what the file actually holds, and
does the import's sentence describe what it actually took. This is the first pass over the pairs, read from the source
rather than driven, and it says plainly which ones are read and which are not.

| pair | what the file holds | what the export says | verdict |
| --- | --- | --- | --- |
| Watch later text | the card's view - search and filters narrow it | "Watch later saved as a text file" + "{n} of {m} videos - your search and filters narrow the file" | agrees (round 7366, 5643) |
| Favourites / Watch later / Recently watched .m3u | the card's view | the same narrowing sentence through saveM3u330 (round 9455) | agrees |
| Queue .m3u | the card's view | "Queue saved as an .m3u file." + the narrowing sentence (round 9457) | agrees |
| A playlist's .json / .txt / .m3u | the whole playlist, search ignored | "Playlist saved as ..." with no mention of the search | agrees, and pinned by round 10004 |
| All playlists as text / copy | every playlist with rows; empties skipped | "All {n} playlists saved as a text file." + "{n} empty playlists were skipped" | agrees (round 7355) |
| Playlist import (.json and .m3u) | the rows the file holds | "Imported playlist "X" with N videos." + rows left out by the 50 cap | agrees (rounds 489, 9821) |
| Backup export | queue, favourites, playlists | "Backup saved (N queued, M favourites, P playlists)" | agrees (round 18501's fix) |

Not read yet, and this round does not claim anything about them: the backup import's own sentence about what it took
(and what it skipped), the Check backup chip's verdict, the bookmarks and subscriptions imports, and the queue's own text
file. Those are the next pass.

The danger this table exists to name, and the reason it belongs here rather than in one round's section: two exports can
be honest and still disagree about the same gesture. A playlist's export writes the whole playlist while the library's
writes the card's view and says so. Either is true; a change that makes the playlist export follow the card's search
without adding the narrowing sentence in the same commit would leave a file that holds a subset under a sentence that
claims the playlist. Whoever makes that change owes the sentence too.

## Round 10006 - the backup pair: the export names what the file holds, the import what it took (measured)

The pair that carries the most, and the first of the four unread pairs from round 10005. Measured by round-tripping the
app's own file: a device with two queued videos, one favourite, one Watch later row, one history row and one playlist
exported, then the same file was imported into a device whose stores had been emptied.

The export said: "Backup saved (2 queued, 1 favourite, 1 playlist). History included: 1. Watch later included: 1. Restore
points included: 1." The file held exactly that. The import said: "Imported 2 queued, 1 favourite and 1 playlist. Watch
later restored: 1. History restored: 1." and the stores then held 2 queued, 1 favourite, 1 later, 1 playlist. Both
sentences describe what they actually did, and the counts agree with each other and with the stores.

One thing that looked like a gap and is not: the import did not name restore points in the first round trip, because the
restore point the export counted was still on the importing device, so nothing was new - the import names restore points
when it actually restores any (line 19208). Worth knowing before anyone reports it as missing.

Two traps for the harness, both of which cost this round attempts:
- The import asks before it merges (`vpConfirm`). A harness that does not answer it sees nothing happen and no message,
  which reads exactly like a broken import. Answer it, as round 9829's test does for the delete chip.
- The import reloads the page when it carries settings, so the message must be read after the navigation. Reading
  straight after the file is set reads an empty line, because the context is destroyed.
- And a synthetic `change` event on `#libImportFile` does nothing at all: the handler at 35842 sets a `bypass` flag and
  re-dispatches, so a hand-made `DataTransfer` + event is swallowed. Drive it with `setInputFiles`, as round 9821 does.

Test: `tests/round10006-the-backup-says-what-it-saved-and-what-it-took.browser.cjs`. It pins the current behaviour, so
the mutation that makes the export count one queue row too many turns it red at the export sentence.

## Round 10007 - Check backup names the five stores the restore line already names (measured)

The backup pair is the one that reads a file and tells a person what is in it before anything merges, so its sentence
is a claim about someone's file and nothing else checks it. Rounds 9460 and 9467 taught the restore line to name the
media shelf, the saved media positions, the media collections, the local file history and the saved positions for local
files, because the line named none of them. The check side never got the same five.

Measured before the fix: a backup whose only content was a shelf of two films, one saved media position, one media
collection, two local file rows and one saved position checked as "Queue 0 - Favourites 0 - Watch later 0 - Playlists 0
- Settings yes. Looks good - Import backup above merges it into this device." Every store the file held was unnamed, and
the promise this checker has kept since round 230 - every section the export writes is named with its count - was
broken for them.

Now: "... - Media shelf 2 - Media positions 1 - Media collections 1 - Local file history 2 - Continue watching 1 -
Settings yes. Looks good ...". Each is named only when the file carries it, with the words the storage card and the
restore already use, so no new phrase and no new translation. The counts are the same rule the restore counts by: array
length for the three media stores, key count for the two local-file stores.

Test: `tests/round10007-the-check-names-the-stores-the-file-holds.browser.cjs`. It drives `#libCheckFile` with the file
and then imports the same file, so the two sentences are read about one file. The mutation that makes the check count
one shelf row too many turns it red at the check sentence.

One thing this round did not fix and the next lane should know: the check counts a media shelf's rows as the file holds
them, while the import's shelf reader drops a row without a usable url. A file carrying two rows the reader would refuse
checks as "Media shelf 2" and restores none. That is round 8229's class (a promise the import cannot keep) and it needs
the shelf cleaner reachable from the checker, which is a bigger change than this round.

## Round 10008 - the subscriptions import reads the write it depends on (measured)

Main's question for the two unread imports, taken as one round. The bookmarks import already reads its write: round
9994 put the rows back and named the refusal when saveLib() says the device did not take them, and its "did not fit"
sentence covers the one cap it has. Nothing false was left there.

The subscriptions import did not. It pushed its channels, called vpChansSave() and never read the answer, then said
"Channels imported: N". With the device store full that write is refused: nothing is kept, the rows sit in memory until
the next reload, and the person reads a count of channels they do not have. The add and remove paths beside it (lines
22417 and 22426) already read the verdict and put the row back; the import was the one that claimed.

Measured before: store filled to the brim, a two-channel subscriptions.csv imported, the toast read "Channels imported:
2" and vp-chans.v1 held nothing. After: the same import says a refusal - "Could not save. Device storage may be full." from the card, or the longer
storage warning vpChansSave raises itself, whichever the toast shows last; both are the app's own words for a refused
write and both are translated - the list is back to what the device holds, and
the same file imported with room again says "Channels imported: 2" with both channels in the store.

Test: `tests/round10008-the-subscriptions-import-reads-the-write.browser.cjs`. Red first on the refusal path, green
after, and the mutation that ignores the verdict again ("(vpChansSave(), true)") goes red on the same assertion.

The rule this round is round 14's, one surface out: a chip that writes a store and then speaks must read the verdict it
was given. The pattern to copy is round 9320's test - fill the store down through every chunk size, act, read the
sentence, then empty it and act again so the honest path is proved too.

## Round 10009 - the queue's text file round-trips, and the pair sweep closes (measured)

The last of the four unread pairs from round 10005. The export writes one numbered title line above each link
("1. First video" then "https://youtu.be/aaaaaaaaaaa") and says "Queue saved as a text file"; the import reads titles from
exactly that shape and says "Added N to the queue."

Measured by round-tripping the app's own file: a queue of two titled rows exported (the chip's own blob captured, not a
hand-written file), the queue emptied, the same text picked back through Add links from a text file. The file held both
rows with their titles; the import said "Added 2 to the queue."; the store held the same two ids in the same order with
the same titles. Both sentences describe what they did, and the file is readable by a person as well as by the app.

Test: `tests/round10009-the-queue-text-pair-round-trips.browser.cjs`. It pins current behaviour, so the mutation that
makes the export stop writing the title line turns it red at the file assertion - the import then brings rows back with
empty titles and the sentence would still say "Added 2".

That closes the pair sweep. Of the pairs asked about in round 10005: the backup pair agrees (10006) and its check was
fixed for five stores the restore already named (10007); the bookmarks import already read its write (9994) and the
subscriptions import did not (10008); the queue's text file agrees (this round). Nothing from the sweep is left unread.

## Round 10070 - the check counts the rows the readers keep, closing the gap round 10007 left

Round 10007 named the media shelf, the saved media positions and the media collections in Check backup, counting the
rows the file held. The import does not keep every row: the shelf reader refuses a row without a usable http(s) link and
any YouTube link, the positions reader refuses a position within three seconds of the end, and a collection with nothing
readable is dropped whole. So a file of rows the readers refuse checked as "Media shelf 2 - Media positions 1 - Media
collections 1" and restored none of them - round 8229's class, a promise the import cannot keep.

Measured before: that file checked with all three named. After: none of the three is named for it, because nothing would
arrive; a file of rows the readers keep still reads "Media shelf 1 - Media positions 1 - Media collections 1". Each count
is the reader's own rule now - the same shape chapters and tags already follow in this checker - with the old raw count
only if a reader is out of reach.

Test: `tests/round10070-the-check-counts-what-the-reader-keeps.browser.cjs`, red first, and the mutation that counts the
shelf as the file holds it goes red on the same assertion. Round 10007's own test was updated in this landing: its
fixture's position and collection rows were not shapes the readers keep, which is exactly why it read as a gap.

## Round 10071 - a text file that adds nothing says so, and counts links not lines

Add links from a text file runs the paste box's own add button, then rewrote its line whenever the box held anything.
Measured: a file whose only link was already queued read "Added 0 to the queue. 2 links kept in the box - make room in
the queue and add again." Both halves were false - nothing was added, the "2 links" were a title line and its link, and
the queue was nowhere near full. A file with no links at all read "Added 0 to the queue. 3 links kept in the box ...".

Now: the line gives a count only when something landed ("Added 1 to the queue."), leaves the add button's own line alone
when rows really did stay behind because the queue is full (that line names the reason), and otherwise says "Nothing was
added." - the state sentence round 9312c already put on the paste path. And the kept-behind count counts the lines the
add button would read as a link, not every line, so a title line is never reported as a link.

Test: `tests/round10071-a-text-file-that-adds-nothing-says-so.browser.cjs`, red first on the already-queued file, and the
mutation that writes the line whenever the box holds anything goes red on the same assertion. The box is cleared between
the three files in the test, because a link kept behind from one import is still there for the next and would answer for
it.

## Round 10072 - the playlist import reads the write it depends on

Import playlist has two halves, .m3u and this app's JSON. Both pushed the list, called savePlaylists(), and then spoke
only when the verdict was not false - so a refused write said nothing at all. Measured with the device store full: the
card showed the imported playlist, plMsg stayed quiet, vp-playlists.v1 held nothing, and the playlist was gone at the
next reload. The card showed a playlist the device did not have.

Now both halves take the playlist back out of the list, repaint, and name the refusal in the words the app already uses
("Could not save. Device storage may be full."). With room again the same file says "Imported playlist \"From a file\"
with 2 videos." and the store holds it.

Test: `tests/round10072-the-playlist-import-reads-its-write.browser.cjs`, red first, and the mutation that puts the JSON
half back to claiming the write goes red on the same assertion. This is round 10008's rule one surface over: a chip that
writes a store and then speaks must read the verdict, and on a refusal must take back what it pushed.

## Bundle rounds: pass --prep, do not loop --no-prep

Round 10071 lost its first attempt to a dirty merge: main relinked app-1 while the round was being prepared, and land.py
closed that PR with the reason in its body. The second attempt only landed because main happened to hold still. Round
10072 passed `--prep` from the start and landed on the first attempt while main moved twice underneath it.

So for any round that touches index.html or app-1*.js, write the round's own re-apply as a script and give it to land.py
as `--prep "sh /tmp/w9/prepNNNNN.sh"`. The script must fetch, reset, re-run the applier, relink, delete every bundle
index.html does not name, regenerate the patch module against the new base, and print the four lines land.py reads. The
shape that worked, with the two traps that cost lanes whole attempts (the old bundle name comes from git ls-files, never
from the previous base; and the deleted bundle goes in `delete`, not `files`):

    #!/bin/sh
    set -e
    cd /home/sandbox/vp
    T=tests/roundNNNNN-....browser.cjs
    git fetch -q origin +refs/heads/main:refs/remotes/origin/main
    git reset --hard -q origin/main
    git clean -qfd -e node_modules
    OLD=$(git ls-files 'app-1.*.js' | head -1)
    python3 /tmp/w9/applyNNNNN.py "$OLD" >/dev/null      # exact-string edits, count==1 asserts
    node scripts/vp-relink.cjs "$OLD" >/dev/null
    NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
    for f in $(git ls-files 'app-1.*.js') $(ls app-1.*.js 2>/dev/null); do
      [ "$f" = "$NEW" ] || { [ -f "$f" ] && rm -f "$f"; }
    done
    cp /tmp/w9/noteNNNNN.md docs/lane-notes/playlists.md
    cp /tmp/w9/keepNNNNN-test.cjs "$T"
    BASE=$(git rev-parse HEAD)
    python3 scripts/mkpatch.py /tmp/w9/patch-NNNNN.py "$BASE" index.html "$NEW" docs/lane-notes/playlists.md "$T" "$OLD" >/dev/null
    echo "base $BASE"
    echo "files index.html $NEW docs/lane-notes/playlists.md $T"
    echo "delete $OLD"
    echo "patch /tmp/w9/patch-NNNNN.py"

Run the landing in the background (`nohup setsid sh /tmp/w9/landNNNNN.sh > /tmp/w9/lNNNNN.log 2>&1 &`) and poll the log,
because a bundle landing is about 140 s against a 118 s shell wall and a killed call leaves the work half-reported. Read
origin/main for the round's own marker before re-running: a refusal that says "nothing changed against origin/main" is
usually a landing that merged inside the killed call.

## Round 10074 - the mix builder reads its write

The Mix builder's Save as playlist pushed the list, called savePlaylists() and never read the answer, then said "Mix saved
as a playlist: <name>". Measured with the device store full: that sentence over an empty vp-playlists.v1, and the mix was
gone at the next reload. Every other save in that card reads the verdict (rounds 7430, 9825, 10072); this one was left
claiming.

Now it reads the verdict, takes the list back out, repaints, and names the refusal in the app's existing words. With room
again the same mix says "Mix saved as a playlist: Mix builder Dec 17" and the store holds it.

Test: `tests/round10074-the-mix-builder-reads-its-write.browser.cjs`. The mix needs one row with a known length, so the
fixture puts the row in Favourites and the same id in history with a duration - plItemDuration reads infoCache first and
history second, and a row with no length never enters a mix at all. The mutation that ignores the verdict again goes red
on the same assertion.

Sweeping the call sites: `grep -n "savePlaylists()" app-1.*.js` lists them all, and the ones still worth a look are the
paths that read the verdict but do not take the row back out (the Music save at the queue card is one) - they say nothing
false, but the card can show a playlist the store does not hold.

## Round 10075 - a refused save leaves no row, and the family it belongs to

The queue card's Save queue as Music read savePlaylists()'s verdict before announcing the save, but never took the row
back out. Measured with the device store full: the card showed a Music playlist, vp-playlists.v1 held nothing, and the
reload lost it. The sentence was already true; the row was the lie.

Policy for this family, decided here rather than left to taste: a refused save both takes the row back out and names the
refusal, in the app's existing words ("Could not save. Device storage may be full."). Silence would leave a person
looking at a list that shrank or grew with no explanation, and every other refused write in the app speaks. The control
that proves it is the one in the test: the card after the refusal must equal the card after a reload, with the store
still full.

The sweep, so the next lane does not rediscover it: `grep -n "savePlaylists()" app-1.*.js` finds 83 call sites. 31 of
them read the verdict and leave the change on screen - the family - at these lines of app-1.608ca1f43a.js: 4216, 4224,
4239, 4244, 17278, 17290, 17413, 17414, 17534, 17558, 17623, 17685, 17724, 17753, 17812, 17814, 17906, 18012, 18056,
18186, 18222, 19140, 19602, 31394, 31410, 37010, 37061, 37113, 37193, 39427, 56873. They fall into three shapes: creating a
whole row (Music, Top rated, the .m3u and JSON imports), mutating a row (add, remove, sort, rename, duplicate, reverse,
keep-first-N, merge, split, move to top), and the per-playlist settings saves. Round 10074 fixed the mix builder's create
(it never read the verdict at all) and this round fixes Music. The rest are the same repair - put back what was there,
repaint, name the refusal - and each needs its own red test.

Test: `tests/round10075-a-refused-music-save-leaves-no-row.browser.cjs`, red first on the card still showing "Music", and
the mutation that drops the take-back goes red on the same assertion.

## Round 10076 - are the 31 save sites reachable? All of them (measured)

Main asked, before the shape rounds, how many of the 30-odd verdict-reading saves sit on paths a person can actually
reach, so a dead row is named and routed rather than repaired here. Measured, not guessed: boot the page with one saved
playlist and read each control's box.

- The five id-based controls are on screen at boot: `#plSaveBtn`, `#plImportBtn`, `#saveMusicBtn`, `#libImport`,
  `#plAddCurBtn` - all `visible`.
- The chips inside a playlist's popover (pin, lock, sort by most played, note, add queue, merge into, by length,
  duplicate, rename, by rating, delete, and the Create chip of the new-playlist form) are built when the popover opens,
  which is the app's main playlist surface; nothing else gates them.
- The per-playlist settings chips (speed, volume, quality, group) are appended into each row's `.pl-more-menu`, and one
  such menu exists as soon as a playlist does (measured: `plMoreMenus: 1`).
- The move and remove buttons of the Videos box (31394, 31410) and its multi-select remove (56856) live in that box,
  which the row menu opens.
- "Save top rated as a playlist" hangs off `#rateBacklogCard`; measured `rateBacklogCard: visible` and
  `rbSavePlBtn: visible` at boot.

So: 31 of 31 reachable. None is a dead row and nothing here is w2's finding to route. The work is the three shape rounds
main ordered - create, mutate, settings - with each site named in its round's test.

## Round 10077 - create shape, site 1: Save top rated as a playlist

The Rate backlog card's "Save top rated as a playlist" reads savePlaylists()'s verdict before announcing the save, but
never took the new playlist back out. Measured with the device store full: the card's list showed "Top rated",
vp-playlists.v1 held nothing, and a reload lost it. Round 10075 fixed the Music save, the same shape one site along.

Now a refused write pops the row, repaints and names the refusal in the app's existing words. With room again the same
button says "Saved the playlist: Top rated" and the store holds it. The test carries the reload control: the card after
the refusal equals the card after a reload with the store still full.

Test: `tests/round10077-the-top-rated-save-leaves-no-row.browser.cjs`, red first on the card still showing "Top rated".
It seeds two rated videos, because the button refuses below two, and opens the card before clicking - a collapsed
details element swallows a click and the failure reads as a timeout, not as a refusal.

Create shape, sites and where they stand: Music (fixed, 10075), the .m3u and JSON imports (fixed, 10072), Top rated
(fixed here), and plRowCreate's two branches (4239 multi, 4244 single) still open. Those two are fixed next, with their
own assertions, and the driving is the work: plRowCreate needs plPopItem set, which means opening a playlist popover for
a loaded video or for a multi pick, so the test has to get there through the player chip or the Videos box rather than by
calling the function.

## Round 10078 - plRowCreate's two branches stay open, with the driver attempts written down

The two remaining create-shape sites are plRowCreate's branches (the "Create" chip inside the add-to-playlist popover,
multi and single). The fix is three lines each - pop the new playlist, repaint, name the refusal - and it is NOT landed,
because no test drives the site yet and a fix without one is a claim. Main's rule, and the right one.

Driver attempts, all measured, so the next lane does not repeat them:
- `.pl-add-chip` on a library row: no such element at boot.
- The row's 📁 chip (aria "Add to playlist: <id>", found in #histList): an `evaluate` click opens nothing, and a trusted
  Playwright click times out - the chip is not visible, and setting its card's `open` does not make it actionable.
- `#linkInput` + `#loadBtn` with a YouTube link: the player-side "Add to playlist" chip does not appear afterwards, so
  that path wants a playing video, not a loaded one.
- The Videos box: the row's "🎬 Videos (n)" button (aria "Show the videos in this playlist") is reachable, but it did not
  open a `.pl-box` container in the harness, and picking needs the "Pick many in a playlist" toggle turned on first
  (its own control exists: aria "Pick many: off - Pick many in a playlist: off"). That toggle plus the box's pick
  controls is the next thing to try, and it also reaches the multi branch.

Until then the two branches are a known gap: they read savePlaylists()'s verdict, announce only on success, and leave the
new playlist on the card when the store refuses it - the same defect rounds 10075 and 10077 fixed one site along.

## Round 10079 - the add-to-playlist popover is reachable, and plRowCreate stops leaving the row

Round 10078 left this open because the driver was not found. It is found: the "invisible" chip was `#miniPl477`, the mini
player's folder chip, and its container `#miniTools` is `display:none` until the player docks. So it was neither a dead
control nor a harness quirk - it is a session state a person reaches by watching something and scrolling. Load a video
(`#linkInput` + `#loadBtn`), scroll so the player docks (`#miniTools` becomes `flex`, `#playerDock` `fixed`), and the chip
is on screen. Click it and the popover appears with `.pl-pop-new input` and its Create chip.

Two ordering facts that cost attempts: fill the store AFTER opening the popover (filling first stops the chip from opening
it at all - a different defect than this round's and worth a look of its own), and open the popover with the chip's own
click rather than a Playwright pointer sequence, because the popover closes on an outside pointerdown and a synthetic
pointer pair reads as one.

Now plRowCreate's single-video branch takes the new playlist back out on a refused write, repaints and names the refusal;
with room again the same chip creates "Fresh" and the store holds it. The multi branch carries the same three lines and is
NOT driven yet: its item comes from a multi pick (the Videos box or the queue's picked rows), and reaching that popover is
the next driver to solve.

Test: `tests/round10079-the-new-playlist-from-the-mini-player-leaves-no-row.browser.cjs`, red first on the card showing
"Fresh", with the reload control; the mutation that drops the take-back goes red on the same assertion.

## Round 10083 - the add-to-playlist chip opens with the store full (measured; the claim did not reproduce)

Round 10079 reported that filling the store before clicking the chip stopped the popover opening, and main took that as
the more serious defect: a tap that does nothing, with no word. Measured properly, it does not reproduce. With the store
filled down through every chunk size (43 keys, full), a docked mini player and a click on `#miniPl477`, the popover opens
with its create form and a create from it names the refusal and leaves no row.

What actually happened in 10079: the test clicked about 700 ms after scrolling the player into its dock, and the chip was
not ready yet. The wait is 900 ms now. So the "chip does not open when storage is full" is a test-timing artefact, not a
defect - written down here so no lane chases it again.

The test still earns its place: it pins that the chip opens with the store full, and the mutation that makes the open
depend on a writable store (a `localStorage.setItem` in a try/catch that returns on failure, which is the shape the
claimed defect would have) turns it red with `pop: 0`.

Test: `tests/round10083-the-add-to-playlist-chip-opens-when-the-store-is-full.browser.cjs`.

## Round numbers are not unique handles - and the mutate shape, inventoried

Two lanes landed a round numbered 10083 within the hour: w17's punctuation-edge measurement (merge 27933f26) and this
lane's add-to-playlist open check (merge 551d2005). Nothing broke, but the number no longer identifies a round, so grep
the merge side as well as `docs/lane-notes` and `tests/` before taking one - a note-only grep misses another lane's
in-flight round entirely.

Mutate shape, inventoried before touching it. The rule main set: the restore must be exact, because a row that comes back
with the right name and the wrong order is still a lie. That splits the sites by whether they already hold a snapshot of
the row before changing it:

- Hold a snapshot, so a refused write can put the row back exactly: pin (17278), lock (17290), sort by most played
  (17413), note (17534), add queue (17558), merge into (17623), by length (17685), duplicate (17724), rename (17753).
- No snapshot before the change, so an exact restore needs one added first: by rating (17812), delete (17906), add
  current (19602), move row (31394), remove row (31410), remove picked (56873).

Each site gets its own small commit and its own assertion inside the shape's round, and the six without a snapshot are
code changes (capture the row before mutating), not just a take-back on refusal.

## Round 10085 - mutate shape, sites 1 and 2: pin and lock

Both chips flip the playlist's own flag, call savePlaylists() and only speak when the write lands. Measured with the
device store full: the chip read "📌 Pinned: Seed" (and the lock the same) while vp-playlists.v1 held neither flag, and a
reload put it back. The restore is exact here because the flag is one value - the old value goes back before the repaint -
so this is one of the nine snapshot-group sites, not one of the six that need a snapshot added.

Now a refused write puts the old flag back, repaints and names the refusal; with room again the same chip pins and the
store holds `pinned: true`, and the lock does the same. The happy path is asserted for both, as main asked for the six:
a snapshot that quietly changes a successful write would be worse than the defect.

Test: `tests/round10085-a-refused-pin-leaves-the-row-as-it-was.browser.cjs`, red first on the chip claiming "Pinned", a
block per site (pin, then lock) so a fix covering one and not the other fails under its own name, the reload control
between them, and the mutation that drops the lock's take-back going red on the lock's own assertion.

## Round 10086 - mutate shape, site 3: By length (and a fact about refusing a sort at all)

The By length chip rewrites pl.items from `snap`, calls savePlaylists() and only speaks when the write lands. On a refusal
the new order stayed in memory: the card's cover mosaic - the first four videos, in order - showed an order the store did
not hold, and a reload put the old one back. Measured red exactly that way, with the cover's image ids as the witness.

Now a refused write puts `snap` back, restores the direction the chip would sort next time (`window.__plLenDir`), repaints
and names the refusal. With room again the same chip sorts shortest first and the store holds it.

A fact worth having before anyone writes another test like this: **a sort cannot be refused by filling the device.** The
sorted store is the same number of bytes as the old one, and the browser only refuses a write that needs new room - a
fill down to a one-byte probe that throws still lets the sort through. So the test injects the refusal on the playlists
key itself (a `Storage.prototype.setItem` that throws for `vp-playlists.v1`, the same exception savePlaylists() catches)
and proves the take-back from there, restoring the real setItem for the happy path. Fill-to-full works for writes that
grow (rounds 10072, 10075, 10077, 10085); it does not work for rewrites of the same size.

Not done: Sort by most played (the chip beside it) has the same shape and is NOT fixed yet - I wrote the take-back, could
not get the test's play-count seed read by the app (the chip answered "Play some videos in this playlist first"), and
reverted the fix rather than land it unproven. Seeding `vp-stats.v1` so `stats.videos[id].plays` is non-zero at boot is
the next thing to solve.

Test: `tests/round10086-a-refused-sort-leaves-the-order-as-it-was.browser.cjs`, red first on the cover mosaic, the reload
control, and the mutation that drops the take-back going red on the same assertion.

## Round 10088 - mutate shape, site 4: Sort by most played, and the stats seed

The chip beside By length, same shape: it rewrites pl.items from `snapPS`, saves, and only speaks when the write lands, so a
refusal left the card's cover mosaic showing an order the store did not hold. Now the snapshot goes back, the card repaints
and the refusal is named; with room again the most played video comes first and the store holds it.

The seed was the work round 10086 could not finish. The app ignores a `vp-stats.v1` whose `total` is not a number - the
reader is `sIn && typeof sIn.total === "number" && sIn.videos` - so a store holding only `videos` reads as no stats at all
and the chip answers "Play some videos in this playlist first". Seeding `{ total, plays, videos: { id: { plays } } }` is
what makes it work; that is the app's own shape, not a hand-built one.

Test: `tests/round10088-a-refused-play-count-sort-leaves-the-order.browser.cjs`, refusal injected on the playlists key
(round 10087's rule: a sort needs no new room), red first on the cover mosaic, the reload control, and the mutation that
drops the take-back going red on the same assertion.

## Round 10090 - mutate shape, site 5: Rename

The Rename chip sets pl.name, calls savePlaylists() and only speaks when the write lands, so a refused write left the card
showing a name the store did not hold and a reload put the old one back. The restore is exact because the old name is one
value: it goes back, and the plan rename that followed it (`window.__vpPlanRename(nv, oldNm247)`) goes back with it, then
the card repaints and the refusal is named.

Test: `tests/round10090-a-refused-rename-leaves-the-name.browser.cjs`. The refusal is injected on the playlists key (a
rename of the same length needs no new room, so filling cannot refuse it - round 10087's rule); red first on the card
showing "Fresh name", the reload control, and the mutation that drops the take-back going red on the same assertion. The
question is driven through `#vpAskBg input` and its own ok button, the same way round 349 drives the collection rename.

## Round 10091 - mutate shape, sites 6 and 7: Duplicate and Make a copy

Two chips that make a copy of a playlist. Duplicate never read the verdict at all; Make a copy read it and only returned.
Either way a refused write left the copy on the card, so the card showed a playlist the store did not hold and a reload
lost it. Taking the copy back out is exact: it is one object, and the code already holds the reference it inserted.

Now both remove their copy, repaint and name the refusal; with room again Duplicate writes "Seed copy" and Make a copy
writes "Seed (2)", and the store holds both.

Test: `tests/round10091-a-refused-copy-leaves-no-row.browser.cjs`, a block per site, refusal injected on the playlists key
(round 10087's rule), the reload control between the refusals and the happy paths, and the mutation that drops Duplicate's
take-back going red on Duplicate's own assertion. The card reader is anchored (`^Seed copy`, `^Seed (2)`) because the
chip labels themselves contain "copy" and a loose regex reads them as rows.

## Round 10092 - mutate shape, site 8: Add queue (a real fill refuses this one)

The Add queue chip pushes the queue's videos into the playlist and only speaks when the write lands. It kept no snapshot,
so a refused write left the rows on the card - the cover mosaic read three videos for a playlist the store still held one
of. Now the list as it was is captured before the push, put back on a refusal, and the refusal is named; with room again
the queue joins the playlist and the store holds all three.

This is the first site in the shape whose refusal a real fill can provoke, because the write grows the store: the fill
goes down through every chunk size and a one-byte probe that throws, and the add is refused. No injection needed, unlike
the sorts (round 10087's rule).

Test: `tests/round10092-a-refused-add-queue-leaves-the-playlist.browser.cjs`, red first on the cover mosaic, the reload
control, the mutation that drops the take-back going red on the same assertion, and the happy path asserted too - the
rows are only appended, so the snapshot cannot change what a successful add writes.

## Round 10093 - a renamed video is announced by the name the person gave it (w11's finding, swept)

w11 found it and left it: in a playlist's Videos box the row printed the person's own name for a video while the open
button, the two move arrows and the remove button all announced `x.title || x.id` - a name they never gave it. Measured
before: the row read "My own name" and its four labels read "Old title".

The repair is the shape w11 used in 10099/10120: the name is worked out once in the row (`customName480(x.id) || x.title ||
T("Video ") + x.id`) and every label uses that one value, so the row and its labels cannot drift apart again.

The sweep, so the class is a number: within the playlist surface, a label built from `.title || <x>.id` occurs exactly four
times. Three were the row's labels (fixed here); the fourth was the playlist's own text export, which wrote the stored
title into the file while the card showed the custom name - fixed here too, and asserted on the file's text. After this
round the count in that surface is zero.

Test: `tests/round10093-a-renamed-video-is-announced-by-its-own-name.browser.cjs`. It opens the Videos box through the
row's own "Show the videos in this playlist" button (a 900 ms wait: at 500 ms the box is not built yet, which is what made
an earlier attempt look like an unreachable control), asserts the row text and all four labels, then captures the text
export's blob and asserts the file too. The mutation that puts the export back to the stored title goes red on the file
assertion.

## Round 10095 - mutate shape, site 9: Merge into (the snapshot group closes)

The last of the nine sites that already held a snapshot. Merge into pushes one playlist's videos into another and, on a
refused write, only returned - so the target kept the merged rows on the card while the store still held the old list. The
snapshot the Undo uses puts them back exactly, and the refusal is named. This write grows the store, so a real fill refuses
it, like Add queue.

Test: `tests/round10095-a-refused-merge-leaves-the-target.browser.cjs`. Two playlists seeded, the target's cover mosaic is
the surface (it read two rows for a store holding one), the merge question driven through `#vpAskBg`, the reload control,
the happy path, and the mutation that drops the take-back going red on the same assertion.

The snapshot group is closed: pin, lock, by length, sort by most played, rename, duplicate, make a copy, add queue, merge
into - nine sites, each with its own assertion and the reload control. What is left in the mutate shape is the six that
need a snapshot added: by rating, delete, add current, move row, remove row, remove picked.

## Round 10096 - mutate shape, site 10: By rating (a snapshot site the inventory had miscounted)

By rating sorts the playlist from `snap254` and, on a refused write, only returned - so the card's cover mosaic showed an
order the store did not hold. Now the snapshot goes back, the card repaints and the refusal is named; with room again the
best rated video comes first and the store holds it.

Correction to round 10084's inventory: By rating DOES hold a snapshot (`snap254`), so it belongs to the nine, not to the
six that need one added. The count that missed it came from a fixed 40-line window; the right question is whether the
handler reads a snapshot anywhere before it mutates, not whether one appears just above the save. The six that really have
no snapshot are delete, add current, move row, remove row and remove picked - five, not six.

Test: `tests/round10096-a-refused-rating-sort-leaves-the-order.browser.cjs`, refusal injected on the playlists key (a sort
needs no new room), red first on the cover mosaic, the reload control, the mutation that drops the take-back going red on
the same assertion.

## Round 10106 - mutate shape, site 11: Delete (the playlist goes back at its index, and the resume marker with it)

The playlist's Delete chip took the playlist out of `playlists`, saved, repainted, and on a refused write only returned.
So a device that refused the write showed one fewer playlist until the next reload, while the store still held it - the
same lie round 10002 fixed for a row inside the box, one level up.

Two things were lost on that path, not one. The resume marker the delete takes away (`__vpPlResumeForget9450`) was not
put back, so even a reader who noticed the playlist was still there had lost the place they were at in it.

Now: on `savePlaylists() === false` the playlist goes back with `splice(Math.min(idx, playlists.length), 0, gone)` - the
same index it came from, clamped, because the undo path above already clamps for the same reason - the resume marker
goes back through `__vpPlResumeKeep9450`, the card repaints, and `plSay` names the refusal in the app's existing words
("Could not save. Device storage may be full."). The happy path is asserted in the same test: with writes allowed the
delete lands, the store holds one playlist and the card shows one.

A delete shrinks the store, so a real fill cannot refuse it; the refusal is injected on `Storage.prototype.setItem` for
`vp-playlists.v1` and the real `setItem` is restored for the happy path. The card is read from each row's own Delete
button label (`Delete: <name>`) in page order, so "back at its own index" is what the assertion measures, not "a row
came back".

Red first: on main's code the store still read `["Keep","Doomed"]` while the card read `["Doomed"]`.
Mutation proof: with the take-back removed and nothing else changed, the same assertion fails the same way.

This closes site 11 of the mutate inventory. Four sites remain, all snapshot sites: add current, remove picked, and the
two branches of `plRowCreate` (single and multi).

## Round 10107 - mutate shape, site 12: Remove picked (the rows go back, and the picks with them)

The playlist bar's Remove took the picked rows out of every playlist they were picked in, saved, repainted, and on a
refused write only returned. The snapshots it takes for the Undo were already there (`g.snap`, one per playlist); the
refusal path just never used them, so the Videos boxes showed the rows gone while the store still held them.

It also cleared `plPicked333` before the save, so a person whose write was refused lost the picks as well as the
evidence - the retry was a re-pick of every row, not a second press.

Now: on `savePlaylists() === false` each playlist gets its own snapshot back, `plPicked333` gets the picks back from
`pickedBefore10107`, the card repaints, and the refusal is the one `savePlaylists` already names (it writes plMsg on its
own catch - no second sentence was added). The happy path is asserted in the same test: with writes allowed the remove
lands, one item in the store and one row in the box.

A removal shrinks the store, so a real fill cannot refuse it; the refusal is injected on `Storage.prototype.setItem` for
`vp-playlists.v1` and the real `setItem` restored for the happy path. The test drives the site through its own entry
point: the playlist's "Show the videos in this playlist" button, the box's own pick boxes, and the bar's own Remove.

Red first: on main's code the store read both ids while the box read one row. Mutation proof: with the take-back removed
and nothing else changed, the same assertion fails the same way.

This closes site 12 of the mutate inventory. Three remain, all snapshot sites: add current, and plRowCreate's two
branches (single and multi).

## Round 10117 - mutate shape, site 13: Add current video (the card's own count is the surface)

"Add current video" pushed the video onto the chosen playlist, saved, repainted, and on a refused write only skipped its
two sentences. So the card drew one more video than the store held: the playlist's own Videos opener read "Videos (2"
over a playlist holding one, and the second video was gone at the next open. This is the first site in the group whose
lie is visible in a count rather than in a row, which is why the test reads both.

Now: on `savePlaylists() === false` the list goes back to the copy taken before the push, the card repaints, and the
refusal is the one `savePlaylists` already names. The two sentences ("Added to ...") now sit behind a single early
return, so neither can be reached on a refused write. The happy path is asserted in the same test: with writes allowed
the add lands, two ids in the store, two videos in the box and "Videos (2" on the opener.

An add grows the store, so a fill could refuse it, but the refusal is injected on the key anyway so the test does not
depend on how full the device is. Read surfaces: the Videos opener's own label (the card's count) and the box's own rows.

Red first: on main's code the store read one id while the card counted two. Mutation proof: with the take-back removed
and nothing else changed, the same assertion fails the same way.

This closes site 13 of the mutate inventory. Two remain, both plRowCreate branches: single and multi.

## Round 10129 - the multi branch of plRowCreate gets its driving test (test only, no product change)

Round 10078 gave `plRowCreate`'s multi branch the same take-back its single branch got in 10077, and nothing drove it. The
single-branch test reaches `plRowCreate` through a loaded video, and the multi branch's item comes from somewhere else -
a multi pick (a playlist's Videos box, or the queue's picked rows) - so a fix that covered one and not the other would
have passed every test on main. That is the gap this round closes.

The test drives the real entry point: a playlist's Videos box is opened, every row picked with the bar's own All, the
bar's Add to playlist opens the popover, and the popover's own create form is used. With the playlists key refusing, no
playlist row is left behind, the store is unchanged, the refusal is named, and the popover closes rather than leaving a
dead form; after a reload the card agrees with the store. With writes allowed the same steps create the playlist and it
holds both picked videos.

There is no fix in this round, so there is no red-first: the proof is the mutation. Remove the multi branch's take-back
and the test fails on the row it leaves behind (`["Mix","Batch"]` over a store holding `["Mix"]`). Put it back and it
passes. Both runs are in the round's report.

This closes the last open item of the mutate inventory: the ten snapshot sites fixed in rounds 10085-10117, the two
branches of `plRowCreate`, and this driving test.

## Round 10142 - surface sweep: the queue's Save claimed a save its neighbour never would

The instrument this round was the surface, not the census: walk the create path as a person does and compare it with the
path beside it. "Save queue as playlist" (type a name under the playlist card, tap Save) and the add-to-playlist
popover's own create both make a playlist out of a batch. The popover's create was repaired - it takes its row back and
names the refusal. The queue's Save only gated its toast: the sentence under the form was written whether or not the
device took the write, and a new playlist stayed on the card.

So a full device was told `Saved "Q" with 1 video.` over a store holding nothing, and the card carried a playlist that
was gone at the next reload. That is the claim-false-on-one-path shape: same action, same promise, two different answers
depending on which door you came in.

Now: the list is put back as it was (a new playlist is popped, a replaced one gets its own items back), the card
repaints, and the refusal is the one `savePlaylists` already names in plMsg. The success sentence and the toast both sit
behind the same early return, so neither can be reached on a refused write. The happy path is asserted in the same test:
with room the save lands, the store holds the queue and the form says `Saved "Q" with 1 video.`

Red first: on main's code the card held `["Q"]` and the store held nothing. Mutation proof: with the take-back removed,
the same assertion fails the same way.

## Round 10143 - measured, nothing changed: a refused play-from-a-row does not leave the queue lying

Two things recorded here, neither a product change.

First, the promise from the last round: the pull request for round 10142 was created by hand. land.py wrote the commit
and pushed branch w9-round10142, then its own pull-request call failed with http 422 "missing_field title" because the
title file was empty - a sed in my shell read and wrote the same file. PR #4070 was created by hand for that branch and
then closed by --resume because the branch had gone stale, and the round was re-landed properly on branch
w9-round10142b, which is the merge that stands. So 10142 is a normal landing; only its first attempt needed a hand-made
PR, and that PR never merged.

Second, the sweep's next candidate and its measurement. A playlist row's own open button loads the whole playlist into
the queue and plays from that row, and the two sentences it says are gated on the library write - so the suspect was that
a refused write leaves the queue card showing the playlist while the device still holds the old queue. It does not.
Measured with the library key refusing: the stored queue still reads the one video it held, and the queue card still
draws that same video ("Kept"), not the playlist's first row. The reason is in saveLib's own merge: it merges the stored
queue with this tab's, and on a failed write the merged list is what the card draws, so the playlist's substitution never
reaches the page. No take-back was needed and none was added.

The test written for it is kept out of the tree rather than landed, because a test that passes on unmodified main proves
nothing; the measurement above is the result. Anyone reopening this site should start from saveLib's merge, not from the
handler.
## Round 10145 - the row's Undo promised "Back in the playlist." and never read the write

The Videos box's row remove was repaired in round 10002: a refused write puts the row back and the removal is not
claimed. One press later the same lie was still there. The Undo button's callback put the row back into `pl.items`,
saved, and never read the result - so on a device that refused the write the row was on the page and not in the store,
and the next open showed it gone again.

The delete chip's own Undo already names a restore it could not make ("Could not restore it: ..."). This is its
neighbour, so it gets the same treatment: the write is read, a refused one takes the row back out, the box repaints, and
the refusal is named in the app's existing words. The happy path is asserted in the same test - with room, remove then
Undo puts the store back exactly where it was and the box shows the rows it had.

Red first: on main's code the box read two rows over a store holding one. Mutation proof: with the take-back removed, the
same assertion fails the same way.

## Round 10147 - the picked Remove's Undo promised "Playlists restored." and never read the write

Round 10107 repaired the bar's Remove over picked rows: a refused write puts the rows back where the store has them and
the refusal is named. One press later the same lie was still there, and it is the neighbour of the row Undo repaired in
round 10145. The Undo callback put every playlist's snapshot back, saved, and never read the result, so a device that
refused the write showed the picked rows back on the page while the store still held them removed - and the next open
showed them gone again.

Now the restore reads its write. A refused one puts the removal back where it was (`g.snap` minus `g.ids`, the same two
fields the removal itself uses), repaints, and names the refusal in the app's existing words. The happy path is asserted
in the same test: with room, pick and Remove, then Undo restores exactly what the store held and the box shows the rows
it had.

Red first: on main's code the box read two rows over a store holding one. Mutation proof: with the take-back removed, the
same assertion fails the same way.

## Round 10148 - five playlist Undos read their write (a group, each site under its own name)

The two Undos repaired in rounds 10145 and 10147 were not the exception. Five more on the playlist card's More menu put
the list back, saved, and never read the write: Remove watched, Remove duplicates, Reverse order, Shuffle order and Sort
A-Z. All five wrote the identical callback - `pl.items = snap; savePlaylists(); renderPlaylists();` - so a device that
refused the save showed the restored list on the page while the store kept the operation, and the toast had already
promised "Playlist restored".

They now go through one repair, `plUndoItems10148(pl, snap)`: the write is read, a refused one puts the operation back,
the card repaints, and the refusal is named in the app's existing words. Five call sites, one function, so the next
person to add an Undo to this menu has one place to look.

The test drives each site through its own menu item and asserts each under its own name: with room, the action changes
the store and its Undo puts the store back exactly; with the store refusing, the action still lands, the Undo leaves the
store where the action left it, the refusal is named, and the box shows the rows, in the order, the store holds. That
last check compares the sequence, not the count - the first version compared counts and would have passed for the three
sites whose lie is only in the order.

Red first: on main's code the box read the original order over a store holding the reversed one. Mutation proof: with
the take-back removed from the helper, the same assertion fails the same way.

Two sites in this menu still hold the same shape and are not in this round: Keep first and By length, whose Undos use the
same callback but whose entry points need their own drivers (a count and a length choice). They are the next round.
## Round 10150 - Keep first and By length: the last two Undos in the menu, and the menu closes

Round 10148 gave five Undos on this menu the repair and left two, because their entry points needed their own drivers:
Keep first asks for a count in the app's own ask box, and By length sorts on lengths learned from what has played here.
Both wrote the same unread callback. Now both call `plUndoItems10148(pl, snap)` and there is no site left in this menu
that writes the list back without reading the write.

The test drives each through its own menu item and asserts each under its own name: with room the action changes the
store and its Undo puts it back exactly; with the store refusing, the action still lands, the Undo leaves the store where
the action left it, the refusal is named, and the box shows the rows in the order the store holds. Each site starts from
a fresh three-video playlist, because Keep first's refused phase leaves two rows and By length then has no order to
change - a carried-over state that made the second site look like it had not run.

Red first for Keep first: on main's code the box read three rows over a store holding two. By length's own red is its
mutation, run on its own: with the take-back removed from the helper, the box read the pre-sort order over the sorted
store. Both mutation runs are in the round's report.

With this the Undo sweep of the playlist card closes: two rounds (10145, 10147) on the two Removes, one group round
(10148) on five, and this one on the last two. Nine Undos, one shape, and one place to look for the next one.
## Round 10151 - Merge into and Split: the Undos that read the write and did nothing with it

The nine Undos before these never read the save at all. These two read it and only returned on a refusal, which looks
like the repair and is not: the card showed the merge undone (the target back to its own rows) or the split undone (one
playlist where the store held two), while the store kept the operation, and nothing was said. The action's own refusal
path was already right in both - round 10095 did the merge, and the split got the same treatment.

Now a refused restore puts the operation back exactly and names the refusal in the app's existing words. For the merge
that is the target's rows as the merge left them; for the split it is the first part's rows plus the new playlist back at
the index it was taken from, which is the part a snapshot alone would have missed.

The test drives each through its own menu item (the app's own ask box for the target name and for the split count) and
asserts each under its own name: with room the action lands and its Undo puts the store back; with the store refusing,
the action lands, the Undo leaves the store where the action left it, the refusal is named, and the surface the action
changed shows what the store holds - the target playlist's own Videos box for the merge, the card's playlist list for the
split. The card check is what makes the merge site red on main; its store check passes there, because a refused write
leaves the store alone either way.

Red first: on main the merge's target box showed one row over a store holding four, and the split's card listed two
playlists over a store holding three. Mutation proof: each take-back removed on its own, each site fails the same way.

Two sites in this menu still hold the same read-and-return shape and are not in this round: To top and By rating. They are
the next round.
## Round 10154 - To top and By rating: the last two read-and-return Undos, and both orders on this card

These were the last two Undos on the playlist card's More menu that read the write and only returned on a refusal. To top
restores the playlist order, By rating the item order; both showed the old order on the card while the store kept the new
one, and neither said anything.

Now a refused restore puts the order back as the operation left it and names the refusal. For To top the whole list is
taken before the move and put back by refilling the same array in place, so every object a handler holds stays the one the
card reads; for By rating it is the sorted items.

Two measurement notes for the next person. The card's own order is the surface for To top only when the card is not
sorting A-Z - in A-Z the display order is by name and a storage-order lie is invisible there, which is why the test runs
in the card's default order and compares the card with what the move left rather than with the store's array. And the
card keeps the menus it has built, so a menu item has to be clicked inside the row whose Delete label names that
playlist; clicking the first "To top" in the document hits another playlist's menu and reads "This playlist is already
first."

Red first: By rating's box showed the original order over a store holding the sorted one. To top's red is its mutation,
run on its own: with the take-back removed the card listed the pre-move order over the moved store.

With this the Undo sweep of the playlist card closes for good: nine on the items, two on the operations that read and
returned, and these two on the two orders. Thirteen sites, three shapes, one question asked of each.
## Round 10156 - the popover's row: adding to a playlist that already exists

The add-to-playlist popover has three ways out and two of them were repaired: its create form (round 10079) and the
row's own remove (round 10002). The path between them - tapping a playlist row to file the playing video into a playlist
that already exists - only gated its toast. A refused write left the video in the playlist the card draws while the store
kept it out, and the row's own "n/50" count went up over a store that had not moved. Nothing was said either way.

Now the item comes back out on a refusal, the card repaints, the row's count is repainted with it, and the refusal is named
in the app's existing words. The popover closes as it does on a successful add, so the surface is the same shape either way
- what changes is that it is true.

The test drives the real entry point: a video loaded through the app's own link box, the player docked, the add-to-playlist
chip, and the popover's own row. Refused: the store, the box and the row's count all still read one. With room: the store
and the box read two.

Red first: on main the box read two rows over a store holding one. Mutation proof: take-back removed, the same assertion
fails the same way.

The multi branch of the same function (`item.multi`, the picked rows) still has the shape: it pushes what fits, saves, and
gates only its toast, so a refused write leaves the picked rows in the playlist. It is the next round.
## Round 10157 - the picked batch into an existing playlist: the branch beside last round's

The popover's row has two branches. The single one was repaired in round 10156; the picked batch beside it pushed what
fitted, saved, and gated only its toast, so a refused write left the pushed rows in the playlist the card draws while
the store kept them out - and, worse, the next attempt then saw them as already there and added nothing at all. A failed
save poisoned the retry, which is the part a person would feel as "it worked the second time and then it did not".

Now a refused write puts the list back to the copy taken before the first push and names the refusal in the app's existing
words. The single branch's repair from last round is untouched.

The test picks two videos in one playlist's Videos box and adds them to a different playlist through the bar's Add to
playlist and the popover's own row - the first version of it picked rows from the target playlist itself, so every row was
already there, `okN` was 0 and no write was attempted; the round looked green because nothing ran. The seed now has a
Source and a Mix, and the assertions read the target's own box.

Red first: with the take-back removed, the target box read three rows over a store holding one, and the "with room"
attempt added nothing because the refused rows were still in memory. Both runs are in the round's report.

This closes the popover: create, single add, picked add, and the row's own remove all read their write now.
## Round 10159 - measured, nothing changed: a queue-writing chip is already honest, and why

The next candidate after the popover was the playlist card's "Queue playlist unwatched" chip. Its shape looked the same:
it appends the unwatched videos to the queue, saves, and gates only its toast - so the suspect was that a refused write
leaves the queue card showing a batch the device never took.

Measured, it does not. With the library key refusing, the stored queue still reads the one video it held, the queue card
still draws that same video, and the refusal is on the page. Two things do that work and neither is in the handler:
saveLib merges the stored list with this tab's and the merged list is what the card draws, so the pushed rows never reach
the page; and saveLib's own catch raises the storage warning, so the sentence is there without the chip saying it.

That is the same finding as round 10143 on the play-from-a-row path, and it is worth stating once as a rule for this
surface: a chip that writes the library is already protected by saveLib's merge and its warning, and a take-back added on
top of it is a second restore of a list that was never wrong - and, in this chip's case, a second sentence over the one
saveLib already raised. The playlists store has no such merge on the failure path, which is why every round in this lane
that touched savePlaylists did need one.

No test is landed with this round: the test written for it passes on unmodified main, which proves nothing about main. The
measurement above is the result.
## Round 10164 - the import's name collision against a name the person set: measured, and it files into the right place

The question was asked as identity, not text: two playlists, one renamed by hand, and an import carrying the name it used
to have, the name it has now, and a name nobody has. What the person ends up with in each case:

- the old name ("Mix") - nobody holds it after the rename, so the import makes a new playlist and the renamed one keeps
  its one video;
- the new name ("Renamed") - it becomes "Renamed (2)", a second playlist, and the renamed one still keeps its videos;
- a name nobody has ("Third") - a new playlist, and nothing else moves;
- a name differing only in case ("renamed") - still a collision, because the match lowercases both sides, so the file
  becomes "renamed (3)": (2) is taken by the earlier import, case-insensitively.

So the import never files into an existing playlist and never replaces one; a rename frees the old name and holds the new
one. That is the answer, and the sentence is the last part of it: each import names the playlist it made, including the
suffixed one.

Nothing was changed this round. The test that carries the measurement is landed anyway, because it has teeth: with the
name match made case-sensitive (a one-line mutation on plFind) the case-only file becomes a separate playlist and the
last block fails. A pinning test that can be made to fail is worth having where a measurement is worth having.

## Round 10174 - the save-toast guard rewritten: the sentence is the identity, the wrapper is free

Round 10172 taught the guard a second shape and said plainly that a list of shapes is the wrong instrument. This is the
rewrite that note described.

What it does now, over every savePlaylists() call site in the page source:

- the sentence is the identity, not the wrapper: any of the app's note functions counts (toast, toastUndo, toastFail9064);
- a write inside an undo callback is not a site: it is a restore, and the toast that owns it is checked at its own site
  (16 of the 78 lines are that shape and are skipped by name in the rule);
- the refusal branch may speak too - it is announcing the failure - so it is taken out before counting, and whether it
  returns is read from the branch that was removed;
- the refusal may be a block or a bare statement ("if (X === false) return;"), which two sites on this card use;
- one site is named as an exception with its reason: the speed chip writes pl.lastPlay and speaks about the speed, gated
  by its own savePrefs. Named rather than pattern-matched, so a new site cannot hide behind it.

62 sites and 38 sentences behind them, all guarded.

The two proofs, run: remove the refusal branch at one site and it goes red with that line; change that same site's
success sentence from toast( to window.toastFail9064( and it stays green - the claim is the sentence, and the wrapper is
free, which is the whole point of the rewrite.

## Round 10176 - one press, one answer: measured across the card, and the split between the two channels

The instrument: press a control once, count the announcements, and check the answer names what changed. Measured on the
playlist card with a three-video playlist, a loaded video and an empty queue, reading both channels the app speaks on -
the card's own line (plMsg) and the toast.

Result: nothing is silent and nothing is said twice in the same words. But the channel a press answers on is not
consistent between neighbours:

- card line only: Pin, Lock, Add to queue, Add current video's failure lines, Export, Update, Remove duplicates, the
  "already in the queue" answer;
- toast only: Queue playlist unwatched ("Added 3 videos to the queue."), Copy list ("Playlist list copied"), Make a copy
  ("Copy made: "Mix (2)""), All watched ("Marked as watched: 2 videos");
- both, in different words: Reverse order, Sort A-Z, To Watch later ("Parked in Watch later: 3 (Mix)." against "Parked in
  Watch later: 3"), Play ("Playing "Mix". The queue now holds its 2 videos." against "Playing the playlist: Mix").

So the promise "one press, one answer" holds on this surface, and the answer always names what changed. What does not hold
is that a person can learn where to look: a reader who watches the card line gets nothing from Copy list or Make a copy,
and a reader who listens for the toast misses Pin and Lock entirely. Both channels are live regions, so a screen reader
hears every answer once - the split is a reading habit problem, not an accessibility one.

Nothing was changed: which channel a press should answer on is a product decision for this card, not a defect to fix at
the end of a shift. The measurement is the round, and the shape it names - card line for the playlist's own state, toast
for anything with an Undo, and never both for one press - is the smallest rule that would make the card predictable. It is
written here so the next person can decide it once, in daylight, with the list in hand.

## Round 10177 - four controls that answered one press twice, and the card's rule written down

Last round measured where each press answers and found four that answer on both channels, in different words: Reverse
order, Sort A-Z, To Watch later and Play. A reader hears both, so one press says two things - the same defect as a doubled
note, in a different coat.

They are one answer each now, on the channel that carries their Undo, which is the rule this card follows from here:

- the card's own line (plMsg) is for the playlist's own state, when the press has no Undo to offer;
- the toast is the answer for anything that carries an Undo;
- never both for one press.

The other six controls measured last round are left alone: which single channel an answer uses is a preference, and
churning six controls to make them uniform buys nothing a person can feel.

One answer had to grow to stay complete: "Parked in Watch later" on the card used to add the playlist's name and the rows
the 50-cap left out, and the toast now carries both, so the single answer lost nothing when the second one went.

The test drives each of the four through its own control and asserts each under its own name: the answer is on the toast
and names what changed, and the card line did not answer a second time. Red first: on main all four failed on the card
line, each with the sentence it used to say. The card's guards that depend on these paths still pass after the change -
the static save-toast guard over 62 sites, the refusal guards for sort, rating sort and the five Undos, and the two
stale-guard repairs from earlier tonight.

## Round 11348 - the playlist import's guard could not load, so it guarded nothing

**What was false.** `tests/round7425-playlist-import-saved-toast.browser.cjs` says in its own header that it guards "both
import readers (JSON and .m3u) and Save queue as playlist" against a refused write that used to toast "Playlist saved"
anyway. It could not run: line 7 required the harness as `/downloads/vp/tests/round538-harness.cjs`, an absolute path
from the machine it was written on, so the file died at `require()` with `MODULE_NOT_FOUND` before a single assertion. A
runner that treats a load failure as red saw a red it could not read; a runner that tolerates it saw nothing at all. Made
loadable, it then failed on its second assertion: the import half pinned `/storage is full or blocked/`, which is the
SAVE half's sentence (`Could not save: browser storage is full or blocked. Your latest changes may be lost - export a
backup.`), while the import half prints `Could not save. Device storage may be full.` Two halves, two sentences, one pin
copied across.

**What is true now.** The harness is required the way every sibling requires it, `./round538-harness.cjs`. The import
half pins the sentence the import path actually prints, and the comment says why the two halves differ. The file runs and
passes: with the device refusing `vp-playlists.v1`, Save queue as playlist keeps the long storage sentence and toasts no
success, and the JSON import keeps the short one and toasts no success.

**The lesson, and why it is a round rather than a line in this note.** A guard that cannot load is not a guard, and the
only way to know is to run it once. This one had been dead long enough for its pin to drift, and it is the guard for the
exact shape - a refused write that still claims success - this lane has fixed five times. Round 11348 carries a static
test that refuses an absolute require in that file and refuses a pin the app cannot print, so it cannot go quiet the same
way again.

Test: `tests/round11348-a-playlist-import-guard-that-cannot-load-guards-nothing.test.cjs` - red on the base at the first
require it resolves (the absolute path), green after the two edits. The revived guard itself, run on the patched tree:
`PASS a refused playlist save never toasts Playlist saved`.

## Round 11371 - three of this lane's guards could not load, so they guarded nothing

**What was false.** Three guards for this lane's own surfaces named the machine they were written on:

- `round7422-locked-backup-iter-cap` required the harness as `/downloads/vp/tests/round538-harness.cjs`
- `round7424-import-lists-write-failure` required the harness the same way
- `round7473-cross-tab-playlists` required playwright as `/downloads/node_modules/playwright`

Each died at `require()` with `Cannot find module` before a single assertion. So the locked-backup iteration cap, a
refused list write, and two tabs saving a playlist in the same instant were all unmeasured, and had been for as long as
the files have been in this tree. Round 11348 found the first of the family (round7425); this is the rest of this lane's.

**What is true now.** All three require what every sibling requires - `./round538-harness.cjs`, and `playwright` by name -
and all three pass on the tip:

- `PASS` (silent, exit 0) - `round7422-locked-backup-iter-cap`
- `PASS a refused list write is not reported as imported` - `round7424-import-lists-write-failure`
- `PASS two tabs saving a playlist in the same instant keep both and settle (writes A/B [2,2])` -
  `round7473-cross-tab-playlists`

**Left switched off, on purpose, and this is the important part.** `round7644-playlist-merge-cut-says-so` is the fourth
file with the same absolute playwright path. Made loadable it does not pass: it fails at `the tab whose playlist was cut
must say so; toasts were []`. Turning its require on before the behaviour is fixed would put a red on main, so the file
is left exactly as it is and named here as the next candidate in this family. Its subject - a merge that cuts a playlist
at the cap, and whether the tab that lost rows says so - is a bundle round.

Test: `tests/round11371-three-playlist-guards-that-could-not-load.test.cjs` - red on the base (the first guard names an
absolute path), green after the three one-line edits. It refuses an absolute require and refuses a relative require this
tree does not hold, so none of the three can go quiet the same way again.

**Also found, not this lane's:** `round6096-probe-missing`, `round7426-import-settings-refused-no-reload`,
`round7427-moment-save-refused-toast` and `round7472-cross-tab-same-instant` carry the same absolute harness path. Left
alone and reported rather than touched.

## Round 11505 - the merge-cut guard wiped the toasts it was measuring

**What was false.** `tests/round7644-playlist-merge-cut-says-so.browser.cjs` is the guard for a merge that cuts playlists
past the 30 this device keeps: "the tab whose playlist was cut must say so, and name the one it left out". It could not
run - playwright was required as `/downloads/node_modules/playwright`, a path from another machine - so it died at
`require()` before one assertion. Made loadable it failed, and the failure was the guard's own doing: after the two adds
it was measuring, it emptied `window.__toasts7644` and attached a second observer, then read the array. The toast the cut
raised had already been thrown away, so `toasts` was `[]` and the guard reported an app that had done what it promised.

**What is true now.** Playwright is required by name, and the guard reads what the observers installed before the adds
collected instead of resetting them. It passes: `PASS a merge that cuts a playlist past the 30 cap names the one it left
out`. The app's line is `The playlist list keeps 30 at most - {name} was left out of this save.`, raised from
`savePlaylistsInner` when the two-tab merge comes back longer than 30, and it names the playlist it cut.

**Why this one mattered.** Round 11371 revived three other guards in this family and left this file switched off, because
made loadable it failed. That was the right call then and the wrong conclusion: the failure was the instrument, not the
surface. A guard that collects evidence and then clears the collection is the same class of fault as one that cannot
load - it reports on a measurement it did not take.

Test: the file itself, `tests/round7644-playlist-merge-cut-says-so.browser.cjs`. Red on the base (it cannot load), red
again after the require alone (the toast assertion), green after both edits.

## Round 11341 - a backup of rows this app cannot use names that reason, not a file that had no playlist

**What was false.** Import playlist reads two shapes, and the two halves answered the same file differently. An `.m3u`
whose rows were all unusable said `That file had no YouTube links.` The JSON half, given a backup holding a named
playlist whose rows were all unusable, said `That file did not have a playlist.` - and the file did have a playlist. It
had no rows this app can use. Measured by driving `#plImportFile` with `{"name":"Trip","items":[{"id":"nope"},{"title":"no
id at all"}]}`: the card read `That file did not have a playlist.` and nothing was added to the store. The skip count the
reader had already worked out (`skip489`) was thrown away by that same early return, so the person was told nothing about
the two rows it had dropped either.

**What is true now.** The two reasons are told apart, and the second one uses the sentence the other half of the same chip
already says. The shape is still the shape - no name, or no `items` array, still reads `That file did not have a
playlist.` - and a named playlist with nothing usable reads `That file had no YouTube links.` Both halves of one chip now
give one account of a file whose rows it could not use.

**Left open, on purpose.** A backup whose `name` is a string that `cleanName` empties (`"   "`) still refuses with `That
file did not have a playlist.` That is the same shape of false sentence, but the `.m3u` half answers it by falling back
to the file name and then to `Imported playlist`, so fixing it means deciding whether an unnamed backup should import at
all. Not decided here; it is the next candidate on this surface.

Test: `tests/round11341-a-backup-of-rows-this-app-cannot-use-names-that-reason.browser.cjs` - red on the base at the
first assertion (`That file did not have a playlist.` where the app should say the file had no YouTube links), green on
the patched tree. The second assertion pins the other reason, so a fix that made every refusal say "no YouTube links"
would fail it. Witnesses on the patched tree: round7339, round9821 and round10072 (all green).

## Round 11791 - the export family: the name the person gave, and a failed download that is not a copy

Two false claims on the playlist card's three export chips, both the same shape - the chip describes something other than
what it did.

**What was false, one: the JSON export carried the name the person replaced.** `Export` builds the file the app's own
`Import playlist` reads back, and it wrote `x.title` - the title the video was saved with - while the card, the row and
every label show the name the person gave it (`customName480`). Round 10093 found exactly this in the text export beside
it and fixed that half; the JSON half was left. Measured by seeding `customNames480: {aaaaaaaaaaa: "My own name"}` over a
stored title of `Old title`, pressing `Export` and reading the downloaded file: `items[0].title` was `"Old title"`.

**What was false, two: two chips that save files called a failed save a copy.** `Save as text file` and `Save as .m3u`
answer a download that never started with `Could not copy. Try again.` - a copy that did not happen, on a chip that
writes a file. Worse, the comment round 9828 left on the `Export` chip says those two "already answer a failed download
with" the save sentence `Could not save the file. Try again.`. They never did. So the comment described code that did not
exist, and round 9828's guard pinned the wrong sentence as the right one for both chips.

**What is true now.** The export asks `customName480` first, exactly as the row does, so the file and the card cannot
drift apart - the same press now writes `"My own name"`. Both chips answer a failed download with `Could not save the
file. Try again.`, the app's own sentence for that, and the comment on `Export` describes the code instead of promising
it. Round 9828's guard is re-pointed at the sentence the chips now print, which is what proves the change landed on the
chips and not on the guard alone.

**Why the family is the unit.** Three chips write files out of one row, and each one answers the person about what it
wrote. A claim in one of them can be false in three ways: the wrong name, the wrong reason, and a comment that says the
neighbours already do the right thing. All three were here.

Test: `tests/round11791-the-json-export-carries-the-name-the-person-gave.browser.cjs` - red on the base at the title
assertion (`Old title` where the file must carry `My own name`), green on the patch. And round9828, which is red against
the patch until it is re-pointed and green after - so the guard moved with the code. Witnesses on the patched tree:
round10093 (the text half) and round10004 (a searched playlist leaves as the whole playlist), both green.

## Round 11792 - the guard for the export family's failed download pins the sentence the chips print

Round 11791 made `Save as text file` and `Save as .m3u` answer a failed download with `Could not save the file.
Try again.` instead of `Could not copy. Try again.`, and re-pointed round9828's guard in the same commit. The guard
did not travel: the landing recorded it as unchanged, so main kept the version that pins the copy sentence over an
app that now says the save sentence, and the guard went red on main. It is re-pointed here, alone, so the tree and
its guard agree again. The lesson for the next round that changes a sentence a guard pins: the guard edit has to be
in the commit, and `already matches the base` in the landing log is the line that says it was not.

Test: `tests/round9828-an-export-that-cannot-start-is-not-called-saved.browser.cjs` - red on the base, green here.

## Round 11800 - the .m3u export carries the name the person gave the video

**What was false.** The playlist card's `Save as .m3u` chip writes the one format other players read - VLC, Kodi, YouTube
Music importers - and it put `x.title` in every `#EXTINF` line: the title the video was saved with, not the name the
person gave it. The text export asks `customName480` (round 10093) and the JSON export asks it now too (round 11791), so
this was the last of the three chips still carrying the replaced name. Measured by seeding
`customNames480: {aaaaaaaaaaa: "My own name"}` over a stored title of `Old title` and reading the downloaded file:
`#EXTINF:-1,Old title`.

**What is true now.** The title line is worked out the same way the row works it out, so the file a person hands to
another player names the videos the way the app names them: `#EXTINF:-1,My own name`, and the replaced name appears
nowhere in the file.

**The same line elsewhere.** The same `#EXTINF` line is written by two other chips in the app - the queue's own .m3u
export and one more export further out. They carry the same defect and they are not this lane's surface; named here so
whoever owns them does not have to find them again.

Test: `tests/round11800-the-m3u-export-carries-the-name-the-person-gave.browser.cjs` - red on the base at the title line
(`#EXTINF:-1,Old title`), green on the patch. Witnesses on the patched tree: round10093 (the text half) and round11791
(the JSON half), both green - which is what makes this the third chip of one family rather than a one-off.

## Round 11813 - the copied list carries the name the person gave the video

**What was false.** The playlist card's `Copy list` chip puts numbered titles and links on the clipboard, and the shared
copier it uses built every line from `x.title` - the title the video was saved with - while the card, the row and every
label show the name the person gave it. The text export, the JSON export and the .m3u export all ask `customName480` now
(rounds 10093, 11791, 11800), so the clipboard was the fourth place on this card that names a video and the last one
still wrong. Measured by seeding `customNames480: {aaaaaaaaaaa: "My own name"}` over a stored title of `Old title` and
pressing `Copy list`: the clipboard held `1. Old title`.

**What is true now.** The copier takes a name resolver instead of assuming one, and the playlist card hands it the same
name its row and its exports use. The same press now puts `1. My own name` on the clipboard, and the replaced name is
nowhere in what was copied.

**Why the copier and not the chip.** `copyLibList` serves Watch later, Favourites, History, Continue watching and the
queue as well as this card. Rewriting it to always ask `customName480` would have changed four surfaces in other lanes in
one line; taking a resolver leaves them exactly as they were, which the two copy-follows-the-search guards check - both
green on the patched tree.

Test: `tests/round11813-the-copied-list-carries-the-name-the-person-gave.browser.cjs` - red on the base at the first copied
line (`1. Old title`), green on the patch. Witnesses on the patched tree: round10093 (the text export), round5642 and
round5649 (the copy chips still follow the search), all green.

## Round 12307 - a Videos box row meets the app's own 44px floor

**What was false.** The app states its floor for a finger in three places: `.chip{min-height:44px}` for every chip, the
calendar's day buttons under `@media (pointer:coarse)` with the note "the 44px floor belongs to the finger, not the width"
(round 9117), and the playlist popover's close button at `min-width:44px;min-height:44px`. A playlist's Videos box was
under it. Measured at 390x844 with a coarse pointer, every button in a `.plv-row`: the open button - the largest and most
used target in the row, and the one a thumb aims at - was 141x34, and the move and remove chips beside it were 33x44,
33x44 and 31x44. The width was short because a single glyph plus the chip's padding is narrower than a finger; the open
button was short because it is not a `.chip` and never got the floor at all.

**What is true now.** On a coarse pointer the row keeps the app's floor: `.plv-open{min-height:44px}` and
`.plv-acts .chip{min-width:44px;min-height:44px}`. A mouse keeps the compact row, which is the shape round 3358 chose for
the storage head chips for the same reason. The guard measures the row on both pointers, and it also presses the remove
chip and its Undo, so the fix cannot be a control stretched until it no longer works.

**Why this is measured and not restyled.** Nothing here is taste: the number, the pointer condition and the "finger, not
the width" reading are all the app's own, quoted from the code that already fixed the same defect twice elsewhere. The
guard fails on the base with the four measurements in its message, which is what a UI round has to do - prove the defect
before changing the look.

Test: `tests/round12307-the-videos-box-rows-meet-the-apps-own-44px-floor.browser.cjs` - red on the base on the coarse pass
(`{"label":"One","w":141,"h":34}`, `{"label":"✕","w":31,"h":44}`), green on the patch on both passes. Witnesses on the
patched tree: round10093 (the row's labels and the text export) green.

## Round 12429 - the one-press guard names the refusal by the sentence the app says now

**What was false.** `tests/round11232-one-press-one-answer-on-the-playlist-card.cjs` names each site it allows by the first
sentence that site says, and it listed the three playlist refusal sites as `Could not save. Device storage may be full.`
That sentence changed app-wide tonight: the app now says `Could not save - the browser would not store it. Free some space
or allow storage for this site, then try again.` in sixty-six places, and the old words are down to three uses elsewhere.
The three playlist sites did not move - their words did - so the guard saw three sites it had never seen and refused:
"a press answers on both channels at a site this guard has never seen", with its branch list down from five to two.

**What is true now.** The three entries name the sentence the app says now, so the guard is green on the tree it guards,
and it still refuses a fourth site nobody has read. The count it prints is five sites, zero doubles, five branch pairs,
which is the number this lane has carried since round 11303.

**Why it mattered more than a stale pin.** A guard that names a sentence is a guard that goes red when the sentence
improves, and every bundle landing that names this guard would have gone red on a fault that was not its own. The lesson
for the next lane that changes a sentence: grep the guards for the old words, because a guard quotes what it measures.

Test: `tests/round11232-one-press-one-answer-on-the-playlist-card.cjs` - red on the base with the three unseen sites named
in its message, green after the three entries are re-pointed.

## Round 12430 - the two add chips say which way they go

**What was false.** The playlist card carried two chips one word apart whose actions are opposite. The row's `Add to
queue` puts the playlist's videos into the queue. The More menu's `Add queue` put the queue's videos into the playlist.
The app uses `Add to queue` everywhere it means the queue - the queue card's chips, its empty line, its aria labels - so
the short form read as the same action and gave the reverse. Only the chip's own refusal sentence said which way it went:
`Nothing new to add. The queue is empty, or those videos are already in this playlist, or it is full at 50.` Measured by
seeding a playlist holding one video and a queue holding another: `Add to queue` left the queue `[queue, playlist]` and
the playlist untouched, and `Add queue` left the playlist `[playlist, queue]` and the queue untouched.

**What is true now.** The More chip is `Add the queue to this playlist`. It names both ends, it cannot be read as the row
chip, and the row chip keeps the app's standard `Add to queue` untouched. The Hindi and Gujarati are composed from the
app's own words: `इस प्लेलिस्ट में` and `આ પ્લેલિસ્ટમાં` are the halves its own sentence uses ("Add at least 2 videos to
this playlist first."), and `कतार`/`કતાર` and `जोड़ें`/`ઉમેરો` are the words in the label being replaced. No new
vocabulary.

**Why a label and not a sentence.** A person reading `Add queue` next to `Add to queue` cannot be told the difference by
anything the chip says after the press - by then the wrong list has already changed. The refusal sentence was the only
place that explained it, and a refusal is what a person reads after the mistake, not before it.

Test: `tests/round12430-the-two-add-chips-say-which-way-they-go.browser.cjs` - red on the base (no chip is called `Add the
queue to this playlist`; the menu offers `Add queue`), green on the patch. It presses both chips and reads both stores,
so it proves the two directions rather than the two words.

## Round 12442 - an empty playlist is said one way on the card

**What was false.** The card answers an empty playlist at eight chips, and it answered in two different sentences. Five
chips say its own sentence, `No videos in this playlist yet.` - the sentence round 9823 named as the card's answer for an
empty playlist. The three chips added later said `This playlist has no videos yet.` instead: `✔ All watched`,
`↺ Mark unwatched` and `To Watch later`. One state, two sentences, and two different Hindi and Gujarati rows for it
(`इस प्लेलिस्ट में अभी कोई वीडियो नहीं है.` against `इस प्लेलिस्ट में अभी वीडियो नहीं.`). A person pressing two chips on the
same card reads two different answers to the same condition.

**What is true now.** All eight chips say the card's own sentence, and the second sentence is gone from the tree with its
translation row, which nothing else used. Measured by scanning every `if (!pl.items.length) { plSay(T("..."))` site in the
page: eight sites, one sentence.

**Why the sentence and not the chips.** The chips were right to refuse; only their words disagreed. The card's own
sentence was already the majority and the one round 9823 recorded as the standard, so the later three move to it.

Test: `tests/round12442-an-empty-playlist-is-said-one-way.cjs` - red on the base with `all 8 chips say the card's own
sentence, not ["No videos in this playlist yet.","This playlist has no videos yet."]`, green after the three chips move,
and red again when any one site is put back on the other sentence.

## Round 12443 - the empty-playlist guard reads the toast that answers, and checks the card line stays quiet

**What was false.** `tests/round9823-an-empty-playlists-controls-say-why-nothing-happens.browser.cjs` ended by pressing
`Play` on a playlist holding one video and demanding the card's status line say `Playing "One".` Round 12414 moved that
answer into the toast that carries the Undo (`Playing the playlist: <name>`), and its comment says so: "the toast is the
answer, per the card's stated rule". The card line correctly stays on its hint now, so the guard was red for the app
doing the right thing - and worse, it was asking for the double the card's rule forbids: the same press answered on the
card line and in the toast.

**What is true now.** The guard reads the toast (`#vpToast`) and requires it to name the playlist, then reads the card
line and requires it not to repeat the answer. The first half keeps the answer honest; the second half is what round
11232 refuses, applied here.

**Red first.** The guard is red on the base, and the message is the old demand: `and says what it did: "Add videos to
the queue, give it a name, and save it."` - the card line saying nothing while the queue had already been replaced.

**Shown able to fail.** Two mutations, each caught:
- the toast stops naming the playlist (`T("Playing the playlist:")` -> `T("Playing")`) and the guard says
  `the toast that carries the Undo says what it did: "Playing OneUndo (Alt+Z)"`;
- playPl also writes the sentence on the card line and the guard says
  `and the card line does not say it a second time: "Playing \"One\"."`.

Test: `tests/round9823-an-empty-playlists-controls-say-why-nothing-happens.browser.cjs` (re-pointed, same file).

## Round 12452 - Make a copy refuses at the 30-playlist cap, in the card's own sentence

**What was false.** The card's More menu carries two chips that both copy the playlist: `Duplicate` and `Make a copy`.
`Duplicate` checks the cap the app states - `You can keep up to 30 playlists. Delete one first.` `Make a copy` did not, so
at 30 playlists it added the thirty-first, the save dropped it (the store keeps 30 at most) and the card line said
nothing at all. The only word was the storage toast about a save the person never asked about. A person who pressed
"Make a copy" got no copy and no answer on the card.

**What is true now.** `Make a copy` refuses at the cap in the same sentence as `Duplicate`, in the card's status line,
so both copy chips answer the same press the same way.

**Measured.** Seeded with 30 playlists: the card shows 30 rows, pressing `Make a copy` left the card line at its hint
(`Add videos to the queue, give it a name, and save it.`) and the row count at 30 because the save trimmed the copy - a
press answered by a storage message, not by the card. After the guard, the card line says the cap sentence.

**Shown able to fail.** Two mutations, each caught: take the new guard off `Make a copy` and the test says
`Make a copy at the cap says what the app promises: "Add videos to the queue, give it a name, and save it."`; take the
guard off `Duplicate` and it says `Duplicate at the cap says what the app promises: "Duplicated as \"P1 copy\"."` - a
chip claiming a copy the save had already dropped.

Test: `tests/round12452-both-copy-chips-honour-the-thirty-playlist-cap.browser.cjs`.

## Round 12453 - Duplicate is gone: the card carries one copy chip, and it names the copy "X copy"

**What was wrong.** The card's More menu carried two chips that did one job: `Duplicate` and `Make a copy`. They also
named their copies differently - `X copy` against `X (2)` - so a person had to choose between two words that mean the
same thing and then got a differently named copy depending on which they picked. The cap round (12452) had just made
both agree at 30 playlists, which is the state a removal should start from: no chip is left lying about the cap.

**Which one stayed, and why.** Not by taste. Three guards press `Make a copy` by name (rounds 10091, 7417 and 7467), the
app documents it in its own feature finder ("Make a copy of a playlist", round 253), and the lane note's chip table has a
row for it. Nothing pointed at `Duplicate`: no guard pressed it by name, and its only row was the bare label. The copy
naming kept is the clearer of the two, so `Make a copy` names its copy `X copy`, `X copy 2`, and so on, inside the 40
characters the card holds.

**What moved with it.** The chip, the two rows only it could spell (`Duplicate` and `Duplicated as`), and the four
guards that drove it: 10091 (a refused copy leaves no row), 7467 (the More menu's refusal), 7417 (the copy keeps the
saved volume) and 12452 (the cap) now drive the one chip the card keeps. 7430's savePlaylists count drops from 63 to 62
with the chip.

**A removal looks like a regression to whoever finds it later**, so it is named here and in the commit: a chip was
removed, on purpose, because two menu items doing one job make a person choose between words that mean the same thing.

Test: `tests/round12453-the-card-carries-one-copy-chip.cjs` - red on the base (`no chip is called Duplicate any more`),
green after, and red again when the `(2)` naming is put back.

## Round 12462 - the row only the removed chip could spell is gone with it

**What was left behind.** Round 12453 removed the `Duplicate` chip and the two sentences it printed. The table kept a
third row for it - `Duplicate playlist`, its longer name - and after the removal nothing in the page spells that key any
more: no chip, no aria label, no finder entry, no template. A row no code can produce never reaches anyone; it sits in
both language packs telling the next reader that the app says something it does not say. That is the same fault round
9703 measured fourteen times in this table, and this one was mine, left by a removal that read the chip's sentences and
not the chip's row.

**What is true now.** The row is gone, and the guard round 12453 added reads the table for it: `the row only that chip
could spell is gone with it`. A later round that puts a Duplicate chip back has to bring its row with it deliberately,
which is the point.

**Shown able to fail.** Red on the base with that message, green after the row goes, and red again when the row is put
back by itself - a row without a chip is exactly what the guard now refuses.

Test: `tests/round12453-the-card-carries-one-copy-chip.cjs` (the removal's own guard, extended).

## Round 12475 - the lock's own sentence does not name a shorter list than the lock blocks

**What was false.** Locking a playlist makes fifteen of its chips refuse: Sort by most played, Update, Add the queue to
this playlist, Remove watched, Remove duplicates, Reverse order, Shuffle order, Merge into, Split, Keep first, By length,
Sort A-Z, Rename, By rating and Delete - each one answering `This playlist is locked. Unlock it with the Lock chip on the
playlist.` The chip that locks it answered `Locked: "<name>" - Rename, Delete and removing videos need Unlock first.`,
which names two of the fifteen. Read as the rule, that sentence says sorting, splitting, merging, updating and the rest
still work on a locked playlist. They do not.

**What is true now.** The lock chip answers with the app's own sentence for a locked playlist - `Unlock it with the Lock
chip on the playlist.` - the one every blocked chip already says. It promises nothing the lock does not do, and it names
no partial list. No new Hindi or Gujarati: the sentence is an existing row, and the row that only the old sentence could
spell is gone with it.

**Measured.** The guard collects every `This playlist is locked.` site, reads the chip each one sits behind, and requires
the lock's own sentence to name either none of those chips or all fifteen. On the base it names two: `["Rename",
"Delete"]`, and the guard prints the thirteen it leaves out.

**Shown able to fail.** Red on the base with that message, green after the sentence moves, and red again when the
three-item sentence is put back.

Test: `tests/round12475-the-lock-names-every-chip-it-blocks-or-none.cjs`.

## Round 12490 - the playlist Undo guard reads the card's order from the Videos box, so it can run again

**What was false.** `tests/round9316-a-playlist-undo-reaches-the-playlist.browser.cjs` measured "the card shows the new
first video" by reading the cover mosaic's first thumbnail and cutting the video id out of its `src`. The cover now paints
a placeholder and swaps the thumbnail in when the lazy loader runs - and an off-screen cover in this run never gets there,
so the reader threw: `Cannot read properties of undefined (reading 'split')`. A guard that throws guards nothing: it was
red on every tip for a reason that had nothing to do with the Undo it exists to measure.

**What is true now.** The same order is in the card's Videos box, one row per video, and every row carries the video's id
in `data-vid`. The guard opens the box and reads the first row. When it cannot, it says what it saw - `no Videos chip:
...`, `row without an id` - instead of throwing.

**Red first.** The guard is red on the base with the TypeError above, and the base is the only tree it was red on for the
wrong reason.

**Shown able to fail.** With the playlist Undo neutralised (`plUndoItems10148` returning at once) the guard fails where
it should: `and the card is back in the saved order`. Restored, it passes: `PASS the playlist Undo reaches the playlist,
the store and the next reload`.

Test: `tests/round9316-a-playlist-undo-reaches-the-playlist.browser.cjs` (re-pointed, same file).

## Round 12503 - the A-Z chip says the words the app says, and the words its own confirmation says

**What was false.** The playlist card's sort chip read `Sort A-Z` while its own confirmation said `Playlist sorted A to Z:
<name>` - two spellings of one action on one press. It was also the only chip label in the whole page that says `A-Z`:
every other A-Z control in the app says `A to Z` (the playlist list's own sort chip, the queue's, Watch later's, the
history's), sixty-four uses against this one.

**What is true now.** The chip says `Sort A to Z`, the same words as its confirmation and the same words as every other
A-Z control. The row that only the old spelling could spell is gone with it, and the label needed no new Hindi or
Gujarati: the app already carries a `Sort A to Z` row for the list-level chip, so the card uses it.

**Measured.** Every `btn(T(...))` label in the page that mentions A-Z is `Sort A to Z`; the base had one that was not.

**Shown able to fail.** Red on the base with `every A-Z chip label says the app's words, found ["Sort A-Z"]`, green after
the label moves, and red again when `Sort A-Z` is put back on the chip.

Test: `tests/round12503-the-a-z-chip-says-the-apps-words.cjs`.

## Round 12518 - the row's play button answers once, on the toast that carries the Undo

**What was false.** Pressing a video row's own button in the card's Videos box starts the playlist at that row. It
answered twice: the toast `Playing the playlist: <name>`, which carries the Undo, and then the card's status line
`Playing "<name>" (1/3).` One press, two answers - the double round 11232 refuses. Round 12414 took that second line off
the Play chip for exactly this reason and the row's button kept it, so the same press answered differently depending on
which of the two controls started it.

**What is true now.** The row answers once, on the toast that carries the Undo. The card line stays on whatever it said
before, which is the card's own rule: the card line answers when it carries the state and no Undo, the toast answers when
it carries the Undo.

**Measured.** The guard presses the row's button and reads three things: the queue (it must still hold the playlist from
that row), the toast (it must name the playlist), and the card line (it must not say `Playing `). So it proves the press
still does its job, not just that a sentence went away.

**Shown able to fail.** Red on the base with `and the card line does not say it a second time: "Playing \"Lesson\"
(1/3)."`, green after the line goes, and red again when the line is put back.

Test: `tests/round12518-the-row-play-button-answers-once.browser.cjs`.

## Round 12542 - a locked playlist's row chips answer on the card line, like the other fifteen

**What was false.** Locking a playlist makes seventeen chips refuse. Fifteen of them say `This playlist is locked. Unlock
it with the Lock chip on the playlist.` on the card's status line. The Videos box's two row chips - the arrows that move a
row and the `✕` that removes it - said the same sentence in a toast, so the same refusal arrived in a different place
depending on which chip a person pressed. A refusal carries no Undo, so by the card's own rule (round 11232) it belongs on
the card line.

**What is true now.** All seventeen answer on the card line. One sentence, one place, whichever chip was pressed.

**Measured.** Every `This playlist is locked.` site in the page: fifteen on `plSay`, two on `toast` on the base; seventeen
on `plSay` now. The guard locks a playlist, opens the Videos box, presses `▼` and then `✕`, and reads both channels plus
the row count - so it proves the press still refuses and leaves the rows alone, not just that a toast went quiet.

**Shown able to fail.** Red on the base with `▼ says the lock on the card line: "Add videos to the queue, give it a name,
and save it."`, green after both chips move to the card line, and red again when either is put back on a toast.

Test: `tests/round12542-a-locked-row-chip-answers-on-the-card-line.browser.cjs`.

## Round 12549 - a playlist comes home from its own file whole: the settings ride with the rows

**What was false.** The Export chip writes `{name, items}` and says `Playlist saved as a file. Share it or keep it as a
backup.` The rows did come home whole - same order, nothing dropped, nothing duplicated, a fresh `(2)` name beside the
original - but the playlist's own settings did not. Measured with a playlist carrying a note, a group, a default speed, a
saved volume, a pin and a lock: the file held `name` and `items` only, and the import put back a bare playlist. A locked
playlist came home unlocked, a noted one came home bare. A backup that quietly drops half the thing it backs up is the
kind of promise a person relies on once and never checks.

**What is true now.** The file carries a `settings` object - note, group, speed, volume, pin, lock - under the same rules
Duplicate copies them by (note 80 characters, speed 0.25 to 3, volume one of 25/50/75/100, pin and lock booleans), and the
import puts them back through the same checks. A file written before this round carries no `settings` and still imports as
its rows alone, unlocked, which the guard reads too.

**Measured.** Export then import of the same playlist: rows `[aaa, bbb, ccc]` in that order on both sides, and note,
group, speed, volume, pin and lock equal on both sides. An old-style file imports its rows and comes in unlocked.

**Shown able to fail.** Red on the base with `the note comes home: {"name":"Gym (2)","ids":[...]}`, green after the
settings ride along, and red again when the lock is dropped from the file.

Test: `tests/round12549-a-playlist-comes-home-whole.browser.cjs`.

## Round 12564 - a file whose settings the app refuses says so

**What was false.** The import puts a playlist's settings back through the same checks Duplicate uses, so a hand-edited
file with a note that is a number, a lock that is a string or a speed of 99 comes in as rows only. That part is right.
What was wrong is that it said nothing: the card read `Imported playlist "Bad" with 1 video.` and a locked backup came
home unlocked with no word. That is round 12549's defect one level out, reachable with an ordinary file rather than a
failing store.

**What is true now.** When a file carries settings and none of them could be used, the card says so in the app's own
sentence - `Your settings could not be read from that file.` - which already exists for exactly this, so nothing new is
translated. A file with no settings at all (every file written before round 12549) still imports in silence, because there
was nothing in it to lose.

**Measured, each case the import meets.** Truncated JSON: refused whole, `That file could not be read...`, nothing lands.
Settings the app refuses: rows land, and the card now names the settings. A name that already exists: `(2)`, settings
carried. More rows than the cap: `50 videos ... the other 10 were left out.` A row id not in the library: accepted with
its title. A full store: nothing lands at all - rows and settings go together - and the card says the store refused.

**Also pinned here.** The `.m3u` half of the same promise: export then import comes home whole - same ids in the same
order, same names, a proper extended M3U - so the guard holds both formats in one place.

**Shown able to fail.** Red on the base with `and the card says the settings were not read: "Imported playlist \"Bad\"
with 1 video."`, green after the sentence, and red again when the sentence is dropped.

Test: `tests/round12564-a-file-with-refused-settings-says-so.browser.cjs`.

## Round 12587 - the restore names the playlist cap it used

**What was false.** A backup whose playlist holds more than 50 videos loses the rows past the cap, and the result line
names the cap. It filled that sentence with `PL_MAX`, which is the number of *playlists* a device keeps (30), so a
restore that left 10 rows out read `Not added because the playlist holds 30 videos at most: 10.` - a rule the app does
not have. The question before the same import asks the same sentence with 50 (`round 38600`), so one drop was told two
ways and the two halves of one import disagreed.

**What is true now.** Both halves say 50, which is what the rest of the app says ("A playlist holds up to 50 videos",
"left out - a playlist holds 50 videos"). `PL_MAX` stays where it belongs, on the playlist-list cap
(`Not added because the playlist list is full at 30`), which is the other sentence in the same block and is correct.

**Measured.** A backup with one playlist of 60 rows: 50 land, and the card says `holds 50 videos at most: 10.` The
question before it says 50 as well. A file whose playlist holds exactly 50 says nothing about a cap.

**Shown able to fail.** Red on the base with the card line quoted above; green after the number; the same assertion
red again if `50` is put back to `PL_MAX`.

Test: `tests/round12587-the-restore-names-the-playlist-cap-it-used.browser.cjs`.

## Round 12614 - a playlist search finds the name the row shows

**What was false.** Round 10093 made one name for a playlist row and every label on it: the name the person gave the
video, `customName480`, falling back to the saved title. The search box at the top of the same Videos box still read
`x.title || x.id` only. So a video renamed "Kumar live" could not be found by the name printed on its own row, and the
box answered `No video in this playlist matches the search - clear the search to see them all.` - a sentence that is
false about the list it is printed in, since the video is right there under that name.

**What is true now.** The search reads both names: the one the row prints and the title the video was saved with, so a
word in either finds it. A word in neither still matches nothing and still says so.

**Measured.** A playlist of two videos, one renamed: the row prints `Kumar live`; typing `kumar` showed nothing before
and shows that row now; typing `old title` still finds it by its saved title; `zzz` matches nothing and the empty answer
is unchanged; clearing the box brings both rows back.

**Shown able to fail.** Red on the base with `actual: []` where the row says `Kumar live`; green after the predicate
reads both names; the same assertion red again with the old predicate put back.

Test: `tests/round12614-a-playlist-search-finds-the-name-the-row-shows.browser.cjs`.

## Round 12671 - a refused split leaves one playlist

**What was false.** Split writes two playlists and reads the write, and the Undo beside it was given the rule in round
10151 that a refusal puts the card back. The press itself only returned. So with a device that refuses the playlist
write, the card listed `Mix part 2` - a playlist the device never took - and the source list looked trimmed to the two
videos the split kept, until the next open put both back. A person could rename or fill a playlist that did not exist.

**What is true now.** A refused split takes the second playlist back out, puts the source rows back, repaints, and
leaves the store's own sentence on the card (`Could not save: browser storage is full or blocked. Your latest changes
may be lost - export a backup.`), which names what a person can do about it. This is the rule round 10002 gave the
Videos box and round 10151 gave this chip's Undo, on the press itself.

**Measured.** With the playlist store refusing every write: the card lists exactly the playlists the store holds
(`Mix`, `Other`), the source playlist still shows its three videos, and the card says the save was refused. With the
store working the same press really splits: `Mix`, `Mix part 2`, `Other`, the first part holding the two videos it was
asked to keep.

**Shown able to fail.** Red on the base with the card listing `["Mix","Mix part 2","Other"]` against a store holding
`["Mix","Other"]`; green after the restore; the same assertion red again with the restore taken out.

Test: `tests/round12671-a-refused-split-leaves-one-playlist.browser.cjs`.
## Round 12733 - every playlists export names the video the same way

**What was false.** One playlist exported on its own names a video the way the person named it: the row, its labels, the
text, JSON and .m3u exports and the Copy list chip all ask `customName480` first (rounds 10093, 11791, 11800, 11813
closed them one at a time). The two chips that export EVERY playlist still built their rows from `x.title`, the title the
video was saved with. So one video left the app under two different names depending on which chip was pressed, and the
all-playlists file used a name the app never shows.

**What is true now.** Both all-playlists chips name a video exactly as every other path does: the person's name, the
saved title, then the id. A file of every playlist and a file of one playlist now agree about what a video is called.

**Measured.** A playlist holding one video saved as `Old title` and renamed `My own name`: the single-playlist export
carried `My own name` before and after; the all-playlists file carried `Old title` before and `My own name` now; the
copy-all chip the same.

**Shown able to fail.** Red on the base with the all-playlists file reading `Seed / 1. Old title`; green after the two
call sites; the same assertion red again with `x.title` put back.

Test: `tests/round12733-every-playlists-export-names-the-video-the-same-way.browser.cjs`.
## Round numbers: renumber before the landing, not after

Round 10006 (merge 24737d38, commit bebeaa8f, the backup pair) turned out to be a number w5 was already building a
Q-shortcut round under, so w5 lost its label. Nothing on main is broken - the merge sha is the handle - but the number is
what the next lane will quote, and a number with two owners is what the unique-numbers rule exists to prevent.

The rule from here: grep the merge side as well as `docs/lane-notes` and `tests/` for the number before the landing, and
if it is already on main under a different title, renumber before the landing rather than after. A round that lands and is
then renumbered has left a second, wrong number in every commit message that mentions it.

## Traps for the next person

- The count after round 11303 is 5 sites, 0 doubles and 5 branch pairs: Music saved answers on the card line only when
  there is no Music playlist to undo, and on the toast when there is. The tail of this family is closed - every press
  on the playlist surface now says one thing, on one channel, or is a branch pair with its reason written down.
- The trick that made three rounds landable in a row: each round carries the static guard PROJECTED FORWARD - the file
  as it will stand after that round, not as it stands on the tip it was built from. Copied forward, each landing
  resurrects the entries the previous one removed and main goes red on its own guard; projected forward, main is
  green after every landing and the number only ever falls.
- A guard that presses #saveMusicBtn must wait for the answer: the boot after a reload takes longer than the 600 ms a
  first version allowed, and a press that lands before the handlers are attached looks exactly like a press that did
  nothing.
- The count after round 11281 is 8 sites and 5 doubles: Save as playlist, the two playlist imports and the queue save
  answer once now. Round 11281 also deleted two entries 11270 left behind - the same /tmp copy mistake, twice - so the
  prep scripts copy the guard out of the tree with `git show origin/main:...` and never out of a saved copy.
- One press, one answer, is counted now, not hunted: `tests/round11232-one-press-one-answer-on-the-playlist-card.cjs`
  scans the bundle for a `plSay` whose handler also raises a toast and refuses a site it has not seen. Its first
  number is 22 sites, 19 real doubles and 3 branch pairs (a refusal on the card line, a success toast with the Undo,
  only one of which runs). Fixing a handler makes its entry stale and the guard red until the entry is deleted, so a
  fix and the smaller number land together. Quote the number going down; do not re-derive it by eye. It stood at 22
  sites and 19 doubles when the guard landed (round 11232), 19 and 16 after round 11233 took three chips (Remove
  watched, Remove duplicates, To top), 17 and 14 after round 11252 took two more (Shuffle order, Update), and 14 and
  11 after round 11264 took the three that ask a question first (Merge into, Split, Keep first), and 12 and 9 after
  round 11270 took the two refusals under Save matches as playlist, which answer on the toast because that press is
  made in the library where the card line is not in view.
- A round that fixes sites must carry the guard file as it is on the tip, not a copy taken earlier: round 11252
  fixed Shuffle order and Update but its patch copied a guard made before round 11254 repaired it, so the two entries
  stayed while the sites went, and main went red on its own guard. Round 11264 deleted them. Copy the file out of the
  tree in the prep, not out of /tmp.
- CLOSED, and it was a race, not the app: an Undo that restored in a one-press guard and not in a three-press one on
  the same tree. The same three-press sequence now clicks `#vpToast .vp-undo` and the list comes back, and a probe of
  the one-press case shows the button present at 3.9 s and the restore at 4.8 s. What made the first attempt fail was
  the same thing that has bitten this lane twice tonight: a wait that assumed an answer had arrived. Round 11322 puts
  the click and its restore back into the three-press guard, after the answer has settled.
- A selection is a playlist, not a position. `plPick` restored the chosen playlist by index, so another tab saving a
  playlist moved the choice without a word - round 10179 measured "hindi" chosen and the select saying "news" after the
  other tab saved. Options carry `data-pl-name` and the selection is restored by name; do the same for any new control
  that remembers which playlist it is pointed at.
- The picker's Add answered twice: `plSay` on the card line and a toast for the same press, with no Undo on either.
  Round 11219 gave it the card line alone - the fifth site of the round-10177 shape. The convention is the test: a
  press that changes the playlist's own state answers on the card line, and a toast is only for an answer that carries
  an Undo.
- A popover or panel built once when it opens is a view that read the list once. Paint its rows in a function of its
  own and call that from `renderPlaylists()`, the funnel every playlist write and the other tab's storage merge already
  pass: the picker select has always repainted there and the Add to playlist popover did not. A row that carries the
  position a playlist had at open writes to whatever now sits at that position - round 10178 measured a press on the
  row named "hindi" putting the video into "news", a playlist the popover never showed, with the toast naming news.
  Positions are only safe while every change repaints; do not capture one and trust it.
- An export that narrows to the card's search must say so in the same sentence, and one that does not narrow must not
  imply it: the library's exports name the narrowing (rounds 9455, 9457) while a playlist's export writes the whole
  playlist (round 10004). Check which one you are editing before touching either.
- `savePlaylists()` returns the verdict and there is no second net any more (round 9827 removed the one-shot swallow).
  A chip that saves and then claims without reading the save now says a false thing, immediately and visibly: read it
  (`var ok = savePlaylists(); ... if (ok !== false) plSay(...)`).
- `plv-row` is a `div`, not an `li`, and the numbers are storage positions, not visible positions. Asserting the
  visible order means filtering `.plv-row` by `style.display`.
- The `▲`/`▼` buttons are `arrows[0]` and `arrows[1]` of `.plv-acts`; `✕` is `arrows[2]`.
- `#plImportFile` is a hidden file input: `setInputFiles` drives it as a person does, no clicking the chip needed.
- The playlist search box (`#plTxtIn305`) is recreated on every repaint: hold no reference across a `plvPaint()`, and
  put the caret back after one (round 9820).
- A clone with `--filter=blob:none` takes about 7 seconds here; the full clone does not return inside the bash limit.
- `scripts/ci-static.test.cjs` needs `acorn` in the worktree (`npm install --no-save acorn@8`), or the package build
  step inside it fails with the stripper's message and reads like a static-rule failure.
- The import's `catch` swallows the exception and says `That file could not be read.`, so a thrown error inside the
  reader reads like a bad file: put a temporary `console.error` in the catch and hook `console.error` from an init
  script when the message does not fit the file. It cost this lane a round of guessing at a counter that was declared
  under one name and incremented under another.
- The red this lane reported, now closed: `round5635-playlist-card-says-why-it-is-empty` pinned
  `Showing 1 of 2 matching rows. · Queue 1` while the app printed `Showing 1 of 2 · Queue 1`, because b2103725c
  (round 9204) took the words "matching rows" out of that summary. Round 9447 re-pointed the guard at what the app
  prints, and it is green on the tip - so a sentence moved without its pin is a stale guard, not a broken surface.
- A sandbox restart can land between the gate and the round test. It cut round 12587 there at 04:07 with the
  gate passed and nothing committed, and cut the 04:06 attempt before that; both were recovered by the habit that
  covers a wall - check main for your own merge, check for a live land.py, then re-gate the new tip rather than
  reusing the report. Nothing in the round needs changing for it.
- A round number is decided when the prep acts, not carried from earlier. A claim a few minutes old that the
  prep re-verifies and reuses at the slot is the rule working; a number picked at the start of a long wait and
  held through a gate, a wait and a land is the failure the rule exists to stop. The prep reads the claim with
  git ls-remote and instantiates every file of the round from its template at that moment.
- A refused write leaves every list as the store holds it, and that rule is per press as well as per Undo: rounds
  10002, 10148, 10151 and 12671 each closed one path that showed a change the device did not take. When a chip writes
  a playlist, the snapshot, the restore and the repaint belong on the press itself, not only in its Undo.

## Round 12769 - the time left says how many lengths it counted

The playlist card's length line ends with a figure about the unwatched videos: "2 unwatched · ~ 10 min left". That
figure sums the unwatched videos whose length the app has learned and says nothing about the ones it has not, while the
total at the front of the same line carries its own qualifier ("2/3 lengths known"). The qualifier is not a substitute:
its denominator is the whole playlist, watched videos included, so a playlist whose missing length belongs to a watched
video prints the qualifier while the left figure is complete, and one whose missing length belongs to an unwatched
video prints the same qualifier while the left figure is short. The sentence promises a remaining time it cannot know.

Measured on the tip, three videos - the first watched at 1 hr, the second unwatched at 10 min, the third unwatched with
no learned length: "~ 1 hr 10 min · 2/3 lengths known · 2 unwatched · ~ 10 min left". The rest of that playlist is at
least ten minutes and can be hours.

The repair adds the count of what the figure counted, in the words the total already uses, so nothing new is owed in
Hindi or Gujarati: "~ 1 hr 10 min · 2/3 lengths known · 2 unwatched · ~ 10 min left · 1/2 lengths known". When every
unwatched length is known the qualifier is not printed at all, so a fully learned playlist reads exactly as before -
that is why the older guard for the hours wording still passes unchanged.

The guard is `tests/round12769-the-time-left-says-how-many-lengths-it-counted.browser.cjs`. Red on the base on "the time
left counts only the unwatched videos whose length the app knows and says nothing about the ones it left out", green
with the repair. It asserts the condition rather than a wording: if the line prints a time left, that part must carry
a lengths-known count. Dropping the time and leaving the count would also pass it, which is the other honest repair.

## Round 12784 - the Compare panel keeps the playlist it names

The Compare playlists panel built its dropdown when it opened, with each option's value set to the playlist's position
in the list, and resolved the choice with `playlists[Number(select.value)]`. That is the trap this lane wrote down after
round 10179 - a selection is a playlist, not a position - and the Add to playlist picker and the popover were fixed then.
The Compare panel was the third place that remembered a playlist by where it sat, and it was left.

Measured on the tip: three playlists - gym (Two), hindi (Three), news (Four). Open Compare on gym, pick hindi, and the
panel compares against hindi. Another tab then saves the same three in the order news, gym, hindi. The panel's dropdown
still offers "hindi" and "news" - it never rebuilt its options - and picking "news" now compares gym against hindi:
the panel says "news" and the groups read "In both (0) · Only in gym (1) · Only in hindi (1)", with news's own video
(Four) nowhere on the panel. A person comparing two lists gets a confident wrong answer with nothing on screen to
suggest it. The same cause has a second symptom: a playlist another tab adds while the panel is open never enters the
dropdown at all.

The repair keeps the choice by name, the way the picker does, and rebuilds the options from the list the panel is
looking at. The rebuild runs from `renderPlaylists`, the funnel every playlist write and the other tab's storage merge
already pass - the panel already had a repaint function for a language change, so nothing new is introduced, and a path
that skips the funnel cannot leave the panel drifting again. No new T() keys.

The guard is `tests/round12784-the-compare-panel-keeps-the-playlist-it-names.browser.cjs`. It reads the panel the way a
person does: the group the panel heads with a playlist's name must hold that playlist's videos. Its first assertion -
picking hindi before the other tab saves - passes on the base, so the reorder is what reddens it, not a panel broken
from the start. Red on the base on "the comparison is against the playlist the panel names: the panel says news and
compared [In both (0), Only in gym (1), Only in hindi (1)]", green with the repair.

## Round 12798 - the session run sheet keeps the playlist it names

The Session run sheet - the card above the playlist list that plans the queue or a saved playlist from a start time -
rebuilt its dropdown on every paint but restored the previous selection by position: the options carried `String(i)` and
the kept value was put back if that position still existed. Another tab saving a playlist reorders the list, so the
position no longer means the playlist it did.

Measured on the tip: three playlists - gym (Two), hindi (Three), news (Four). Open the sheet, choose hindi (the sheet
plans Three), close it, and another tab saves the same three in the order news, gym, hindi. Reopen the sheet and it
names news and plans Four. This is the smaller harm of the family: the label matches what it plans, so nobody is told a
false thing about the wrong list - but the plan is built from a playlist the person did not choose.

The repair keys the option to the playlist's name (`pl:` prefix, so a playlist called queue cannot collide with the
queue option), resolves the choice by name, and repaints from `renderPlaylists` - the funnel every playlist write and
the other tab's merge already pass - so the open sheet cannot drift either. The queue option keeps its own value, so a
person planning the queue is unaffected. No new T() keys.

The guard is `tests/round12798-the-session-run-sheet-keeps-the-playlist-it-names.browser.cjs`. It chooses a playlist,
lets another tab reorder the list, reopens the sheet, and requires the sheet to name the chosen playlist and plan its
video. Red on the base on "the sheet still plans the playlist that was chosen: it names news and plans [Four]", green
with the repair.

## Round 12811 - the circuit loop picker keeps the loop it names, and the positional count

The Practice circuit card's loop picker carried each loop's position in the video's saved-loop list: options were
`String(i)`, the previous choice was restored as that index, and Add loop resolved it with
`(practiceLoops[curId] || [])[Number(picker.value)]`. The list is persisted under `vp-practice-loops.v1` and the other
tab's merge replaces it, so it can change under the open card.

Measured on the tip: two loops - "First" (0:01-0:05) and "Second" (0:10-0:20). Open the card, pick "Second", and
another tab saves the same two in the reverse order. The card repaints and the picker names "First": a press on Add
loop would put the wrong range in the circuit.

The repair keys the option to the loop itself - its name and its range - rather than its name alone or its position.
A loop is a range, so a name is only as stable as whatever wrote it and two loops can share one; the range makes the
identity. A loop that no longer exists leaves the picker on its placeholder instead of pointing at whatever took its
place. No new T() keys.

This closes the positional-selection count for this lane. Four sites in the bundle had the shape - an option value
built from an index and the choice resolved by that index:

1. the Add to playlist picker - safe by construction, not by luck: it keeps the choice as `data-pl-name` and
   re-derives the index on every render (round 10179);
2. the Compare playlists panel - fixed in round 12784;
3. the Session run sheet - fixed in round 12798;
4. this one.

One look-alike is deliberately excluded: the ws joint modal builds `String(i)` options over a fixed two-item array of
direction names and indexes that same fixed array, so the position is the identity there. The ws byte-lane picker is
also excluded, and the reason is semantic rather than mechanical: its list is computed from the file the WAV inspector
analyzed, not from stored state another tab can change, and a byte lane index means nothing across two files, so
restoring "lane 5" into another file's lanes is not a choice carried to the wrong item but a choice that does not
exist in the new context. A count that inflates itself is worth less than one that says what it left out and why.

The guard is `tests/round12811-the-circuit-loop-picker-keeps-the-loop-it-names.browser.cjs`. It picks a loop, lets
another tab reverse the list, repaints the card, and requires the picker to still name the chosen loop. Red on the
base on "the picker still names the loop that was chosen: it names First", green with the repair.

## Round 12822 - one video has one name in the panels and the export too

The lane's rule since round 10093 is that one video has one name: every path that prints a title asks `customName480`
first. Six rounds applied it - the rows and labels (10093), the text and JSON exports (11791, 11800), Copy list (11813),
the playlist search (12614), the all-playlists chips (12733) - and three paths in this seam still printed the stored
title.

Measured on the tip: two playlists holding videos the person had named "My lecture" and "Other lecture". The app's own
answer for the first is "My lecture" (`window.customName480`, the helper exposed at load for exactly this). The Compare
panel printed "Stored gym title" and "Stored hindi title", the Session run sheet printed "Stored gym title", and the
browser-bookmarks export wrote the stored title into its links. The card and every list called that video "My lecture"
while these three called it something else on the same screen.

The repair is the expression every other path uses - `customName480(x.id) || x.title || titleFor(x.id) || x.id` - in the
Compare panel's group builder, the run sheet's row name, and the bookmarks export's link text. No new T() keys.

The count, so the next path has a number to beat: the app now asks `customName480` in 74 places including its own
definition - 73 call sites, three of them added here. The rule kept being re-found by hand because nothing enforces it
at one place; the count is the closest thing to an enforcement this lane can leave behind, so a path that prints a
title without asking should be checked against it rather than against memory.

The guard is `tests/round12822-the-video-keeps-its-name-in-the-panels-and-the-export.browser.cjs`. It names a video, then
reads the name off the Compare panel, the run sheet and the captured bookmarks file, and requires each to be the name
the app itself reports. Red on the base on the Compare panel, green with the repair.

## Round 12856 - the announcements use the name the app uses

The rule from round 10093 - one video has one name, and every path that prints a title asks `customName480` first - was
applied to the lists, the exports, the panels and the copy. It was not applied to the announcements, which print a video
at the moment it starts: eight toast sites read the stored title straight off the row.

Measured on the tip: a queue row whose stored title is "Old later title" and whose name is "Later lecture". Pressing
Shuffle play announced "Shuffle play: Old later title", and the queue's Surprise me announced "Playing a random pick: Old
stored title". The rest of the app calls that video "Later lecture" on the same screen.

The eight sites, all reachable with a renamed video in hand because each names a video the person already holds and is
about to play: Shuffle play; Surprise! Playing (four sites, three of them different entry points that share the sentence);
Watch later; Next up from search; Playing a random pick. None is excluded - I looked for one that could not fire with a
renamed video and did not find it.

The repair is the same one expression in each: `customName480(id) || title || id`. No new T() keys.

The guard is `tests/round12856-the-announcements-use-the-name-the-app-uses.browser.cjs`. It renames a video that is in the
queue, presses Shuffle play and the queue's Surprise me, and reads the toast each time. Red on the base on
"Shuffle play: Old later title", green with the repair.

## Round 13338 - the playlists card offers the way to name one

This card's empty state was one icon and one sentence, and the sentence already names the fix: "No saved playlists yet.
Fill the queue, type a name above and tap Save." Measured on the tip with an empty library: #plList held exactly that
`<p class="lib-empty">` and no button, so a person was told three steps and given none of them.

The change is one surface: when there is no playlist at all, the empty state carries one chip, "Playlist name" - the
name box's own aria-label and the picker's own placeholder, already translated - which scrolls #plName into view and
puts the cursor in it. Nothing else moves: the sentence stays as it was, the row order, the find box and the "no playlist
matches this search" line above the list (round 5635) are untouched.

Why it is conditional: with a playlist saved the list has rows and there is no empty state at all; when the find box
hides every row, the card says which box did it in its own line and the fix there is the box, so a "Playlist name" chip
would name the wrong step. The chip is drawn only when `playlists.length` is 0.

Reading, before and after, on the same empty library: #plList goes from one child (the .lib-empty icon and sentence) to
two (.lib-empty plus a .lib-empty-acts row holding one button reading "Playlist name"), and pressing it leaves
document.activeElement at #plName. With one saved playlist the card has a row and no action row.

Guard: `tests/round13338-the-playlists-card-offers-the-way-to-name-one.browser.cjs`. Red on the base on "and offers the
one action that starts it", green with the repair.

## Round 13376 - the playlist cap names what it dropped, on both cuts

Two cuts in this card can drop whole playlists, and only one of them said anything.

Measured on the tip: savePlaylistsInner, when two tabs' saves collide and the merge holds more than 30, names a count -
"The playlist list keeps 30 at most - 2 playlists were left out of this save." - and the storage listener's own repair
(round 9318) merges and slices to 30 with no sentence at all. The silent one is worse: it runs when nobody is saving, so a
playlist can vanish while the person is doing something else.

The change: one helper names the playlists that went, in the shape the per-video memory sentence one card over already
uses - "{name} and {n} more" - and both cuts call it. The singular row is unchanged, so the sentence a person already
knows reads the same; the plural row gains a name. The two translation rows follow it, composed from the words already in
those rows, so nothing new enters hi or gu.

It says it once per distinct loss: the same set of playlists dropped again is the same news and is not repeated, and a
different set is said, because a loss a person has not been told about is one they cannot act on. The identity is the set
of names, not the session and not the write.

Reading, before and after: with 31 playlists in the store and one saved from the tab, the toast goes from "2 playlists
were left out of this save" to "S30 and 1 more were left out of the list"; a StorageEvent that carries 31 while this tab
holds none goes from saying nothing to "L31 was left out of the list", repeating the same event says nothing a second
time, and a different set says "M31 and 1 more were left out of the list".

The clause is "of the list", not "of this save", because the repair runs when another tab wrote and the person in front of
the screen did not save anything. One sentence that is true on both paths, rather than one that asks a person to work out
what another tab did.

Guard: `tests/round13376-the-playlist-cap-names-what-it-dropped.browser.cjs`. Red on the base on the listener case, which is
the silent cut, and on the named plural; green with the repair.

## Round 13393 - the favourites queue chip names the videos the cap kept out

One press on the favourites card's "Queue unwatched" chip adds every unwatched favourite to the queue and stops at the
50-video cap. The videos past the cap were dropped, and the card said only how many - a count tells a person the size of
the loss and not its shape, so the way to find out which ones did not go in was to scroll the two lists and compare.

The change is one path: the rows the cap keeps out are collected and the sentence names the first one and counts the rest,
using the app's own title rule (the custom name, then the row's title). One left out keeps the sentence the card already
had; more than one reads "{name} and {n} more left out - the queue holds 50 videos."

Reading, before and after, on a queue of 49 with three unwatched favourites: one video goes in and the line under the card
goes from "2 left out - the queue holds 50 videos." to "<the first title> and 1 more left out - the queue holds 50 videos."

The other list-to-list adders still count - the Watch later chips, the playlist adders and the shuffle fills - because each
carries a different row shape and the title rule has to be applied per path. This one proves the pattern for them.

Guard: `tests/round13393-the-favourites-queue-chip-names-what-it-kept-out.browser.cjs`. Red on the base on the named
sentence, green with the repair.

## Round 13784 - a playlist's video cap is one number, and every sentence reads it

A playlist holds 50 videos, and the number was typed by hand in six comparisons and in eight sentences: two "is full (50
videos).", four "A playlist holds up to 50 videos - the other", and two "/50" readouts on the card and in the popup. Moving
the cap meant finding all fourteen, and a sentence left behind would tell a person the wrong number while the code refused at
the right one - the same defect w3 found in the queue and Watch later caps, in the list that had not been converted.

The change is one declaration, `var PL_VID_CAP = 50;` beside the queue and Watch later caps, and every comparison and every
sentence reading it. The sentences are composed as the queue's already are - `T("is full (" + PL_VID_CAP + " videos).")` -
so the Hindi and Gujarati rows that carry 50 stay exactly as they are, and a moved cap falls back to English with the new
number rather than claiming the old one in three languages.

Reading, before and after: a playlist at the cap refuses with the same sentence, but the number in it now comes from the
declaration. Change `PL_VID_CAP` to 60 and the refusals, the readouts and the "holds up to" line all say 60 with no other
edit; leave a sentence on 50 and `tests/round13784-a-playlists-video-cap-is-one-number-and-every-sentence-reads-it.test.cjs`
goes red on it by name.

The pin that lists the five add paths moves with them and now also asserts the cap is declared once. Not converted, and
named here so the next round can take it: the truncating `.slice(0, 50)` paths, which cut a list to the cap rather than
compare against it, still carry the literal.

Guard: `tests/round13784-a-playlists-video-cap-is-one-number-and-every-sentence-reads-it.test.cjs` and the updated
`tests/pin-every-playlist-add-path-honours-the-fifty-cap.test.cjs`. Red on the base (no declaration, fourteen literals),
green with the repair.

## Round 13799 - the playlist cuts read the playlist cap, and the queue's cuts stay the queue's

13784 made a playlist's video cap one number for the comparisons and the sentences. The other half of the same defect was
the paths that cut a list DOWN to the cap: twelve of them still typed 50, in the save-as-playlist chips, the import, the
merge, the shuffle, the dedupe check and the load. A cap moved in the comparisons and left in the cuts would refuse at the
new number and then store the old one.

The change is those twelve cuts reading `PL_VID_CAP`. They were sorted before any was converted, because the 26 `slice(0,
50)` sites in the bundle are not one defect: nine cut the QUEUE (the load, the merge, the shuffle, the restore points) and
one cuts Watch later, and converting those with the playlist constant would change a queue cut silently. Those are named in
the guard as still reading 50, so a constant put on the wrong list fails on the list it was put on, and they are left for a
round that takes the queue's number.

Three sites could not be named from the code around them and are untouched, listed here rather than guessed: the share-link
payload cap (`items.slice(0, 50)` in `linkOf`), the calendar export's `p.list.slice(0, 50)`, and the cue rows
(`}).slice(0, 50)` before the name is trimmed to 80). Each is a cap, none is visibly a playlist's, and a wrong constant
here would lose a person's rows in an export nobody reads until they need it.

Guard: `tests/round13799-the-playlist-cuts-read-the-playlist-cap.test.cjs` - it names all twelve converted cuts, four queue
cuts that must still read 50, and the three unclassified ones that must not move.

## Round 13808 - a playlist loaded past its cap says what did not load

A playlist is trimmed to PL_VID_CAP when the device's copy is read: the load keeps the rows the validator accepts and
`slice(0, PL_VID_CAP)` the rest, with no counter. The library next door counts its own two cuts into
`window.__vpOverLoad9429` and the boot line names them in the library's line ("3 left out - the queue holds 50 videos.").
The playlist load said nothing, so a device holding a 53-video playlist opened with the card reading 50 videos and no
word about the three, and the next playlist save wrote the 50 back: the rows were gone and nothing had said so.

Reading, before and after, on a device with a 53-video playlist and a 3-video one: before, the card reads "Long one 50
videos" and the library line is empty; after, the line says "\"Long one\": A playlist holds up to 50 videos - the other 3
were left out." and the playlist that fits is not named. The device still holds all 53 until a playlist save rewrites it.

The sentence is the import path's own, composed from the same two keys, so there is no new translated row and a moved cap
moves the sentence with it.

Guard: `tests/round13808-a-playlist-loaded-past-its-cap-says-what-did-not-load.browser.cjs` - it seeds both playlists,
boots, and reads the card and the library line.

## Round 13834 - the add-to-queue chip names all three outcomes of a partial add

The "Add to queue" chip on the Favourites, Watch later and Recently watched cards adds what fits and stops at the queue's
cap. One press can end three ways at once - rows added, rows already queued, rows the cap kept out - and the chip answered
with one sentence for all of them: "Added to the queue: 4". A person reading that had to work out for themselves that two of
their favourites were already queued and two never went in.

Measured before, on a queue of 46 and six favourites of which two were already queued: the queue reaches 50 and the card
says "Added to the queue: 4" and nothing else. After: "Added to the queue: 4 - 2 were already in the queue, skipped - 2 left
out - the queue holds 50 videos."

The two clauses are the app's own rows - "1 was already in the queue, skipped" and "were already in the queue, skipped"
are what the link-add path already prints - and `queueLeftOut9414` is the cap sentence every other chip uses, so there is no
new translated row and a moved cap moves the sentence with it.

Guard: `tests/round13834-the-add-to-queue-chip-names-all-three-outcomes.browser.cjs` - it seeds the queue and the
favourites, presses the real chip, and reads the card's line and the queue length.

## A seeded row needs eleven characters, or the loader drops it silently (2026-12-24)

Two lanes lost data to the same rule this morning. A library row's id is a YouTube video id, eleven characters, and the
loader keeps only rows whose id passes `validItem`: anything else is filtered out at load and counted into the bad-rows
line, never shown. w19's probe seeded a library, read it back empty and concluded the list was broken; this lane's fixture
seeded six favourites of which two had twelve-character ids, so the two rows that were supposed to reach the queue cap never
arrived, and a guard that should have proved a cap loss passed while proving nothing.

The rule: a seeded fixture uses eleven-character ids, or ids the app itself would have written, and a probe that reads back
fewer rows than it seeded reads the bad-rows line before it concludes anything about the app. Here the count caught it, not
the text - the guard asserted the queue reached its cap and the sentence named the loss, and the missing rows made the
sentence empty.

Guard: `tests/round13845-a-seeded-row-needs-eleven-characters.test.cjs` - it reads this note and the index row that counts
its sections.

## Round 13865 - the queue-next chip names a full queue

A playlist's "Queue playlist next" chip lines the playlist up after the playing row. It counts two different refusals in one
number: rows already before or at the current video, and rows that did not fit because the queue was full. With a full
queue and a six-video playlist it answered "Already before or at the current video, or queue full: 6" - two causes, and a
number that does not say which.

Measured before, on a queue of 50 and a six-video playlist: the card says that sentence and the queue stays at 50. After: it
says "The queue is full at 50 videos. 6 left out - the queue holds 50 videos.", and a partial add names the full case
separately from the before case.

The two sentences are the app's own - the queue-full line is what the add chips already print, and `queueLeftOut9414` is the
cap sentence every other queue path uses - so no new translated row and a moved cap moves the words with it. The other two
chips on the card already answered a full queue plainly; only this one did not.

Guard: `tests/round13865-the-playlist-queue-chips-name-a-full-queue.browser.cjs`.

## Round 13896 - the add-to-playlist toast names a full playlist

The add-to-playlist popover's multi branch counted two different refusals in one number - rows the playlist already had,
and rows it could not take because it was at its cap - and printed "skipped (already there or full)". With a playlist at 50
and a three-video batch it answered `Added to "Mine": 0 videos added, 3 skipped (already there or full)`, so the person
reading it could not tell a duplicate from the cap.

Measured before: that toast, with the playlist still at 50. After: `Added to "Mine": 0 videos added · A playlist holds up to
50 videos - the other 3 were left out.` The duplicate count keeps its own clause, so a mixed batch says both.

The cap sentence is the import path's own, composed from the same two keys, so no new translated row and a moved cap moves
the words with it. This is the same shape 13865 fixed on the queue's next chip: one sentence that named two causes.

Guard: `tests/round13896-the-playlist-add-names-a-full-playlist.browser.cjs`.

## Round 13905 - a mixed batch names each outcome

13896 gave the cap its own clause and left the duplicate clause saying "skipped (already there or full)". In a mixed batch that
clause is the one that lies: the toast already names the cap separately, so the words "or full" offer a cause that has been
accounted for. Measured on main after 13896, with a playlist at 48 and a four-video batch (one duplicate, three new):
`Added to "Mine": 2 videos added, 1 skipped (already there or full) · A playlist holds up to 50 videos - the other 1 was left out.`

After: `Added to "Mine": 2 videos added, 1 was already here · A playlist holds up to 50 videos - the other 1 was left out.`

The duplicate words are a row the app already ships for the restore-point path - `1 was already here` and `{n} were already
here` - so there is no new translated row and nothing is split at a conjunction to make a fragment.

Guard: `tests/round13905-the-mixed-batch-says-each-outcome.browser.cjs`, which drives the real popover and names all three
outcomes.

## Round 13916 - an empty playlist's queue chips say it is empty

An empty playlist's three queue chips answered from their own pools instead of from the playlist. With nothing in it they
said: "Everything in this playlist is watched or already queued." (the unwatched chip - a claim about videos that do not
exist), "No videos in this playlist rated 4 or 5 stars to add." (the top rated chip - true but about a different question),
and "Already before or at the current video, or queue full: 0" (the next chip - two causes, neither of them possible, and a
zero). The card already has the right sentence for this state, `No videos in this playlist yet.`, which its play path uses.

Measured before: those three lines, with an empty playlist and an empty queue. After: all three say "No videos in this
playlist yet.", and nothing reaches the queue.

The guard drives the three real chips on an empty playlist and refuses any answer that claims something cannot be true -
watched-or-queued, or a two-cause sentence - so a future chip that forgets the empty state is caught the same way.

Guard: `tests/round13916-an-empty-playlists-queue-chips-say-it-is-empty.browser.cjs`.

## Round 13936 - parking a playlist into Watch later names which reason kept a row out

The playlist card's "To Watch later" chip skips rows the list already holds and stops at the 50-row cap. When it parked
nothing it answered both reasons with one sentence - "Those videos are already in Watch later (or the list is full at 50)." -
so a list holding 2 of 50 videos was told it might be full, and a full list never said how many rows the cap kept out.

Measured before, on the built page: a playlist whose two videos were both already parked into a list of 2, and the same
playlist against a full list of 50. The first named a full list that was not full; the second named no count at all.

Now the chip counts both reasons - the rows already parked, and the rows the cap kept out - and says the true one, or both
with their counts: "Everything in this playlist is already in Watch later." when the list has room, "2 left out - Watch
later is full at 50." when the cap is the reason, and "1 already in Watch later, 1 left out - Watch later is full at 50."
when both are. The dead two-cause row is gone from the string table so it cannot be reused. Its queue twin, "Those videos
are already in the queue (or the queue is full at 50).", is already unreferenced and can go the same way in a later round.

Guard: `tests/round13936-playlist-to-watch-later-names-which-reason-kept-a-row-out.browser.cjs` drives the real chip in
all three states and refuses any answer that names a reason that is not true there, or that drops one of the counts.

## Round 13986 (w12) - a rename is one playlist, and a row another tab deleted stays deleted

The playlists store is one array written whole, and round 7473 gave it a three-way merge against the copy the tab last saw.
That merge keys a playlist by its name, so a rename arrived as two separate events - the old name gone, the new name come -
and it read the baseline diff in one direction only. Three cases, measured on the merge itself before building
(`measure-rename-merge.cjs`, the merge sliced out of the page's own bundle and driven directly):

- the other tab renamed a playlist this tab still holds under its old name -> `Mix:a | Mix2:a`. One playlist came back as
  two, and the old name was resurrected on the next save.
- this tab renamed while the other tab added a video to that playlist -> `Mix2:a`. The rename wrote only the videos this tab
  knew; the other tab's video was gone.
- the other tab deleted a row, this tab was stale and added one -> `Mix:axy`. The deleted row came back as a ghost.

The merge now pairs a rename first: a base playlist whose name is missing from one side, and a name that side has and the
base does not, sharing at least one video, are one playlist. The new name wins and the videos merge by the rule the round
already had, which carries what the other tab added. A playlist made beside another shares no video with the old name, so it
is still a new playlist and never read as a rename. And the baseline diff now runs both ways: a row the baseline had that the
store has dropped was deleted elsewhere, and it is not written back.

Both paths use the same merge - the save (`savePlaylistsInner`) and the storage listener - so the fix covers the tab that
saves and the tab that follows.

Guard: `tests/round13986-a-rename-is-one-playlist-and-a-deleted-row-stays-deleted.test.cjs` drives the merge in six states,
three of which fail on the base bundle by name: the rename seen from either side, and the deleted row coming back. The other
three hold the behaviour round 7473 established, so the fix cannot buy one case with another.

## Round 14013 (w12) - a playlist deleted in one tab stays deleted in the other

Round 13986 fixed what a stale tab writes; this is what it does with a delete it never saw. The playlists merge keeps a
playlist when the store does not have it, because round 7473's rule reads removals off this tab's own baseline diff and never
off a playlist being absent - the rule exists so a stale copy is not mistaken for a delete. The other direction was open.

Measured with two real tabs before building (`measure-open-item.cjs`): playlist Mix on screen in both, the second tab with its
More menu open. The first tab deleted it - one write, `[]`. A beat later the second tab still showed Mix, and its own read of
`vp-playlists.v1` was `["Mix"]` again: it had written the deleted playlist back, so the delete was lost in both tabs and would
have come back on the next reload. That is worse than a stale screen: the person deleted something and the app undid it.

The merge now drops a playlist the baseline holds, the store does not, and this tab is writing - deleted somewhere else, and
that decision is the later one. It drops it whether or not this tab renamed or edited it, so a rename cannot outrun a delete.
Two things the rule deliberately does not touch: a playlist this tab made is not in the baseline, so it is never dropped; and
a playlist the store still has is merged exactly as before, including the videos the other tab added (13986) and the renames
(13986).

Guards: `tests/round14013-a-playlist-deleted-in-one-tab-stays-deleted.test.cjs` drives the merge in six states - the delete
alone, the delete against a rename, one of two deleted, a playlist made here, the carried-in video, and both tabs' videos in
one playlist - and is red on the base bundle by name on the first two. `tests/round14013-a-playlist-deleted-in-one-tab-leaves-the-other.browser.cjs`
does it with two real tabs: the row leaves the other tab's screen, the store stays empty, and it is still empty a moment later.

## Round 14032 (w12) - a rename on a row deleted in another tab says so

Round 14013 stopped a deleted playlist coming back. This is the prompt that was open on a row while it happened. Measured with
two real tabs before building (`measure-typed-text.cjs`, the app's own prompt, not a stub):

- the prompt opened on a queue row and the person half-typed a name;
- the other tab deleted that row: the prompt stayed open, the text stayed, focus stayed - that part is honest;
- the person pressed OK: the prompt closed, nothing was saved, and nothing was said.

So the typed text is not lost, the write path is clean, and the person is left with a name that vanished. The app's own words
for this family are "This link was removed from the queue. The player still holds it." and "This collection changed or was
removed elsewhere. Your draft was kept." The new sentence follows that shape: "That video was removed in another tab. Your
name was not saved." - English in the page, Hindi and Gujarati in the same row of the translation table, because a sentence
fixed only in English leaves the other two readers with the silence.

The sentence first sat behind the Low-end offer, and that is the second thing this round found. `toast()` does not jump the
line: a note of another kind waits its turn, and the Low-end offer holds the toast line for six to twelve seconds - the browser
guard measured the sentence queued behind it while the person who pressed Save saw nothing. It now takes the line at once with
`{ now: true }`, which is the rule round 9062 already set for a note that answers something the person just picked, and the
guard waits for the sentence rather than sampling one instant, so a queued note would still be caught.

The check reads the store rather than this tab's copy, because the store is where the other tab's delete landed: the row is in
the queue, favourites, Watch later, history, or a playlist. A row that was never in any of them when the prompt opened is not
this case and is not affected.

A note on how this round got here, so the ledger reads straight: its first landing opened PR #6198, the merge was refused
because main had moved, land.py re-applied the round on the new main and committed a complete tree under a relinked bundle
name, and then refused that commit because the name was not the one the pre-move plan listed. #6198 is closed unmerged -
mergeability never settled after three resumes - and 14032 is re-landed fresh on current main. The retry-path check that
produced the false refusal is w4's, in land.py, not this round's.

Guards: `tests/round14032-the-rename-prompt-says-the-row-was-removed.test.cjs` asserts the sentence in all three columns and
that the prompt reads the row before it opens, and `tests/round14032-a-rename-on-a-row-deleted-elsewhere-says-so.browser.cjs`
drives the real prompt across two real tabs - red on the base with "the prompt closed without saying the row was gone".
