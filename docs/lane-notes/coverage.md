# Hindi and Gujarati coverage

How complete the two translations are, measured rather than assumed; the mechanism that left five labels English on a Hindi
phone; and the way to measure this again.

At the tip this was measured on (2026-12-21, 1433483d) the surface is **complete in both directions**: not one string is
translated in Hindi and left English in Gujarati, or the other way round. That was checked over all 4,190 `T()` keys and all
4,887 rendered strings - text nodes, `aria-label`, `title`, `placeholder` and `alt` - by rendering en, hi and gu and comparing
the three. Read that as a measurement with a date on it, not as a guarantee: re-run the steps at the end rather than trusting
this sentence, because a new label added tomorrow is English in both until someone gives it rows.

## What is translated, measured by rendering (2026-12-21)

The app translates two ways: `T()` at the point a string is written, and the `I18N` table that `applyLang` re-applies on every
language pass. Counting `T()` keys that had no `TR_MSG` row said 179 keys were untranslated, and that number was wrong twice
over. Translations arrive in a language pack that `Object.assign`s into `TR_MSG` at load, so a key with no inline row is not a
missing translation. And reading keys out of the source text without decoding their `\uXXXX` escapes compares an escape against
a real key, so every emoji-prefixed label looked untranslated.

Measured by rendering instead - boot in en, hi and gu, wait for the pack to land, and compare what `T()` returns - there are
4,190 keys and four untranslated: `...`, `<1%`, `BPM` and `YouTube`. The same pass answers the other question, which is the one
that matters more to a reader: keys where Hindi is translated and Gujarati falls back to English, 0; the reverse, 0. A rendered diff of every text node and every aria-label,
title and placeholder found 1,855 strings on the first screen, sixteen English in all three, and those sixteen are the app's
own name, PiP, three storage key names (`vp-prefs.v1`, `vp-tips.v1`, `vp-tour.v1`) and example placeholders such as `5:20` and
`https://site.com/video-link`. With the collapsed panels opened as well, 47 strings stayed English; after removing key names
(Ctrl+V, Page Up, Esc), units (12 kHz, -1 dBFS, 24 fps), formats (WebM, PNG) and the preset name Nightcore, five real
sentences were left. One-sided holes in the same diff: 0 in each direction, over 4,887 strings in en, 4,890 in hi and 4,894 in
gu. A raw count reads 209 English-in-both until the `<style>` and `<script>` bodies are dropped - a leaf-text walk collects
them, and they are code, not words a person reads.

## The five labels, and the mechanism that kept them English (2026-12-21)

"Clean link", "Loading video...", "Welcome back", "Pick up where you left off" and "Play next in queue" all already had rows in
`TR_MSG` with both translations. What was missing was the pass that applies them, and the mechanism is worth naming because it
is easy to re-introduce: the app's own repaint hook, `window.__relang`, fires on a language **change**. On a phone whose saved
language is already Hindi, boot applies that language once, before the pack has landed, and no change follows - so a label
painted by that early pass stays English until the person switches language by hand. Four of the five are painted that way
(`paint296` for the greeting and its resume button, `paintSkip541` for the queue chip, and the loading skeleton). The fifth,
`#cleanLinkBtn`, is static HTML in `index.html` with no `T()` call at all.

They go in the `I18N` table, which `applyLang` re-applies on every pass, with their Gujarati rows in `I18N_GU`. A label that
must repaint after the pack lands belongs there rather than in a one-off `__relang` push.

Measured and deliberately not changed here:

- The placeholder example `0:00 Intro / 1:23 Chorus` is English on a Hindi phone. It is an example of chapter syntax rather than
  a label, so it wants its own small round rather than a fold-in.
- `#playerYtBtn`, the Now playing card's "Open on YouTube" chip on a permanent error, holds English in the DOM on a Hindi
  phone, but it is not the same fault as the five: its show path sets the text through `T()` every time it is shown
  (`showPlayerYt`), and a `__relang` hook repaints it while it is visible, so it corrects itself whenever it appears. The only
  window where a person could see it English is a permanent error landing between boot and the pack. No row, no round: the
  app already repaints this one.

## How to measure this again

1. Boot the app three times - en, hi, gu - by writing the saved language into `localStorage['vp-prefs.v1'].lang` and reloading.
   The pack arrives asynchronously, so wait for it: `T('Pause') !== 'Pause'` is the signal, not a fixed delay.
2. For the `T()` surface, compare what `T()` returns for every key in all three languages, and sort both ways: English in
   both, and English in one only. The second is the worse defect - a Gujarati reader seeing English where the Hindi reader does
   not - and a check that only looks for "English in both" misses it. Do not compare source text against `TR_MSG` - see the 179
   mistake above.
3. For the surface that never goes through `T()`, diff the rendered DOM: every text node, plus every `aria-label`, `title` and
   `placeholder`, in all three languages. Open the collapsed panels first, or the diff only covers the first screen.
4. Sort what is left into deliberate and real before touching anything: key names a person types, units, formats, product and
   preset names are deliberate. What remains is sentences.
5. Prove a fix by rendering, not by reading: assert that the key has a row in both languages, that the rendered string differs
   from English in hi and gu, and that the English rendering is unchanged. Red before, green after.

**For the next lane: the prep's delete line.** A bundle round's prep names the bundle it replaces, and that name has to come
from the base - `git ls-tree <base>` - never from the tree the prep is about to change. A prep that reads the tree names the
bundle it has just relinked, so on its second run it plans to delete the round's own output; and land.py runs the prep again
under its lock, so the gate would pass and the landing would destroy what it had just committed. Measured here: the first
version of this round's prep read the tree and did exactly that, and the only reason it was caught is that the prep was run
three times and the delete line compared. Everything a prep does has to survive that: the language rows, the relink, the note.
Run it three times, not two, and read the delete line every time.

**Devanagari, for the next lane writing Hindi by hand.** U+095E (precomposed फ़) followed by U+093C (nukta) is what a
Devanagari keyboard emits for फ़, and it is the exact sequence round8806-no-invalid-devanagari-nukta refuses: the letter
already carries the mark, so the second one is a doubled nukta a reader sees as a fault. Write U+092B U+093C (फ followed by
the nukta) instead. Measured here: the first version of this round's "Clean link" row used the keyboard sequence, passed
node --check, and was caught by that guard in the landing sample rather than by anyone reading it - which is the guard
working exactly as intended.

## The chapter example in the paste box (2026-12-21)

The box that takes a pasted chapter list showed its example in English in all three languages: `0:00 Intro` / `1:23 Chorus`
on a Hindi phone and on a Gujarati one. The box's own `aria-label` had been translated for a long time - its row is in the
`I18N` table - but the example inside it was in no table at all, so it stayed English wherever the page went.

The app already has the right home for this: `I18N_PH`, the placeholder table, painted on every language pass by
`pick(row, I18N_GU_PH)` - Hindi from `row[2]`, Gujarati from `I18N_GU_PH[selector]`, English from `row[1]`. One row fixes
both languages and repaints whenever the language is applied, which is the property the five labels in the section above
needed and did not have.

The words are the app's own where it has them: `इंट्रो` is what its "Skip intro" row already says, and `ઇન્ટ્રો` likewise;
`कोरस` / `કોરસ` for chorus is new, and is the ordinary word rather than a coined one. The example keeps its shape - the same
two timestamps, one chapter per line - and that half is proved, not assumed: the guard pastes the translated example into
the box on a fake player with a 300-second duration and reads two chapters out of the store at 0 and 83 seconds, so a
translation that no longer parses would fail rather than pass quietly.

**One trap for the next lane, measured the hard way.** The last row of `I18N_PH` carries no trailing comma. A row appended
after it without one makes the two a single member access - `["#dlTo", "end", "अंत"]["#markPasteText", ...]` - which is valid
JavaScript, passes `node --check`, and leaves the table broken: the page throws "Cannot read properties of undefined (reading
'0')" on load and never boots. The same is true of the other tables written this way (`I18N`, `I18N_ARIA`, `I18N_HTML`).
Add the comma before you add the row, and boot the page once with the change applied before you trust a green syntax check.

**And the same lesson about the prep itself.** This round's prep names the bundle it replaces from `git ls-tree <base>`,
never from the tree it is about to change: a prep that reads the tree names the bundle it has just relinked, so its second run
plans to delete the round's own output - and land.py runs the prep again under its lock. Run a prep three times and read the
delete line each time.

**And re-running the prep is the point, not a hazard.** land.py re-runs the prep inside its lock, and that is safe - it is
what lets a round derive its version from the base it actually merged onto rather than the one it rehearsed against. The
rule is that the prep must be DETERMINISTIC on the base it is given: reset to origin/main, apply the same edits, regenerate
the patch module, read the version from the base just read. What killed 13175's first finish was not a re-run but a prep
edited between the gate and the finish, so the second run built a different tree and the hash the gate approved no longer
matched. Change the prep only before you gate, never between the gate and the finish.
## Round 13873 (w9): a guard that drives a first-visit state goes stale when a new surface lands in front

`tests/round3330-toast-above-a2hs.browser.cjs` was red on main and the app was not. It loads `?a2hs=1` on a fresh profile
and waits for the add-to-home sheet. Since round 8789 and 9221 a first visit has two surfaces in front of that sheet - the
language picker, then the welcome tour - so the sheet correctly waits for them and the guard timed out at a card that was
behaving exactly as designed. The deferral is the feature (the sheet comes up when the tour closes, and a 60-wait cap
reveals it even if nothing does), so the fix is in the guard, not the app.

The rule: a guard that asserts about a surface must drive the state in which that surface is the one being measured. Seed
the returning-visitor flags (`vp-tour.v1`, and the pref the language picker reads) rather than a fresh profile, and write
in the guard which state it drives and why, so the next overlay does not silently turn it red again. This one still
catches what it was written for: with the `body:has(#a2hs.show) #vpToast` rule removed it fails on the geometry line.

## Round 13873 (w9): waitForFunction's second argument is the arg, not the options - and 994 calls in the fleet put options there

`page.waitForFunction(fn, arg, options)`. The guard above passed `{ timeout: 6000 }` as the second argument, so the
timeout it asked for was silently the 30 s default and the function received an object it never read. The red then read as
a slow hang rather than a fast one, which is how a stale premise can look like a broken app.

This is not one guard's mistake: a scan of the tree on 2026-12-24 found 994 `waitForFunction` calls in 926 test files
passing an options object in the arg slot, e.g. `p.waitForFunction(() => ..., { timeout: 9000 })`. Each of them waits 30 s
where it meant to wait its own number. The shape that works is `p.waitForFunction(() => ..., null, { timeout: 9000 })`, and
a guard that wants the default can drop the second argument entirely. Worth a fleet-wide sweep of its own; a guard whose
timeout is a lie still passes when the condition is true, so nothing else will report it.
## Round 13898 (w9): a guard phase that measures nothing is a failure, not a pass - and the chip that "grew" was two rows by design

`tests/round13546-a-moment-name-is-not-shortened-on-the-way-in.browser.cjs` was red on main for two different reasons, and
neither of them was the app.

The first was the measurement. The library chip is two rows on purpose: a title row (icon, video title with its own
ellipsis, the time and count) and a `<bdi>` holding the moment's name on its own line with its own ellipsis. The guard
counted the *chip's* text rows, read that design as "the chip grew past one line", and called it a regression. It now
counts the rows of the element that holds the name, which is the promise the guard was written for.

The second was worse and is the general lesson: the right-to-left half measured chips at 0 px wide and 0 px tall and
passed, because a chip inside a collapsed section has no box and the guard never checked that it had one. A phase that
lays out nothing proves nothing. Every chip that is measured now has to be laid out, both lists have to be among the
measured ones, and a state where no chip is on screen at all is a named problem line rather than a quiet pass.

The flakiness underneath both was the page: without a player the moments card renders on the browser's schedule, and one
context in six never painted the chip at all. The guard installs the fake player now, so "a video is open" is
deterministic and all six contexts measure in about 45 seconds.

Proof the guard still bites: with the name shortened to twenty characters on the way into the chip it fails on "the chip
paints ... of a 67-character name", and the tree's bundle md5 is identical before and after that mutation.

## Round 13902 (w9): the note is lifted only for a control it can see - the strip is the visible strip, and the lift is recomputed when the keyboard moves

`tests/round3332-toast-above-keyboard.browser.cjs` was red on main from 2026-12-18 (round 11617) until this round, and the
number in its failure line was the whole story: "without a keyboard the toast is back at the bottom edge ({"bottom":461})"
in an 844 px viewport. Bisected: green at 7c3e58560e, red at a473b0c6e1, the merge of 11617.

Round 11617 gave the note a lift for a control standing in its strip - the Load video button a boot note's tap was landing
on at 320x568. It measured the strip against `window.innerHeight`, the layout viewport, which does not shrink when the
keyboard opens. On 390x844 with a 420 px keyboard Load video sits at y 487, behind the keyboard, and the note was lifted
365 px for it: to y -16, its top cut off the screen. The old guard asked only "is it above the keyboard", so that state
passed while nobody could see the note's top.

The lift was also written once and never revisited: `--vp-cap-h` was set when a note was composed or its show class
flipped, and the keyboard's own owner (`kbFit7541` in app-1) never re-ran it. The same note kept its 365 px lift after the
keyboard closed, with Load video 219 px below its strip.

Two changes, and neither touches the lift's arithmetic or the note-room ceiling: the strip is measured against the visible
viewport (`vh - __vpKbPx7541`), so a control the keyboard covers is not counted, and a visualViewport resize or scroll
that changes the keyboard height re-runs the same function, so the measurement is the one in force. That is why 11617's
own promise still holds where the button really does stand in the strip.

The new guard measures three states and states the premise of each: keyboard open (the note is wholly on screen, above the
keyboard, with Load video behind it), keyboard closed with the same note still up (back at the bottom edge), and 320x568
with the button in the strip (still clear of it). Red-first: on the unfixed tree the first phase fails on "top -16".

## Round 13924 (w9): a note that carries the show class can still paint nothing

`tests/round9273-the-note-never-sits-on-the-caption-bar.browser.cjs` failed on main with "the note really did move (18px)",
and the app was right. The harness runs the round twice; its coarse-pointer pass boots with the app's landing stage up
(`html.vp-land-on vp-land-lp`), and index.html:14143 hides every note in that state with
`html.vp-land-on #vpToast{display:none!important}`. `#vpToast` therefore kept its `show` class with `display:none` and a
0x0 box, and a 0x0 box passes both the overlap test and "top >= 0" in this file: four viewports and the 200% font phase
were "clear" of a bar they had never been near.

The guard ends the stage through the app's own exit chip (`#landExit7578`), before it scrolls the frame into view, because
the stage's `leave()` restores the scroll position it saved; and every phase now requires the note to be painted before it
asserts anything about where the note is.

a phase that paints nothing measures nothing; a 0x0 box passes every overlap test.
## Round 13877 (w9): 994 waitForFunction calls had their timeout in the arg slot, and none of those numbers ever applied

`page.waitForFunction(fn, arg, options)`: the second argument is the value the function receives, not its options. 994
calls in 926 test files passed `{ timeout: N }` there instead of third, so every one of them waited the 30 s default and
handed the function an object it never read. The sweep puts a null in the arg slot and leaves the object where it applies;
the shape is `waitForFunction(fn, null, { timeout: 9000 })`, and a call that wants the default needs no second argument at
all. All 994 were the same two shapes - `{timeout:N}` 836 times, `{ timeout: N }` 158 times - with `timeout` the only key,
so there was no call where the object was really the argument.

The payoff, measured rather than assumed: a `waitForFunction` whose condition never comes true, asked for 5 s, took
30,004 ms in the arg slot and 5,002 ms with the options third. A guard whose condition does come true exits as soon as it
holds, so nothing is saved on the greens. The saving is on the reds: a guard that meant to give up in five seconds hung for
thirty, and every lane watching a gate waited that extra 25 s per failing guard. Small on any single run, and it is the
difference between a red that reads as a slow hang and one that reports its own number.

The guard is an inventory: `tests/round13877-every-waitforfunction-passes-its-options-third.test.cjs` reads every test file
and fails by file and line on the old shape. It reads 13,542 calls across the tree and finds none.

## A kill is not a red

- A guard killed at its budget has not been measured, so its kill is not evidence that the base is red. `land.py`
  already says this; read it that way when a landing reports it.
- A guard that declares no budget is measured against a default nobody chose for it. Before calling it red, give it a
  measured `GUARD-BUDGET` with `scripts/guard-budget.py`, or cut the case so it fits - never trim a wait to fit a number.
- Measure a browser guard **under the load it dies under**. They die in the pool, not alone: round 11246 passes in
  26.4 s on its own and is killed at 60 s in a sample, and round 13601 measured three at once at 82.2 s where one takes
  11.4 s. A budget for the solo number is a budget for a run nobody makes.
- That tool could not measure a harness guard until round 13938: it ran guards with `cwd=tests`, and the round538
  harness refuses a tree with no `index.html`. Every guard in this family is measured from the tree now.

## Keep the output

A guard run whose output went to /dev/null is not a measurement. On 2026-12-24 a census of nine browser guards ran
three at a time with stdout discarded; one came back exit 1 in 106 s and was written down as red. Re-run twice with
its output kept, the same guard passed both times - 39.6 s alone, 105.1 s under the same three-way load, the same
PASS line - so the census had recorded a kill as a red.

- A non-zero exit with no output is not evidence. Keep the tail, or do not report the run.
- A guard that needs 105 s under load needs a budget above it: that one declares 120 s now.

## Round 13966 (w9): a read the browser refused is not an empty store

w3 found the shape in the shelf (a refused read answered `{}`, the card said "No suggestions yet"). Measured here at
390x844 with `Storage.prototype.getItem` throwing `SecurityError` for one key at a time: `vp-marks.v1` refused still
painted "No moments saved for this video yet."; `vp-notes.v1` and `vp-lyrics.v1` refused left an empty box with "0 / 600"
and "0 / 4000" and no word about the refusal. The notes, moments and lyrics readers now record the refusal where they
read and paint the export path's own sentence instead of the empty-state sentence; an empty store still says it is empty,
and a corrupt store keeps its own notice.

a phase that paints nothing measures nothing - and a card that answers "nothing saved" to a read it never got is the
same lie one step earlier.

## Round 14010 (w9): the backup names the store it could not read

The export line counts what it carried: "Moments included: 1. Notes included: 1. Lyrics included: 1." Round 11327 put the
unreadable-store counter in the loop over `VP_RAW_KEYS`, but the moments, notes and lyrics stores are written from
in-memory maps whose loaders sit outside that loop, so a refused read of one was dropped from the file while the line
still said "Backup saved". Measured on `0ef0c57269` at 390x844, clicking `#libExport`: the normal line carried all three;
`vp-notes.v1` refused lost "Notes included" and said nothing about a refusal; `vp-marks.v1` and `vp-lyrics.v1` refused lost
their own phrase the same way. The three refusals now increment the same counter before `data.unreadable` is set, so the
line prints the sentence the app already owns ("1 saved store could not be read and is not in this file.") and still names
the stores that did read.

a backup that drops a store and still says "Backup saved" is the lie that costs the most: the person reads it as a
complete copy and deletes the old one.

## Round 14028 (w9): a restore that could not write a store says so

Round 14010 closed the export side: the backup names a store it could not read. The import side had the same hole one
step later. The notes and moments merges roll a refused save back so the result line cannot count rows that never landed
(rounds 10013 and 10413), but they rolled it back in silence. Measured on `031ff059` at 390x844, importing a backup that
carried a note, a moment and a lyric line, with one store's `localStorage.setItem` throwing `SecurityError`:

- `vp-notes.v1` refused -> "Imported 0 queued, 0 favourites and 0 playlists. Moments restored: 1." and the note was gone
- `vp-marks.v1` refused -> "Imported 0 queued, 0 favourites and 0 playlists. Notes restored: 1." and the moment was gone

A person restoring on a new phone reads that as "this backup had no notes". Both rollbacks now count into a refused-store
counter, and the line prints the sentence round 11290 already uses for a store the browser refused to write.

a restore line that silently omits a store is read as a backup that never held it.

## Round 14039 (w9): the restore does not count lyrics the browser refused to store

Round 14028 taught the import to name a notes or moments write the browser refused. The lyrics merge had the same rollback
and it could not fire: its verdict is `lyricsSave()`, which calls `vpMergeSave467`, and that helper catches the refused
write and returns the value the store already held (round 9324), so the call returns true over a store that refused.
Measured on `84872a75` at 390x844, importing a backup that carried one lyric line with `vp-lyrics.v1` refusing:
"Imported 0 queued, 0 favourites and 0 playlists. One more kind of saved data restored." over an empty store.

`window.__vpLyricsHeld14039` reads the store back and answers whether every row the map holds is on the device; the import
rolls back and counts the refusal when it is not, so the line says the browser refused the save and the kind is not
counted. The judgement sits outside the import block on purpose: round 13807 runs that block in a `vm` with no
`localStorage` and no `window`, so a read-back written inside it turned that guard red - the landing refused it, and the
helper plus the `typeof window` guard is the shape that keeps both true.

a helper that answers with the stored value rather than throwing is right for the store and wrong for every caller that
reads a verdict from it.

## Round 14065 (w9): the refused-store sentence is said once

Two counters answer the same file - `rawRefused11288` (round 11290, the raw-key stores) and `impStoreRefused14028` (the
notes and moments) - and each had its own copy of the same 200-character sentence. Measured on `44ade791` at 390x844,
importing a backup that carried a note and a raw-key store with `vp-favsort.v1` and `vp-notes.v1` both refusing: the
sentence printed, then the same sentence again, in one line.

The counters stay separate, because each still says which stores refused; the sentence is said once.

two counters, one sentence: a line that repeats itself reads as two problems, and the person stops reading.

## Round 14084 (w9): the Search box opens on a first visit

The palette refuses to open while any element with `aria-modal=true` is visible, a rule written for a closed saved-frame
dialog left in the DOM. The language card on a first visit (`#lp360`) is an inline div that carries `aria-modal`, sits
below the fold, and stays on the page until a language is picked - so on a first visit the Search chip did nothing at
all. Measured at 390x844: `#palBtn` clicked, focus stayed on the button and `#vpPal` never appeared; unmark the card and
the palette opened at once.

Only an open `dialog` blocks Search now, which is what the line meant. A modal claim on an element that is not a dialog
is not a modal.

a finder nobody can open is not a finder.

## Round 14104 (w9): the finder reaches the two offline chips

Round 9164 named `#offlineFixNow342` and `#offlineStaleDismiss13266` as controls the feature finder cannot reach. Neither
was in the palette's catalogue. Both are chips the offline card shows only when it has something to say - an incomplete
copy, an old copy - so a row that scrolls to them would land on nothing.

Each now has a palette row, and the finder's own hidden-destination answer speaks in that chip's words: "This chip appears
when a check finds the saved copy incomplete - it opens the repair and starts it." and "This chip appears when the check
says this copy is old - it silences that offer for this build." Hindi and Gujarati rows are in with them.

a row that scrolls to a control nobody can see is a promise the page cannot keep; the finder already had the honest shape.

## Round 14157 (w9): the 421-circuit guard declares a budget and selects the picker the app fills

`tests/round421-circuit.browser.cjs` selected the picker option by the value `'0'` (and `'1'`), which round 12811 had
replaced with `"lp:" + name + NUL + a + NUL + b`, so it threw TimeoutError "did not find some options" after the whole
default and could not pass at any budget. Round 13246 fixed the `-end` sibling of the same family and left this one.
Now: the two seeded loops by position, and `GUARD-BUDGET: 150 s` measured 35.6 s alone and 74.2 s loaded on a one-CPU
box.

## Round 14161 (w9): the calendar plan line says there is nothing to schedule

`#calInfo` counted an empty list (`0 videos - Blocks out 1 hr 0 min - ...`) while the Save button refused the same list
with "Nothing in that list to schedule." The line now shows that sentence on both sources, and the guard asserts the line
and the refusal are the same words.

## Round 14177 (w9): the moments and notes time seam, measured

Marker follows the player's reported time (42 -> `[0:42]`, 60 -> `[1:00]`, 5 -> `[0:06]`), matches `vp-notes.v1`, and
survives a reload with the video loaded again; a moment stored at t=4 seeks to 4 from 100 s. The app advances `curTime`
between `infoDelivery` reports, so a stale report lets a marker name a second the player never reported - the harness's gap,
not the app's. Lyrics line-timing: **not measured** (no fixture carries timed lyrics, `#lyricsBox` empty for the loadable
video).

## Round 14202 (w9): the bin's three promises, pinned

`tests/round14202-the-bin-keeps-its-three-promises.browser.cjs` drives what the recently removed bin promises and nothing
drove before: a 31-day-old removal is dropped at load with "The recently removed list keeps 30 days - the oldest item was
dropped.", a 29-day-old one stays and says "1 day left", a removal made today says "30 days left"; Restore puts a
favourites removal back into favs and not into Watch later, and takes the row out of the bin; and the button's count equals
the rows, 20 of 21 with the oldest gone beside the cap sentence. Red first: removing the load's age filter makes the
31-day row survive (FAIL "the button reads Recently removed (4)"), and restoring into Watch later always fails both the
favs and the later check.

## Round 14281 (w9): a note set aside for an answer comes back, and the guard reads the toast's live region where it lives

`tests/round10045-a-key-press-confirmation-preempts-a-passive-note.browser.cjs` was red on the base for two reasons. Its
live-region assertion read `aria-live`/`role` off `#vpToast`, and round 14030 moved the region into a span inside the toast
(`.vp-toast-text3391`), so it measured `null/null`; the guard reads the span now and asserts the host is not a region and no
button sits inside it.

Behind that sat a real defect: the set-aside path held the toast's live nodes, and a later paint writes its words into the
same span, so the restore ran on the next note's words. Measured with the stale assertion repaired: the answer took the line
in 657 ms, two badge notes followed, and "A passive note that is holding the line." was never read again - the restore
requeued "Badge unlocked: First watch" instead. The words are captured when the note is set aside and put back at the front
of the queue, and the guard now passes: `["Added to favourites: Stub video","🏆 Badge unlocked: First watch","A passive note
that is holding the line."]`.

## Round 14338 (w9): an offer note is not read back without its chip

Round 14281 made the note an answer cuts come back, and that exposed this: an offer note (Low-end mode, battery saver, Data
saver - a sentence plus a "Turn on" chip classed `vp-offer`) came back as the sentence alone. Measured on 98d1fb14: seen
`["Added to favourites: Stub video","🏆 Badge unlocked: First watch","This phone may run smoother in Low-end mode (lighter
effects).Turn on"]` with no chip on the last line, while the chip's `_displaced` had already handed the offer back. An offer
note is not restored now - the hand-back is what brings it back with its chip - and a note restored onto a free line paints
its captured words when the held nodes were repainted while it was set aside. Guard: the offer sentence never comes back
with `chip=false`, the chip was handed back once, and a plain passive note still comes back with its words.
