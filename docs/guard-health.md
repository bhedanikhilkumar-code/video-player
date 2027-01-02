# Guard health: which guards were measured, and what they caught

A green guard proves nothing until something it names is broken and the guard goes red. This file is the register of that
measurement: one line per guard that was actually tried, so the next lane does not have to guess which guards carry weight.

Method, the same for every row: run the guard green, break its subject in the bundle (`app-1.*.js`) or in `index.html`,
run it again, put the bytes back and check the sha. A guard that stays green under a mutation of the thing it names does
not test that thing.

Verdicts:

- **live** - the mutation turned it red. It catches the shape it names.
- **blind** - the mutation left it green. It does not catch that shape; the row says what closed the gap, if anything.
- **dead** - it cannot reach its own subject at all (it throws before asserting, or its premise never holds).

Measured on 2026-12-26 against the bundle main served that day (`app-1.6deaf75708.js`, later `app-1.37d7b1563f.js`), one
lane, one mutation at a time.

The five rows at the end of the table are the second pass, measured on 2026-12-27 against `app-1.44e87c9791.js` and
`scripts/land.py` at `0fe7f498f`. Two of them break the lander rather than the app, because those guards read the lander.

| guard | verdict | mutation | what happened |
| --- | --- | --- | --- |
| `round14534-a-save-does-not-move-the-other-tabs-place.browser.cjs` | live | `var qcurAdopt14534 = qcurNow14534 === null \|\| ...` -> `= false` | red at the queue-place assertion (`+ 'aaaaaaaaaaa' - 'bbbbbbbbbbb'`) |
| `round10408-the-import-undo-keeps-a-note-saved-after-it.browser.cjs` | blind (the pair's second half) | `post: post` -> `post: snap` in the undo record | stayed green: with one note in one video the note typed after the import overwrites the imported one, so the record reads the same either way. Closed by round 14618 |
| `round10413-a-refused-restore-does-not-count-the-rows.browser.cjs` | live; blind to the rollback target | rollback removed -> red (line 52). `marks = mnSnap10013` -> `marks = {}` -> green | the count shape is caught; a refused import that wipes the rows already on the device was caught by nothing. Closed by round 14604 |
| `round10111-a-reimport-says-the-library-already-held-it.browser.cjs` | live; guard-local gap | `carriedLists10111(d)` -> `(carriedLists10111(d) \|\| true)` | green here, red in `round8904-an-empty-point-is-not-nothing-new`, so the suite covers that shape and this guard does not |
| `round10153-an-import-merges-the-shelf-instead-of-replacing-it.browser.cjs` | live | the merge loop `archPrev10153.forEach(... push ...)` -> `void 0` | red at line 59: the file replaced the shelf and the device's parked rows were gone |
| `round14011-a-damaged-library-store-is-copied-before-a-save-replaces-it.test.cjs` | live | `localStorage.setItem("vp-corrupt-vp-library.v1", raw14011)` dropped | red: "the damaged bytes are copied before anything writes over them" |
| `round14108-a-damaged-last-restore-record-is-copied-before-the-next-restore-replaces-it.test.cjs` | live | the `vp-corrupt-vp-lastrestore.v1` copy dropped | red, same assertion |
| `round14124-a-damaged-archive-shelf-is-copied-before-its-next-save-replaces-it.test.cjs` | live | the `vp-corrupt-vp-archive388.v1` copy dropped | red, same assertion |
| `round14162-a-refused-restore-does-not-say-restored.browser.cjs` | live | `if (!okLib14162) { say(refused); return; }` -> `if (false) { }` | red: "it says the save was refused" |
| `round14209-a-backup-import-keeps-the-shelf-links-the-device-had.browser.cjs` | live | `mergeShelf14209(cleanMediaShelf346(...))` -> `cleanMediaShelf346(...)` | red (exit 1): the import replaced the shelf instead of merging the device's links |
| `round9195-every-store-the-reset-clears-has-a-name.test.cjs` | live | `"vp-zzunnamed777.v1"` added to the reset list (`var KEYS = [...]` in `index.html`) | red: "missing: vp-zzunnamed777.v1" |
| `round9196-every-store-name-on-the-storage-check-has-a-translation.browser.cjs` | live | `"vp-chanmap.v1": "Channel names"` -> `"Channel names zz"` | red: "missing: Channel names zz" |
| `round9202-every-store-the-code-touches-has-a-name.browser.cjs` | live | one `localStorage.getItem("vp-chanmap.v1")` -> `getItem("vp-zzunnamed777.v1")` | red: "vp-zzunnamed777.v1" |
| `round14484-the-restore-names-the-saved-searches.browser.cjs` | was red on main; cause found | none needed - the guard failed its own premise | the boot cleaner deleted `vp-saved-searches.v1` at every load (round 14510's object-only rule against a store whose reader parses an array), so the two saved searches were never on the device to back up. Green since round 14597 |
| `round14604-a-refused-import-keeps-the-rows-already-on-the-device.browser.cjs` | live (written to be) | all four rollbacks (`mnSnap10013`, `nnSnap10013`, `nlSnap10013`, `nSynSnap10013`) -> `{}` | red: "the list still shows the two moments the device holds: No moments saved for this video yet." |
| `round14618-the-import-undo-tells-the-pair-halves-apart.browser.cjs` | live (written to be) | `post: post` -> `post: snap` | red: "the imported moment nobody touched since is undone" |

| `round14603-a-wrong-shaped-focus-flip-and-key-map-store-is-copied-and-reported.browser.cjs` | live | `vp-focus.v1` removed from the object-only rule in the boot scan | red: "the unreadable bytes of vp-focus.v1 are kept under vp-corrupt-vp-focus.v1, got null" |
| `round14611-a-repeat-rewrite-does-not-land-on-the-note-that-followed.test.cjs` | live | `toastMsg9263 === String(msg)` dropped from the delayed rewrite | red: "the repeat wrote [Queue sorted] after it, so the line reads Queue sorted" |
| `round14615-the-restore-age-is-rounded-down-and-a-future-stamp-is-not-just-now.test.cjs` | live | `Math.floor` -> `Math.round` in `restoreWhen13740` | red: "half a minute is not a minute: the chip said 1 minute ago 30 seconds after the action" |
| `round14268-the-player-keys-and-voice-search-wait-for-what-they-need.browser.cjs` | live, and it caught a real defect | none needed: with a fixture in place it failed on the app | seven page errors, "clock9886 is not defined" - round 14239 wrote the function on the same line as its comment, so the definition sat inside the line comment and the bar called a name that did not exist (round 14641) |
| `round14622-a-parked-row-says-yesterday-when-it-was-parked-yesterday.test.cjs` | live | `Math.round((n0 - d0) / 86400000)` -> `Math.round((n - d) / 86400000)` in `vpDayDiff8777` (a 24-hour difference instead of a calendar day) | red: "a video parked at 23:00 yesterday was called \" \u00b7 today\" at 00:30 today" |
| `round14624-an-app-bundle-is-not-a-guard-match-key.test.cjs` | live | `and not APP_BUNDLE_RE.match(...)` dropped from `guard_match_keys()` in `scripts/land.py` | red: "the bundle is not a match key ([\"app-1.8383a81f6a.js\",\"index.html\"])" |
| `round14630-the-guard-sample-is-a-rotating-slice.test.cjs` | live | `k = offset % len(items)` -> `k = 0` in `guard_slice()` | red: "two round numbers take different slices". Breaking `guard_slice_offset()` instead left it green: the guard drives `guard_slice()`, so the mutation has to name the function the guard calls. |
| `round14640-a-an-import-keeps-the-devices-continue-watching-positions.browser.cjs` | live | the device half of the merge dropped (`out[k] = e` -> `return`) in `mergeLpPos14640` | red: "the device's positions survive and the file's is added: [\"bbbbbbbbbbb\"]" - all three of the device's positions gone |
| `round14652-a-chapters-store-damaged-in-session-is-copied-before-an-import.browser.cjs` | live | the `vp-corrupt-vp-chapters.v1` copy dropped from `__vpChapRead14652` | red: "the damaged bytes were copied to vp-corrupt-vp-chapters.v1 before the import wrote over them: null" |
| `round14634-the-last-word-after-a-refused-save-is-not-success.browser.cjs` | live | the refused-save suffix dropped (`note += " \u00b7 " + T("not saved: browser storage is full or blocked")`) | red: "the last line on screen says the save failed ([\"Could not save: browser storage is full or blocked...\",\"Added 1 video \u00b7 1 file replaced\"])" |
| `round14637-a-bin-row-says-yesterday-for-a-removal-at-2300-yesterday.browser.cjs` | live | `vpDayDiff8777(Number(b.at))` -> `Math.floor((Date.now() - Number(b.at)) / 86400000)` (elapsed blocks again) | red: "a removal at 23:00 yesterday read \"\u00b7 today\" at 00:30, while every other surface for that moment says yesterday" |
| `round14649-a-retry-chip-does-not-stand-over-the-new-attempt.browser.cjs` | live | `showPlayerRetry(false)` dropped from the new-attempt path | red: "the Try again chip of the failed attempt is gone the moment the new attempt starts, not standing over the loading skeleton: {\"line\":\"\",\"chip\":true}" |
| `round14653-the-empty-search-names-what-the-library-holds.browser.cjs` | live | the empty-search branch `libAnySaved5633()` -> `true` (a library holding no row gets the saved-library line) | red: "and it names what the library does hold (\"Nothing matches. Try another word.\")" |
| `round14655-a-retry-asks-for-the-clip-that-failed.browser.cjs` | live | `window.__vpClipEnd14655 = ... ? endSec : null` -> `= null` | red: "the retry keeps the end second that failed, so the clip does not play past its end" |

Green on main but not mutated yet, so not in the register: `round9195-the-loop-box-buttons-do-what-the-panel-says`,
`round9196-every-whats-new-entry-points-at-something`, `round9202-a-pinned-row-survives-a-language-switch`.

Two shapes worth knowing while reading a green guard:

- A guard can be live for the half it was written for and blind to the other half of the same promise. 10413 counts, 14028
  speaks, 14604 keeps the rows - three guards, one promise, and only after all three does the promise have a test.
- A guard can pass because its scenario cannot tell two states apart, not because the code is right. 10408's one note made
  the import record's two halves identical; the mutation that broke the second half was invisible until a second store the
  import fills, and that nobody writes to afterwards, was added to the scenario.


## Dead for want of a fixture

Nine guards name a file under /tmp that nothing in the repo wrote: `/tmp/fixture60.mp4`, `/tmp/fixture30.mp4`,
`/tmp/fixture-30s.mp4`, `/tmp/fixture-one-audio.mp4`. On a clean box every one of them died with
"ENOENT: no such file or directory" before reaching a single assertion - nine guards counted by the suite that could not fail
for the reason they name. They were found by emptying /tmp and running each one alone; nothing else shows it, because on a
machine where some other run happened to leave the file behind they pass.

| guard | fixture it names | state |
| --- | --- | --- |
| round14539-local-loop, round14566-device-file-mute, round14574-volume-slider-local, round14605-ab-loop-local | /tmp/fixture60.mp4, /tmp/fixture30.mp4 | live again since round 14633 (tests/local-fixture.cjs writes the tone files) |
| round13997, round14122, round14200, round14268 | /tmp/fixture-30s.mp4, /tmp/fixture-one-audio.mp4 | wired to the same helper in round 14641 |
| round14205 | /tmp/fixture-30s.mp4 | wired in round 14647, and its fixture needed a picture (below) |
| round11614, round11814, round12410, round12478, round12508, round12523, round12526, round12557 | /tmp/clip.webm, /tmp/clip2.webm | live again since round 14658 (the clip is written from tests/fixtures/clip-webm.b64.js) |
| round14328 | /tmp/probe.mp4 | live again since round 14658 |

## The guard was right and the fixture was wrong

14205 presses `q` with a device file open and expects picture in picture. Once it had a fixture it still failed, and the first
reading was that the app had dropped the key: the main key handler maps `q` to `qFindPlaying()`. That was the wrong reading -
`qFindPlaying` is the link-open case. The app's own shortcut list says it plainly (`index.html`, `<li id="sc68">Q with a file
open: picture in picture (with a link open, Q finds the playing video in the queue)</li>`), and the file-player handler clicks
`#lpPip`. The fixture was the thing that was wrong: a tone in a WAV container has no video track, and a file with no picture
has nothing to float, so the app hid the PiP button by design (round 9805) and the key fell through.

With a 30 s 160x120 file carrying a picture the button is visible, `q` enters PiP and the guard passes (round 14647). The
lesson is the cheap one: read what the app says about itself - its help panel, its own comments - before concluding a guard
and the app disagree.


## Not judged on a loaded box

Two guards are not dead and not broken; this box could not judge them, and neither should be "fixed" on the strength of a run
here.

- **round9650** (offscreen pickers do not tax the page) reaches its own assertion once /tmp/big.vtt exists and then fails a
  timing threshold: a keystroke measured 315/314/254/272/189 ms against a fraction of a 303-417 ms baseline. On a one-core box
  with a couple of hundred zombie browsers that is the box talking. It needs a quiet machine.
- **round12552** (a note in fullscreen can be pressed) failed to launch a browser at all: "Target page, context or browser has
  been closed". Nothing about its subject was exercised.

## Needs the box to be prepared, not dead

- **round14636** (a trim of a sound-only file keeps the cut) is a python guard: it runs the server's own test file with
  `VP_PYTHON` when the desk sets one and `python3` otherwise, and the server's requirements include flask. On a bare box it
  stops at `ModuleNotFoundError: No module named 'flask'` before it reaches an assertion - that is the box, not the guard.
  Round 13442 keeps the node job installing the server's requirements, so it runs where that job runs. Not dead, and not
  judged here.

## A guard that failed on its own base was flaky, not red

`round8796-the-tip-card-advances-and-stays-away.browser.cjs` failed on w4's base run with `{"shown":false}` on a first
visit, and passed on a quiet run of the same tree minutes later. It slept 1800 ms after `__vpMainOk325` and then required
the tip card to be up; on a loaded box the card is painted after that sleep, so the guard was measuring the box. It waits
for the card now (`waitForFunction` on `#tipCard` not hidden, 20 s) and the reload path waits for the tips paint to have
run rather than for a fixed sleep. Same guard, same three promises, no fixed 1.8 s in the way.

### How many guards sleep before they ask

The 8796 shape is a guard that waits a fixed time and then requires something to be on screen. Counted on 2026-12-27 over
the 6785 browser guards:

| what | count |
| --- | --- |
| guards that call `waitForTimeout` at all | 4910 |
| guards with a fixed sleep of 1000 ms or more | 1976 |
| ... whose longest sleep is 1000-1999 ms | 1139 |
| ... 2000-2999 ms | 549 |
| ... 3000-4999 ms | 169 |
| ... 5000 ms or more | 119 |
| guards that sleep 2000-2999 ms and assert within the next 400 characters | 411 |
| guards that sleep 1000-2999 ms and then assert something is shown, visible or hidden | 103 |

The whole suite spends **201 minutes** in `waitForTimeout` calls, **117 minutes** of it in sleeps of a second or more. A
guard that waits for the state it needs costs a fraction of that and cannot fail because the box was busy.

Which of them are actually flaky is a different question, and the first sample says most are not: seven guards run twice
each on a loaded box (186-244 zombie processes at the time) - round10005, round10013, round10500, round10007, round10102,
round-resume and round-clipnote - passed both times, 8-24 s each. 8796 is the one that failed on a quiet-looking tree and
passed on the next run, and it is fixed. So the sleep is a cost and a risk, not a verdict: the 103 are the ones worth
converting first, and only a second run can say which of them lie.

### Three of the sleeping guards now wait for what they assert

The census above says which guards sleep. These three were converted, each run twice before and twice after on the same
box, and each one's own assertion is unchanged:

| guard | before | after |
| --- | --- | --- |
| `round10005-the-queue-progress-bar-follows-the-queue.browser.cjs` | 12 s, 12 s | 10 s, 11 s |
| `round10013-a-full-queue-says-so-where-it-can-be-heard.browser.cjs` | 24 s, 24 s | 22 s, 22 s |
| `round10500-the-player-error-slot-is-readable-and-announced.browser.cjs` | 24 s, 23 s | 18 s, 18 s |

The wait is on the state the assertion is about, never on the assertion itself: 10005 waits for the bar to say a count,
10013 for the app to have answered at all, 10500 for the error slot to be shown. A guard that waits for its own conclusion
proves nothing, so each one still asserts the sentence, the role and the covering element it always did.

## A pass that dies on a closed handle is not a verdict

From main and w4's round 14758: a guard that keeps a page from one pass and uses it in the next dies with "Target page,
context or browser has been closed" after the first pass has finished every assertion. The run read as HARNESS-FAIL, so a
sound guard looked broken and the gate paid for it.

The harness now says so in its own words - `SKIP <guard> :: not judged (harness teardown)` and a line counting those apart
from pass and fail - and only when both hold: an earlier pass finished, and the error is the closed-target one. A close
inside the guard body, or a failure in the first pass, stays a HARNESS-FAIL; the guard written with this change pins both
halves.

Census of the shape on 2026-12-27: 5726 of 6785 browser guards use this harness, 10 of them close a page, context or
browser themselves, and 5 of those measure at a phone width, which is what starts a second pass. The only one of the five
that actually takes a coarse pass - round12661 - passes both, because its extra page is created inside the pass. The class
is real but rare, and this change makes the rare case say what it is instead of reading as a failure.

## A guard must prove its control is reachable before it drives it

Round 14769 (w6) pressed a chip that a person never sees - the element was there and 0x0 - and every assertion passed. The
round changed nothing a user could reach and the guard said it was green: worse than a dead guard, because a dead one
cannot pass.

Counted on 2026-12-27 over the 6802 browser guards: 31 click inside `page.evaluate`, which skips the actionability check
Playwright would otherwise make, and 29 of those never ask whether the control is visible at all - no `isVisible`,
`getBoundingClientRect`, `offsetParent`, `getClientRects`, no size. Those 29 are the population this class lives in; the
first twelve, in path order, are round14405, round14453, round14534, round453-passport-delete, round453-passport-undo and
round5598 to round5604.

The rule that follows: a guard that drives a control it cannot see proves nothing about the app. Before it clicks, it asks
for the rectangle and refuses a 0x0 one, or it clicks through the locator and lets Playwright refuse the hidden element for
it. A click inside `evaluate` is a deliberate bypass and has to say why it is safe.

## Three browser guards at a time, no more

w8 measured it on this box: six browser guards at once took a guard that runs in 16 s alone to 127 s in the pool, and three
of the six had not finished at 129-151 s. The guard was not slow; the pool was oversubscribed on one CPU. So a box runs at
most three browser guards at the same time, whatever runs them - a sample, a queue, a sweep. A sweep that needs more than
that waits for a slot rather than starting a fourth.

## A red found three at a time is not a verdict

Measured on 2026-12-27 over the browser guards: 1,514 `*.browser.cjs` files were touched in the repo since 24 December, 480
of them carry a fixed sleep of a second or more and an assertion, and 24 of those were hash-picked to run alone. The first
nine are in, on a clean box (no live chrome, load 0.36), and two of the three reds are not the guard's fault:

| guard | beside another guard | alone |
| --- | --- | --- |
| round14672 (the unwatched badge counts the list) | red in 14-17 s, `page.goto: Timeout 10000ms exceeded` | PASS in 20 s |
| round3341 (the gesture pad answers real touch) | red in 44 s | PASS in 21 s |
| round7647 (the import line names the stores) | red | red, line 22 |

The two that pass alone were reproduced twice as a pair (round14672 with round14689, then with round14652), so the shape is
the box, not the guard: both sit on a hard ten-second budget for the first paint, and three browsers at once push that paint
past it. The third is a real red and stays red, though not for the reason it names: the export does not carry `vp-scratch.v1`
because the pad is already gone by then (w22 measured it - see the section below on a red naming the wrong cause).

So the three-at-a-time cap protects the box and still manufactures reds. A red from a concurrent sweep is a lead, not a
verdict: run it alone before it reaches a list, and write "alone" or "not alone" beside every red.

One more thing this sweep taught, at my own expense: the clone I swept from was 370 commits behind `origin/main`, and two
guards "failed" with `MODULE_NOT_FOUND` only because their files did not exist in that tree. A sweep is only worth its
numbers if the tree is at `origin/main` first - check `git rev-list --count HEAD..origin/main` is 0 before the first guard
runs.

## Fourth pass at a021d3b3f: twenty-one green, thirty-one red, nothing broke

All 53 re-run alone at 08:26 on 2026-12-27 on `origin/main` a021d3b3f, on a quiet tree with no landing in it: **21 pass, 32
fail**. Thirty-one of the failures are the guards' own; round13733 printed PASS and then had not exited at 55 s, the harness
exit hole that belongs to w13. Nothing that passed at db73a3834 fails here.

One went green on its own account: round14103 (the lock wait budget), whose guard file changed in this window. The other four
- round13082, round13124, round13138, round13782, the guards that reset a fixture inside this repository - pass on a quiet
tree, and the retry round14982 put in tests/fixture-repo.cjs is why a background pack no longer turns them red.

The 31 that remain are the lander's own family, with the same failure lines as the last three passes: the sample guards ("the
sample still runs its guards on a tree that names one file"), the version guards ("the landing overwrote a version the round
wrote itself"), the whole-file gate ("the gate did not name the unauthored removal") and round13959 ("a round that set its own
number gets the landing's").

## A toast names the press, not the state - and the Hindi surface is complete

Two measurements taken while the jump toasts were being fixed, both worth having before a guard reads a toast as if it were
the state.

The first: on a Hindi phone, at 390 wide with every section opened, the only text nodes still in English are the app title
(`HD Video Player`) and the four storage keys the storage card prints on purpose (`vp-prefs.v1`, `vp-lp.v1`, `vp-tips.v1`,
`vp-tour.v1`). The translation surface is complete - there is no untranslated sentence left on the main page or in the panels,
so a guard that finds one has found a regression, not a gap.

The second: press Restart file and then Jump to the middle thirty milliseconds later. The playhead goes to the middle at once
(1.0 of 2.0), and the toast keeps saying "वापस शुरुआत पर" for about 600 ms before the middle chip's sentence arrives. In the
other order - middle, then restart - the playhead is back at 0 at once and the restart sentence arrives about 360 ms late.
So a toast is a sentence about the press that raised it, queued behind the one before, and it can be describing a position the
playhead has already left.

What that means for guards: read a toast to check the sentence a chip says, and read the playhead, the store or the DOM to
check the state. A guard that treats the toast as the state will be wrong for a few hundred milliseconds in either direction,
which is exactly how round3291 was red for two days.

## A toast that queues behind another is not a red

round3291 was red on the base, on w8's two shas and on its own tree, always at the same line: it pressed Restart file and
expected "वापस शुरुआत पर", and read "बीच में जाएँ" - the middle chip's sentence. Measured at a9281b036 on 2026-12-27 with the
toast and the playhead sampled every 60 ms: restart sets the playhead to 0 at once, and its sentence arrives about 360 ms after
the click, because it queues behind the middle chip's toast. The guard slept 200 ms and read the queue.

So neither the label nor the action was wrong, and the two days of red were the guard's own timing. It now waits for the
sentence it expects, with a six second bound and the last text in the failure message, and it pins the facts rather than the
moment: the 20 percent chip lands near a fifth of the file, the middle chip near half, restart puts the playhead back at the
start, and a sound reset unmutes and returns the volume to full - each with the sentence the chip says in Hindi.

The rule this adds to the others: a fixed sleep before reading a sentence assumes nothing else is speaking. When the app
queues its own messages, the guard waits for the sentence it wants, not for a number of milliseconds.

## Every undo note names the key, favourites included - and a code read is not a measurement

The w30 kit that made the undo note name its key recorded the favourites removal as "unmeasured rather than assumed". This is
that measurement, and it also caught me reading code as if it were behaviour.

Reading the live bundle at ac57d719c by hand, the favourites removal looked unfixed: three call sites read
`toastUndo(T("Removed from favourites"), ...)` while the queue and history sentences name the key. I built the repair for those
three sites and, before landing it, ran a guard for the favourites path on the base - and it PASSED, with the note reading
"Removed from favourites - press Alt+Z to undo.Undo (Alt+Z)". The call sites were never the place the sentence is finished:
`vpUndoKeySaid(msg)` appends the key sentence to any undo note that does not already name it, so every path through
`toastUndo` carries it, favourites included.

Two things follow. The w30 gap is closed everywhere, not only on the two paths that were measured - the favourites row, the
bulk remove and the pin path all name the key. And the repair I had written would have doubled the sentence on all three
sites; it is not landed, and the guard I wrote for the favourites path is the thing that stopped it. A guard written to
disprove a claim is worth as much as one written to prove a fix.

## Fifth pass at cf6c5baf0: fifteen green, and the four partial-clone guards pass now

All 53 re-run alone at 01:33 on 2026-12-28 on `origin/main` cf6c5baf0, on a quiet tree: **15 pass, 37 fail**. Two things moved
in this window and both are worth naming.

The four guards the partial-clone section below is about - round13082, round13124, round13138 and round13782 - pass here, on
the same partial clone. Nothing about them changed; the blobs they needed have been materialised since, which is exactly what
that section says the failure is: not the guard, not the app, but whether the clone has the bytes at the moment it asks.

Two went the other way, both in the lock family and both from `land.py` changing under them this window: round13739 ("a lock
held by another lane did not end in the refusal that says so") and round14103 ("the wait stopped with 0 rather than a lock
refusal (5)"). They are real reds against the lander's current behaviour and belong to whoever owns that family.

round13733 was killed on its re-run (exit 137, out of memory on a 2 GB box with the fleet busy), so it is still the harness
exit hole and still w13's.

## A partial clone cannot serve the fixture, and that is what those four reds were

Twice in this register I blamed the wrong thing for the same four guards. The first said the detached head was the cause; the
second said a busy tree. Both were wrong, and the third measurement found it: this clone is a partial clone.

`git config remote.origin.partialclonefilter` reads `blob:none` and `remote.origin.promisor` reads `true`. `tests/fixture-repo.cjs`
builds a repository with an alternates line into this clone's objects and resets it to `main`; a reset inside that fixture
cannot lazily fetch, because the promisor remote belongs to the outer clone and not to the fixture. Any blob the clone has not
materialised yet stops it, and the tree at 216ab2108 had 19,835 missing blobs
(`git rev-list --objects <tip> --missing=print | grep -c '^?'`). The failure is unmistakable once it is read in full:

    error: unable to read sha1 file of tests/round15087-storageunit.browser.cjs (305f827f...)
    fatal: Could not reset index file to revision 'main'

So round13082, round13124, round13138 and round13782 are red on a partial clone, and green on a full one. The lesson is not
about those four: it is that a sweep box has to be a full clone, or the fixture has to fetch what it needs, and that a red
whose line is a reset can be about the clone's completeness before it is about anything else. I tried materialising the
missing objects inside the fixture (`rev-list --objects --missing=print`, then `cat-file -e` on each) and it did not pull them
here, so that is not the fix yet - it is a note for whoever owns the fixture.

## A red about `git reset -q --hard main` is a red about a busy tree, not a detached head

The section below, written an hour earlier, blamed the detached head for four guards that stopped at
`Error: Command failed: git reset -q --hard main`. That was wrong, and measured wrong the same day: at 07:23, at the same sha
535b46819, on a **detached** head, all four pass - round13124 in 4 s, round13082 in 13 s, round13782 in 2 s, round13138 in
36.7 s.

What actually happened at 07:11: the tree was busy. My own landing had just run, and git packs a repository in the background
after a fetch or a commit (`Auto packing the repository in background for optimum performance`, in the lander's own output),
and the guards that build a fixture against this repository reset inside it while that pack held the tree. A guard that
resets a repository someone else is using is not a guard that found anything.

Round 14982 put the retry where the trip happens: tests/fixture-repo.cjs now retries its own reset while
the refusal says the tree is busy, and raises any other refusal at once. The 32 guards that build that
fixture no longer report a background pack as a finding.

Round 14982 put the retry where the trip happens: tests/fixture-repo.cjs now retries its own reset while
the refusal says the tree is busy, and raises any other refusal at once. The 32 guards that build that
fixture no longer report a background pack as a finding.

So the rule is narrower and it costs one line to follow: a red whose line is `git reset -q --hard main` is a red about the
tree being busy - re-run it when nothing else has the repository, and never sweep the tree a landing is landing in. The
branch rule below still stands on its own (a sweep from a branch named `main` is cheaper to reason about), but it did not fix
this, and the count in that section, 20 green and 33 red, stands: those four are green either way, only the reason differs.

## Sweep from a branch called main, not from a detached head

The third pass over the 53, at 07:09 on 2026-12-27 on `origin/main` db73a3834, reported 16 green and 37 red - and five of the
37 were the box again. round13082, round13124, round13138, round13782 and round13959 all stopped at
`Error: Command failed: git reset -q --hard main`. They clone the tree they run in and reset the clone to `main`; my working
tree was a detached head at `origin/main`, so the clone they made had no `main` branch to reset to.

Checked the other way round: with the same tree checked out on a local `main` at the same sha, round13082, round13124,
round13138 and round13782 all pass (19 s, 3 s, 41 s, 3 s) and round13959 still fails on its own claim ("a round that set its
own number gets the landing's"). So the pass at db73a3834 is **20 green and 33 red**, not 16 and 37.

Two rules come out of it, both cheap: a sweep runs from a branch named `main` at the sha being measured, and a red whose
failure line is `git reset -q --hard main` is a red about the box until it is re-run on a branch.

The six that went green since cb63e6db2 are the lock and wait family - round11613, round12456, round12933, round13739,
round13741, round13753 - which is the cluster w13 and w24 have been working through.

## A first paint gets its own budget

round14672 went red three times in 14-17 s with `page.goto: Timeout 10000ms exceeded` when it shared the box with one other
browser guard, and passed in 20 s alone. Its harness set one blanket ten-second default, so the first paint of the page and
the click on a chip waited exactly as long. Two fixes were measured: giving `boot` its own budget moved the failure to the
guard's own reload, and giving navigation its own budget - `goto` and `reload`, sixty seconds, `domcontentloaded` - made the
same guard pass in 63 s beside two others. Actions keep the ten-second default, so a missing element still fails fast.

The guard round14964 pins it for both harnesses: round445's navigation budgets on `goto` and `reload`, round538's boot budgets on
the first paint and on the app saying it is ready, and the finite action default that keeps a missing element a fast failure.

## Second pass at cb63e6db2: fifteen green, thirty-eight red, and none broke

All 53 were re-run alone at 06:27 on 2026-12-27 on `origin/main` cb63e6db2, the sha this pass ran at: **15 pass, 38 fail**.
Thirty-seven of the failures are the guards' own; round13733 printed PASS and then had not exited at 50 s, the harness exit
hole again. Nothing that passed at d62c68780 failed here.

Six that were red in the 05:28 pass are green now:

| guard | why it went green | sha it was last run at |
| --- | --- | --- |
| round13940 (captions travel with the file) | w29's round 14902 gives the fake site real bytes | cb63e6db2 |
| round13951 (a trim is measured after the cut) | w29's round 14909 gives the fake ffmpeg what the app asks for | cb63e6db2 |
| round13953, round13964, round13990, round14017 | flask, installed at 05:30 | cb63e6db2 |

Both fixture fixes were made where the defect was - in the fake, not in the guard - which is what the stderr section above
asked for. The 37 that remain are the lander's own family and their failure lines have not moved since 05:28: the lock and
wait guards ("the landing did not take the lock", "the wait is not wired between the push and the merge"), the sample guards
("the sample still runs its guards on a tree that names one file"), the version guards ("the landing overwrote a version the
round wrote itself") and the whole-file gate ("the gate did not name the unauthored removal").

## Flask on the box: four of the six go green, and two are a fixture that never learned about stderr

The six download guards above were called the box, and that was right for four of them. Flask 3.1.3 was installed on this box
at 05:30 on 2026-12-27 and the six were re-run alone on `origin/main` d62c68780:

| guard | before flask | with flask |
| --- | --- | --- |
| round13953 (a fourth download waits its turn) | ModuleNotFoundError | OK, 2 tests, 2.0 s |
| round13964 (a video format is made and reported) | ModuleNotFoundError | OK, 8 tests, 0.2 s |
| round13990 (the same request is the same task) | ModuleNotFoundError | OK, 7 tests, 0.0 s |
| round14017 (a cancelled download stops and says so) | ModuleNotFoundError | OK, 7 tests, 0.3 s |
| round13940 (captions travel with the file) | ModuleNotFoundError | FAILED (errors=7) |
| round13951 (a trim is measured after the cut) | ModuleNotFoundError | 1 pass, 4 errors |

The two that stay red fail the same way, and it is not the download's fault:
`AttributeError: 'types.SimpleNamespace' object has no attribute 'stderr'`. The fake result these guards hand the downloader
has no `stderr`, and the downloader reads it now. That is a fixture that never learned about a call the app already makes -
the guard's claim about caps and captions is untested, not disproved.

So a missing dependency can hide a real fixture defect behind a red: with flask absent, all six looked like one kind of
trouble, and only four of them were. Every guard in this register now carries the sha it was last run at, so the next pass
re-runs the guards whose batch changed instead of all 53.

## The fifty-three, re-run on a tree that has moved

The 53 red guards from the 03:32 list were all re-run alone at 05:28 on `origin/main` d62c68780, on the same box with no live
chrome: **9 pass, 44 still fail**. The count moved because the tree moved, not because the guards did.

Of the 44, six fail for a reason that belongs to the box rather than the guard: round13940, round13951, round13953,
round13964, round13990 and round14017 all stop at `ModuleNotFoundError: No module named 'flask'`, and 13953 says it in words -
"flask is not loadable on this box (No module named 'flask')". Until flask is installed on the box that runs them, the
download queue has no guard here at all, only six guards that look red. One more, round13733, printed PASS and then had not
exited at 50 s - the harness exit hole again, on the node side this time.

The 9 that pass are the part worth keeping: two had their guard fixed since the list (round10809 by round 14818 at 04:07,
round13959 by round 14830 at 04:19), and seven were green without their own file being touched - they read
`rounds/NUMBERS.md`, `docs/lane-notes.md` or `scripts/land.py`, and those landed all night. round11321 counts the rows in the
ledger; round13124 counts the sections in a lane note and reads `land.py`; round13782 reads the version check.

So a red in this family is a verdict about the tree at that minute, not about the guard. Quote the sha beside the count, or
the number is stale before anyone reads it - which is what happened to my own 53 between 03:32 and 05:28.

## The sample, in full: twenty-four recent browser guards

The 24 hash-picked guards from the 480 that carry a fixed sleep of a second or more and an assertion are now all measured,
each alone on a tree at `origin/main` (behind 0), with no live chrome and a load under 0.2. The result is not what the
sweep's own reports would have said:

| outcome | count | guards |
| --- | --- | --- |
| pass alone | 21 | the rest of the sample |
| red alone | 1 | round7647 - the boot clears the scratch pad; an app defect, w22's round, not a guard to widen |
| red beside another guard, green alone | 2 | round14672 (10 s first-paint budget), round3341 (44 s in a wave, 21 s alone) |
| pass whose process never exits | 2 | round14609 (asserts passed, then `SKIP ... not judged (harness teardown)`), round13270-remembered |

So in this slice there is no guard that passes while blind. The one red is a real app defect, and the other four blemishes -
two false reds and two hangs - belong to the box and the harness: a sweep run the way sweeps run would have reported three
reds and two timeouts per 24 recent browser guards, and every one of those five would have been wrong. The lie in this part of the suite is the sweep, not the guards.

The two hangs are the harness's remaining hole: the run is over, the verdict is printed, and something it opened is still
alive, so a sweep with a timeout records a timeout instead of a pass. Those two are round14609 and
round13270-the-tail-starts-on-a-whole-character-remembered, and the list is with the harness owner - the teardown verdict
is fixed (14776), the exit is not.

## A red may name the wrong cause

round7647 reds with "the file carries the three stores" and reads like an export bug. w22 measured the app instead: the
scratch pad is deleted at boot - the writer stores a JSON string and the boot reader treats that string as damage and clears
it - so the pad is gone before the export runs, and the export has nothing to carry. The guard is right that something is
broken; its message named the wrong half of the path.

The rule this buys: a red is evidence that the guard saw a difference, not evidence about which step made it. Before blaming
the step the message names, watch what the app does at boot with the same fixture, and write down which step actually lost
the value. A red that names the wrong cause is a guard that will be "fixed" in the wrong file.

_Correction, round 14815: round 14811 landed this section under a stale title copied from 14808; the diff is the section
above and the message is wrong._

## The lander's own net is red, and its changes land through it

Measured on 2026-12-27 on a full clone (18,974 commits, `is-shallow-repository` false), every guard re-run alone with no live
chrome on the box, over the first 800 node guards: **53 are red**. Forty-two of them are `scripts/land.py`'s own guards, and
their files were last touched between 18 and 24 December - so they have been red for days while `land.py` kept changing.

By what they protect:

| family | count | examples |
| --- | --- | --- |
| version | 6 | round12919, round13068, round13729, round13782, round13812, round13959 |
| claim | 4 | round12887, round12933, round13131, round13704 |
| lock | 7 | round11613, round12456, round13025, round13739, round13741, round13753, round14103 |
| sample and gate | 9 | round10809, round13097, round13123, round13136, round13733, round13821, round13823, round13825, round13882 |
| ledger and lane notes | 5 | round11311, round11321, round13063, round13124, round13138 |
| lander misc | 11 | round11315, round12576, round12830, round12923, round13082, round13102, round13761, round13763, round13797, round13863, round13877 |
| app and download | 11 | round12309, round13078, round13119, round13940, round13951, round13953, round13964, round13990, round14017, round14108 |

Two shapes in the failure messages are worth naming. Several stop at `Command failed: git reset -q --hard main` - a guard that
resets a clone and cannot, because the tree it runs in is not the one it expects. And round13761-wholefile fails with "the
gate did not name the unauthored removal: prepush-check: ok", which is a guard watching the exact check this file's own
section on hollow landings is about.

What this means: a change to `land.py` lands through a gate whose own regression net is red, and the sample never picks those
guards up, because they name `land.py` and the sample prices them out. The rule that follows is plain - before a change to
`land.py`, run its own guards; a red one is a hole in the net, not noise to route around.

## A declared budget is a ceiling, not a measurement

The landing trims its sample by each guard's declared `GUARD-BUDGET`, so a budget far above the real cost makes a cheap
guard look expensive. Measured on 2026-12-27 on a fresh main, one guard at a time, against what each one declares:

| guard | declared | measured alone | verdict |
| --- | --- | --- | --- |
| `round13044-the-stack-guard-reads-the-code-that-is-there.test.cjs` | 240 s | 1 s | pass |
| `round14228-reapply-declares-its-own-version.test.cjs` | 240 s | 92 s | red (its own assertion; not this round's subject) |
| `round8304-focus-ring-audit.browser.cjs` | 240 s | over 101 s, still running at the cut | not finished |
| `round13678-a-refused-write-is-not-a-success.browser.cjs` | 240 s | over 95 s, still running at the cut | not finished |
| `round13697-a-refused-write-is-not-a-success.browser.cjs` | 240 s | over 95 s, still running at the cut | not finished |
| `round14118-every-code-reaches-the-card.test.cjs` | 300 s | 97.4 s (its own header, 2026-12-25) | pass |

The spread is the point: two guards that declare 240 s finish in 1 s and 92 s, and the browser guards that do run long are
still under a third of what they declare. A sample trimmed by these numbers is not trimmed by cost.

Two guards of the lander's own family were red on main while this was measured - `round13465` ("a browser guard that
declares nothing gets 60 s", actual 120) and `round13209` ("the mentions are bounded by the room: 0"). Both are the
lander's to fix, and they are named here so the register does not read as if every guard in it were sound.

`docs/guard-costs.json` carries measured costs and the ratchet guard reads it; the landing's trim does not, and that is the
gap this table makes visible. Until it does, the declared number is the only one a landing sees.

## A patch can name a file and carry no bytes

Round 14654 added three fixture files and said it had wired ten guards to them. The merge carried the fixtures and none of the
wiring: tests/local-fixture.cjs and all ten guards went in unchanged, so the guards stayed dead and the round read as done.
Round 14659 then repeated it for a docs file, because its prep only checked that the file was there while the lander re-prepped
on the base copy.

Two habits catch it, and both are cheap. The prep writes the change itself, so a re-prep on a fresh base reproduces it; and the
prep refuses to finish when a file it names is not carried in the patch (a body via io.open, or a HUNKS_ diff). After landing,
read the merged tree - `git show origin/main:<path>` for the files the round claims, and run one of them on a fresh checkout.
Round 14658 is the same guard work done again with both checks, and 12410 runs green on the merged tree.

Costs are in `docs/guard-costs.json`; the rules a new guard has to pass are in `docs/guard-discipline.md`. The three
`.test.cjs` guards above run in under a second each, so the copy-before-overwrite family is cheap to re-measure; the
browser guards cost 20-50 s each on a one-core box.

## A guard that cannot find playwright is not a red guard

After the sandbox restarts, /tmp/np is gone, and every browser guard fails in a fraction of a second with
`Error: Cannot find module 'playwright'` (MODULE_NOT_FOUND from tests/round538-harness.cjs). That is an environment red, not a
regression, and it is cheap to tell apart: a browser guard that fails in under a second has not loaded a page at all.

The modules live in /tmp/pw/node_modules, so a browser sweep runs with:

    export NODE_PATH=/tmp/pw/node_modules

With that set, the same guards pass. A sweep that records MODULE_NOT_FOUND as a guard failure poisons docs/sweeps/<date>.json for
every reader of it, so the run is repeated with NODE_PATH before anything is recorded.

## The changed-guards pass since 15147: forty-five test files moved, ten measured, and the lander's own pipe guard is real

Forty-five files under tests/ changed between 15147 (e73bfde60) and 9c2514cc4. None of them is on the fifty-three, so no red
changed hands - the reds are where they were. Ten of the changed guards were run alone on a clean tree at 9c2514cc4, with
NODE_PATH unset and no landing in the tree:

    round15250-the-guard-phase-does-not-wait-on-a-pipe      rc=0   0 s
    round15270-a-round-with-no-version-refuses-a-published-one  rc=0  35 s
    round15203-a-new-patch-module-does-not-go-in-the-tree   rc=0   1 s
    round15155-a-page-that-will-not-load-is-not-a-conflict  rc=0   6 s
    round12708-two-bundle-rounds-stack-without-lying        rc=0   1 s
    round10809-over-budget-is-a-failure                     rc=0   0 s
    round11608-a-free-round-never-waits-for-the-lock        rc=0   8 s
    round12602-a-corpse-lock-is-broken-from-the-wait        rc=0  12 s
    round9203-every-store-is-cleared-or-kept-on-purpose     rc=0   0 s
    round15195-a-guard-leaves-no-browser-behind             rc=0   0 s

Green says nothing until the subject is broken, and the one worth breaking is 15250: it is the guard over the lander's own
guard phase, the thing that stopped every lane whose gate samples browser guards. Its subject was mutated, not its guard:
`run_guard` in scripts/land.py was put back to `stdout=subprocess.PIPE, stderr=subprocess.PIPE` with `proc.communicate()` -
the shape w4 measured hanging for 11 minutes - and the guard went red at its own 60 s probe timeout, with "the probe has to
run through land.py's own run_guard" and no probe output at all, because the probe never came back. Restored from git, the
tree clean, the same guard green again in 0 s.

That 0 s is the guard working as intended, not a guard that does nothing: the child it launches exits at once and the
grandchild it leaves holding stdout is what the file-backed output refuses to wait for. The mutation is what proves the
0 s is a measurement of the lander rather than of nothing.

The five browser guards among the forty-five were not measured this pass; they cost 20-50 s each and none of them is on the
fifty-three either. They are the next pass.

## My own count was wrong: thirty-four browser guards, not five

The section above ends "The five browser guards among the forty-five were not measured this pass". That count is wrong, and
it is wrong in the direction that makes the next pass look done before it starts. The changed set is 45 files: 34
`.browser.cjs`, 6 `.test.cjs`, and 5 others (`corpse-landing-stub.py`, round15155, round15195, round15250, round15270). The
ten I measured are every non-browser file in it except the stub fixture; the browser count is 34, not five.

The browser sweep started at 03:42 with NODE_PATH set, three at a time, and came back like this before it was stopped:

    round-restore-line-names-the-settings            FAIL 62 s  page.evaluate: Execution context was destroyed
    round10059-the-history-list-says-what-it-keeps   rc=124 at 70 s  harness: box - 1 CPU(s), cpu pressure some
    round13743-the-history-cap-note-names-the-rows   rc=124 at 70 s  same

A 70 s ceiling on a one-core box measures the box, not the guard - the harness prints the CPU count itself. So the sweep was
stopped rather than recorded, and it needs its own window with no landing beside it and a per-guard budget above 70 s. A
timeout written down as a red would have put three guards on a repair list for being slow.

## Nine guards read the page's inline script instead of its text

Fleet rule from main, 2026-12-28, caught by w2 in its own round 15253: `document.body.textContent` carries the source of the
page's inline `<script>` elements, so a bundle's own string satisfies a guard on a build where the chip never speaks. Read
`innerText` instead, poll it, and join the `innerText` of the candidate note or toast elements rather than reading the body.

Nine guards in tests/ read `body.textContent` today, with the round that wrote each:

    round10056-a-damaged-store-is-announced-wherever-it-lives   moments/notes/lyrics
    round11809-the-search-box-finds-what-it-says-it-searches    w11
    round12468-a-wifi-login-page-does-not-become-the-app        w14
    round12469-an-update-that-meets-a-login-page-keeps-the-app  w14
    round12529-a-check-that-checked-nothing-does-not-say-all-is-well
    round13253-one-sentence-for-the-local-file-panel            w8
    round15253-clear-upcoming-names-an-unstarted-queue          w2 - the round that found the rule
    round6134-panel-text-translated                             w6 (from 13948)
    round9712-three-error-sentences-driven

None of the nine is on the fifty-three, so no red of ours is explained by it, and none of the nine is this lane's. Fixing them
is a pass of its own: each has to be rewritten to read `innerText` and then broken, or the green has only moved from a false
subject to an unmeasured one.

## Sixteen guards required their harness by an absolute path, so sixteen guards never ran

The changed-guards sweep of 2026-12-28 measured every `.browser.cjs` file that moved since 15147. Two of them came back in
0 s with `Error: Cannot find module '/home/sandbox/work/video-player/tests/round538-harness.cjs'` - an absolute path into one
box's clone. Grepping for it found sixteen, every one of them committed and counted as a guard, in three families: ten into
`/home/sandbox/work/video-player`, four into `/tmp/vp`, two into `/downloads/vp`:

    round14966-sleep-five-minute-chip      round15094-lyrics-mixed-paste
    round15025-lyrics-timing-past-the-end  round15133-lyrics-mixed-paste-one-line
    round15037-lyrics-two-lines-one-time   round15149-lyrics-mixed-paste-reason
    round15050-lyrics-timed-line-count     round15169-lyrics-timed-paste-cut
    round15064-lyrics-timed-paste          round15185-lyrics-cut-paste-one-line
    round14121-the-link-box-says-it-is-invalid  round14133-a-download-button-that-cannot-work-says-why
    round14153-the-strip-says-where-you-are     round14167-a-jump-chip-that-cannot-move-says-why
    round7426-import-settings-refused-no-reload  round7427-moment-save-refused-toast

None of the sixteen is on the fifty-three, which is how they stayed invisible: a guard that dies before it loads anything is
not red in a sweep that reads reds, and it is not green either. It is a file that has never measured the app on any checkout
but the one whose path it names, and `/home/sandbox/work/video-player` does not exist on this box at all.

The fix is the path beside the file, `require('./round538-harness.cjs')`, and a guard over the tests directory that refuses an
absolute harness require - so the shape cannot come back through a prep that pastes in the path it happened to run from.

### The words said ten while the round fixed sixteen

That heading, the commit subject of the round that fixed them, and this section's own list were written from a grep that
found ten. The guard I wrote to keep the shape from coming back found the other six on its first run - four requiring
`/tmp/vp/tests/round538-harness.cjs` (14121, 14133, 14153, 14167) and two requiring `/downloads/vp/...` (7426, 7427) - and
the round fixed all sixteen while saying ten. The fix is right and the record was wrong, which is the failure this register
exists to catch, so it is corrected here rather than in a passing sentence: the guard is the measurement, the grep is the
guess, and a count written before the guard ran is a guess.

## A dead guard hid a wording change from its two neighbours

Reviving the sixteen absolute-path guards turned four reds. Two of them - round15133 and round15094, both about the mixed-paste
toast - are the same cause, and it is the dead family's fault rather than the app's.

Round 15149 changed the app's sentence on purpose: the toast now says "times ignored because 1 line could not be timed",
because the app does not know whether a line had no time or a time it could not read, and the old "had none" claimed a reason
it did not have. Its own guard pins the new sentence and passes. The two sibling guards kept asserting "had none" - and all
three were in the sixteen that required the harness by an absolute path, so none of them ran. The app's change could not be
seen by the guards that disagree with it, because those guards were dead. A dead guard does not only fail to catch the app; it
lets its neighbours drift out of date without a red anywhere.

Measured on the tip before the change: round15133 fails with the toast reading "Timed lyrics pasted - 3 lines kept, times
ignored because 1 line could not be timed." and round15094 with the same sentence at a count of two. Both now pin the sentence
the app actually says, and both go green - the red was the evidence, not the assumption.

## The row was below the fold, not missing

The search guard that w22 rewrote still failed on the tip, on "and the row itself is on the page for Playlist Only". The
tempting read is an app defect: the search says "Showing 1 of 2 - Playlists 1" and the title is nowhere in
`document.body.innerText`. Measured, that read is wrong, and the way it is wrong is the trap w22 named the same day.

At 390x844, after searching "Playlist Only", the span that carries the title has a real box - 104x14 - and an empty
`innerText`. The lists run `content-visibility: auto`, so an off-screen row is laid out and not drawn, and `innerText` reports
what is drawn. `scrollIntoView` on that same span, then one read: `innerText` is "Playlist Only Video" and the title appears in
`document.body.innerText` at index 11600. The app was drawing the row the whole time; the guard was reading a page whose fold
it never crossed.

So the guard now finds the row by its text, scrolls it into view, and asserts the box it lands in and the text it carries. A
body-wide `innerText` read is the wrong instrument for a list that draws lazily - and the same is true of `textContent`, which
is why the rule is not "read textContent instead": it is "read the row, and prove it was drawn".

## A sweep three at a time on one CPU is a sweep of the box

The re-sweep of the sixteen revived guards ran three at a time and reported four reds. Run one at a time on the same tree,
two of those four pass in seconds:

    round14966-sleep-five-minute-chip        rc=1 in the parallel sweep  ->  rc=0 in 22 s alone
    round14167-a-jump-chip-that-cannot-move  rc=1 in the parallel sweep  ->  rc=0 in 38 s alone

The two that survive are round15133 and round15094, and they failed on a sentence, not on a boot: the assertion compared the
toast text and printed what it read. That is the shape of a red worth keeping - a guard that dies while loading the page tells
you about the box, and the harness says so itself ("box - 1 CPU(s), cpu pressure some"). w9 measured the same thing from the
other side: three browser guards at once all failed at boot in 41 s, and the same three passed alone in 21, 31 and 36 s.

The third false red is the one that cost the most time: round15124 and round15157 printed PASS and then came back rc=124 at the
100 s ceiling, and I read that as "the guard prints PASS and never exits". Alone on the same tree they exit: 15124 rc=0 in
62 s, 15157 rc=0 in 75 s, both with the harness's own "0 live chrome" line. A guard that prints PASS and is then killed at the
ceiling is a guard that was still finishing, and the ceiling is the thing to raise, not the guard.

So the sweep rule for this box is one guard at a time, or two at most, and a red that is a boot timeout, a `page.evaluate`
timeout or a PASS followed by rc=124 is not written down as a red. The table in the changed-guards section above was taken
three at a time and is superseded by this: the two reds that were real are fixed, and the rest were the box.

## The seventeenth one landed after the guard that refuses the shape

Round 15310 fixed sixteen guards that required `tests/round538-harness.cjs` by an absolute path into one clone, and added
`tests/round15310-no-guard-requires-the-harness-by-an-absolute-path.test.cjs` so the shape could not come back. It came back
the same night: round15277, landed after that guard was on main, requires
`/home/sandbox/work/video-player/tests/round538-harness.cjs`, and dies in 0 s with MODULE_NOT_FOUND on this box like the other
sixteen did.

The guard was right and it was not run. The gate samples guards rather than running every one on every landing, so a rule that
lives only in a guard is a rule that is checked when the sample happens to include it. That is the same lesson as the family
itself: the file was there, the check existed, and the shape walked past both.

Round 15277's own guard is the one that pins the current sentence - "the first line was cut at the 4000-character limit, so the
times were left out" - which is why the older round15185 fails today: it still expects "the box holds only the first line" for
the same single-line cut. Two dead guards and one stale one, all on one sentence, and only the stale one was red.

## The fifty-three, one at a time: twenty-one green, thirty-two red

The table earlier in this register was taken three guards at a time on a one-core box, which this register now says is a
measurement of the box. Run again on the same tree one at a time, the same fifty-three come back 21 green and 32 red - six
more green than the parallel run, and every one of the six was a guard that had been reported red for being slow.

The thirty-two that are red on their own are red for their own reasons, and they are the work left in this register:

    round11311-a-prepped-round-keeps-its-own-ledger-row.test.cjs
    round11321-every-round-that-landed-has-a-row.test.cjs
    round12576-the-pr-number-is-printed-when-it-exists.test.cjs
    round12830-the-helper-is-outside-main-so-main-finishes.test.cjs
    round12887-the-claim-release-reads-one-ref.test.cjs
    round12919-the-version-rides-on-the-round-claim.test.cjs
    round12923-the-pages-watch-says-what-it-waits-for.test.cjs
    round12933-the-six-lock-guards-ask-where-the-release-is.test.cjs
    round13025-the-lock-names-the-process-that-holds-it.test.cjs
    round13063-every-lane-notes-row-counts-its-file.test.cjs
    round13068-the-version-the-tool-claims-is-in-the-commit.test.cjs
    round13078-the-subtitle-slice-runs-outside-a-browser.test.cjs
    round13119-the-playhead-is-the-fakes-clock.test.cjs
    round13123-the-sample-sees-the-browser-guards-that-name-a-touched-file.test.cjs
    round13131-the-claim-read-is-paid-once.test.cjs
    round13136-the-sample-knows-what-it-is-about-to-run.test.cjs
    round13704-a-leaked-claim-is-reported-not-deleted.test.cjs
    round13729-version-under-the-lock.test.cjs
    round13733-a-sample-is-refused-for-a-tree-it-did-not-run-on.test.cjs
    round13761-wholefile.test.cjs
    round13763-the-fast-merge-verdict-prints-before-the-post-merge-work.test.cjs
    round13797-refusal-raw.test.cjs
    round13809-deploy-wait.test.cjs
    round13812-version-race.test.cjs
    round13821-guard-jobs.test.cjs
    round13823-guard-retried.test.cjs
    round13825-the-cap-guards-run-the-page.test.cjs
    round13863-base-failure-message.test.cjs
    round13877-every-waitforfunction-passes-its-options-third.test.cjs
    round13882-a-sampled-guard-does-not-inherit-the-gate-command.test.cjs
    round13959-version-floor.test.cjs
    round14108-a-damaged-last-restore-record-is-copied-before-the-next-restore-replaces-it.test.cjs

Two of them print PASS and still exit 1 (round13812, round13821), which is a measurement to check rather than a verdict: a
guard whose last line is PASS and whose status is 1 is either asserting something after that line or leaving a rejection
behind it. They are on the list with the rest, unnamed as causes until measured.

Nothing in this pass was fixed. What it buys is the list itself: a red that survives being run alone is a red worth a round,
and one that does not is the box.

## Five lander-seam guards are red at every version I sampled

After the fifty-three were run alone, five of the thirty-two reds sat in the lander's own seam, and the tempting reading was
"today's land.py changes made them stale" - a dozen rounds touched `scripts/land.py` tonight. Measured, that reading is wrong.

The method is cheap and exact: put an older `scripts/land.py` in the tree (`git show <commit>:scripts/land.py > scripts/land.py`),
run the guard, put the tip's copy back. Every one of the five is red at 15203 (da8f8e6da), at 15299 (5ed38380e) and at the tip:

    round13809-deploy-wait        red at all three
    round13812-version-race       red at all three, and also at 15256, 15270, 15290, 15314, 15326, 15367
    round13821-guard-jobs         red at all three
    round13823-guard-retried      red at all three
    round13959-version-floor      red at all three, and also at 15256, 15270, 15290, 15314, 15326, 15367

So none of them is tonight's. They pin behaviour that `land.py` does not have in any version this register has sampled, which
makes them a different kind of red from a stale guard: a stale guard used to pass and stopped, and these have not passed inside
the window. What each one is owed is the same treatment in reverse - find the commit where it last passed, and read what
changed there - and that is a pass of its own, not a guess made from the round subjects.

One correction this pass also carries: two of the thirty-two (round13812, round13821) were written into the alone-run section as
"print PASS and still exit 1". They do not. Both are multi-check guards that print a PASS line per check and a final "FAILED n
check(s)"; my first-line extraction read the first PASS. A guard's exit status is its verdict, not its first line.

## The reverse search names the commit: round13959 stopped passing at 14951

The five lander-seam reds have not passed inside the window this register sampled, so the next question is not "what changed
tonight" but "where did each of them last pass". The method is the same bisect over `scripts/land.py` commits, walked backwards:

    004f5803d (14800)  round13959 green
    4ac836860 (14846)  green
    83ebcb954 (14872)  green
    e091eb8b2 (14946)  green
    adf0812fe (14951)  RED, 4 checks
    9cc1921a9 (14954)  RED, 4 checks
    tip                RED, 4 checks

Round 14951 (w13), "the write bumps past the claims", is the commit where round13959 stopped passing. That is a measurement
of where the guard and the lander parted company, and it is the first thing a repair needs: the guard pins the write rule as
it was before the claims were bumped past, so the round that fixes it reads 14951 rather than guessing from the subject list.

round13812 is red at 14800 as well, so its break is older than this sample and its own bisect has to go further back. The
register will carry each of the five the same way, one measured commit at a time, rather than a shared story about tonight.

## round13812 stopped passing at 14580, where the version became the landing's to write

The same backwards bisect over `scripts/land.py`, one commit at a time, on the second of the five:

    8eff2abbb (14200)  round13812 green
    83b0252c4 (14400)  green
    0b8d7c3c3 (14397)  green
    4f7bb6de0 (14463)  green
    ea6aa30c3 (14485)  green
    753c3827e (14508)  green
    a92fa4eac (14543)  green
    84527d283 (14570)  green
    093e76df8 (14580)  RED, 2 checks

Round 14580 (w13), "the version is the landing's to write", is where this guard and the lander parted. That round made the
landing write its own version, so a tree that carries a version the landing never allocated is now overwritten rather than
refused - which is precisely the two checks round13812 still asserts. It is a stale guard with a named cause, and the repair
is to pin the new rule (the landing writes it, and the log says which number it took) rather than the old refusal.

Two of the five now have their commit. The other three - 13809, 13821, 13823 - still need the same walk, and the register will
carry them the same way: a commit, not a story.

## The other three: 13809 stopped at 14442, 13821 and 13823 at 14408

The same walk, on the remaining three lander-seam reds. All three are green at 14400 (83b0252c4) and red at 14800, so each
bisect started inside that window:

    round13809-deploy-wait      green at 14400, 14408 (6b638b104), 14422 (60e33ae75)
                                RED   at 14442 (6df7249f5), "the four guards that are red on clean main speak for themselves"
    round13821-guard-jobs       green at 14400, RED at 14408 (6b638b104),
                                "a comment or a docs file does not put a guard in the sample"
    round13823-guard-retried    green at 14400, RED at 14408, the same commit

That is five of five with a named commit:

    13809 -> 14442      13812 -> 14580      13821 -> 14408      13823 -> 14408      13959 -> 14951

Every one of them is a rule the lander changed on purpose, and every guard still asserts the rule from before the change. That is
what a stale guard looks like when nobody runs it: the lander moved five times, the guards stayed where they were, and the only
trace was a red nobody had run alone. The repair for all five is the same shape - pin the rule the lander has now, and keep the
one sentence the old guard was really protecting (that the landing says which number it took, that a sample is about the files
it names) rather than the mechanism that used to carry it.

## The first repair: round13812 pins the rule 14580 made

Of the five lander-seam reds, round13812 is the one whose cause was a single rule, so it is the first repair. Its two failing
checks asked for a refusal that round 14580 replaced: a tree carrying a version the landing never allocated used to be refused,
and since 14580 the landing writes its own number over it. Measured on the tip before the change, the guard drives
`check_version_step` and gets code 0 with the log saying "The landing writes that number itself: a prep does not have to carry
it" - the behaviour is the new rule, not a regression.

The repair keeps what the guard was really protecting: that the landing decides the number and says so in its log. It drops the
refusal that used to carry that promise, because the refusal is gone. Red first (two checks, measured), green after (five of
five), and the two cases that still have to refuse - a version whose tag is already on origin - still refuse and still name the
tag.

One thing the repair also records: `check_version_step` asks origin for the published versions, so this guard makes a network
call and returns a number from it (169.9.0 on this box). The check asserts the sentence, not the number, because the number is
the repository's and not the guard's.

## The second repair: round13959 needed a stub, not a new rule

The five lander-seam reds are not one kind of red, and the second repair shows the difference. round13812 asserted a rule the
lander had replaced, so its repair rewrote the assertions. round13959 asserts things that are still true - the landing writes
its own number, a declared number is kept only when it is not behind the allocation - and it failed because its fixture never
learned about a question the lander started asking.

Round 14951 made `put_version_in_tree` read the claimed versions as well as the tags (`versions_claimed(token())`), so the
guard's driver, which stubbed `tags_on_origin` and nothing else, went to the real origin, read the repository's own claims, and
bumped past the fixture's 71.5 to 170.5.0. All four checks then failed on a number the guard never chose - the same shape as the
stub that returned a list where the real function returns a set (round 14830), which this guard's own comment already records.

The repair is one stub with the shape the function has: `land.versions_claimed = lambda tok: set()`. With it the guard is six
of six, and every assertion it makes is the assertion it made before. A fixture that answers only the questions it was written
for measures the fixture, not the lander.

## The third repair: two fixtures named the file only in a comment

round13821 and round13823 both stopped passing at 14408 - "a comment or a docs file does not put a guard in the sample" - and
they are the same failure twice. Each builds a fake tree whose guard is one line, `// names thing.html`, and then asks
`guards_naming` to run the guards that name `thing.html`. Since 14408 the match reads the source with its comments removed, so
the fixture's guard names nothing, the fake runner is never called, and both guards report that their own fixture proved
nothing:

    round13821: "the fake runner saw no guard at all"
    round13823: "the fixture retried nothing, so the case proves nothing"

Neither guard was wrong about the lander: they were asking whether a guard that names a touched file runs, and whether a guard
that fails once and passes alone is counted as retried. The fixtures just named the file in the one place the lander now
ignores. One line each - `const page = 'thing.html';` - and both are green again with every check they had.

That is the third kind of lander-seam red in this register: a rule replaced (13812), a question added (13959), and now a place
the lander stopped reading (13821, 13823). The fixture is part of the measurement, and a fixture that answers in a comment is
answering a lander that no longer reads comments.

## The fifth repair: 13809 pins the wait that became opt-in

The last of the five lander-seam reds, and the largest change of the five. round13809 was written when a landing waited up to 90
seconds for the Cloudflare Pages preview before asking for the merge, and it pinned that wait in four places: no read for a
landing with no app code, one read for a settled check, a real wait for a check still running, and `main()` calling the decision
with the landing's own flags. Round w13p2 removed the wait entirely, for a measured reason in its own docstring: the Pages check
takes about 90 s, the fleet moves main every ten to thirty, and the pull request's base went stale inside that window - w24 lost
two merges to a 405 after a wait that bought nothing. The deploy happens after the merge and cannot gate it.

So on the tip every one of the four cases returns 0.0 s and reads the check runs zero times, including app code with the check
in progress, and the log says why in one sentence. The wait is now opt-in through `--pages-watch`.

The repair keeps every question the guard was asking and moves each to the door that still answers it: a landing that does not
wait says so (all four cases), and a landing that asks for the wait still waits, still polls, and its give-up line still names
the check - the two cases that ask are driven with the flag. The call-site check reads the new argument list, `pages_watch`
included, so a decision nobody calls is still caught. Six checks, six passing, and the two that need the wait are the two that
ask for it.

## Two scanner flags that were false positives, proved by mutation

The fleet hygiene scanner (w4, `guard-hygiene-scan.py`) names guards that set their own state and then assert it. Run over
this lane it flagged two, and both were tried by mutation before anything was repaired - a flag is a lead, not a finding.

**round10769-a-snooze-that-woke-while-the-app-was-closed-says-so.browser.cjs - live.** The flag is `lib.later`: the guard
writes a row whose snooze ran out into `vp-library.v1` while the app is open, then boots again, then asserts the row's
`until` is 0 and the toast says "A snoozed video is back in Watch later". The seed is the setup, not the claim: the claim is
that the boot wakes the row. Broken subject: the boot wake loop in `app-1.*.js`, `it.snoozeUntil > 0 && it.snoozeUntil <= now`
changed to `< 0`, so no row ever wakes. The guard went red: `the row comes back by itself: [{"id":"laterrow001","until":1798423883620}]`.
Live - it catches the shape it names.

**round14169-the-pad-says-where-brightness-is.browser.cjs - live.** The scanner's second hit is on the sibling
`.test.cjs`, not the browser guard, and it reported line 0: that file asserts source text (`app.includes('prefs.padBright ? T(...)')`)
and writes nothing at all - the phrase is a string it looks for, not a store it seeds. The browser guard was broken anyway:
the pad painter's `prefs.padBright ? T("Swipe up or down: volume (left third: brightness)")` became `false ? ...`. The guard
went red: `with the switch on the pad names the left third as brightness: "Swipe up or down: volumeSwipe left or right: 30s"`.
Live.

**round14328-the-local-file-quality-note-speaks-the-page-language.browser.cjs** was not flagged. Read: it seeds `prefs.lang`,
reloads, then asserts the note's text - the seed-before-boot shape, which the rule allows.

Two shapes the heuristic cannot tell apart, for the next lane: a source-text guard that names a prefs field is not a guard
that writes it, and a `:0` line means the scanner did not localize the hit - do not read it as "the guard writes here".

Re-run with the corrected scanner (w4's `guard-hygiene-scan-d511bf5f.py`, which no longer reads a guard's own
`const lib = JSON.parse(localStorage...)` as the app's global): this lane now reports one candidate, the `.test.cjs` above, and
`round10769` is no longer flagged. Neither verdict changes - both were tried by mutation before this section was written, and
both went red.

## A run stopped by a signal now closes its browser

A sweep that times out a slow guard kills it with SIGTERM, and this suite answered that with a lie and a pile. Measured on
this box before the fix: `timeout -s TERM 18` on a guard still booting left 8 more zombies than it found, every one
reparented to PID 1, which never reaps - and the stopped run printed `HARNESS-FAIL ... page.evaluate: Target page, context
or browser has been closed`, which reads like the app failed to boot when nothing had failed at all.

Three places had to change, because the signal never reached the run that owns the browser:

- `scripts/run-under-subreaper.py` sat between the sweep and the run and died on the default action, leaving its child under
  PID 1. It forwards SIGTERM and SIGINT to the child now.
- the harness's subreaper block used `spawnSync`, so the process that received the signal was blocked and could not forward
  anything. The child is spawned instead, the signal is forwarded to it, and its code and signal are still what this process
  exits with.
- the harness closes its browser on SIGTERM/SIGINT, prints one line saying so, and exits 143/130. A run stopped that way is
  not judged: the closed-target error that follows is the close, not the app, so it is not reported as HARNESS-FAIL.

After: the same 18 s kill adds 0 zombies and prints "stopping the run and closing its browser" and "not judged - the run was
stopped by a signal". The guard `tests/round15453-harness-closes-on-sigterm.test.cjs` measures all three - the two lines, no
HARNESS-FAIL, and a zombie count that does not grow - and it fails on the tree without the fix (measured: rc=1, 8 added).
Three guards ran green with the change in place: round13744 (6), round10059 (1), round13809 (6).

A SIGKILL cannot be caught and is not covered: `timeout -s KILL` still leaves its children to PID 1. That is the sweep's
choice of signal, not this file's.

## Four reds from the sweep, run alone on the tip: all four green

Four guards that came back red in the loaded sweeps were run one at a time on the tip (8aca3d205) with nothing else on the
box. All four exited 0 and printed the line they print when they pass:

- `round14966-sleep-five-minute-chip.browser.cjs` - "round 14966 ok: 5 min chip present, arms five minutes, Off clears it"
- `round14167-a-jump-chip-that-cannot-move-says-why.browser.cjs` - "PASS every jump chip answers a press with a sentence -
  13 silent ones now say why, the 2 that answered keep their own words, en and hi"
- `round15133-lyrics-mixed-paste-one-line.browser.cjs` - "round 15133 ok: the mixed-paste toast counts one line without a
  time in the singular"
- `round15094-lyrics-mixed-paste.browser.cjs` - "round 15094 ok: a mixed paste keeps every line and says the times were left
  out"

None of them is an app defect and none goes on a repair list. This is the same lesson as the earlier alone-run table, and it
keeps being worth writing down: a red from a sweep that ran several browsers at once is a claim about the box until the guard
has been run alone on the tip. The four guards here did not even need a second pass - one clean run each was enough.

## The sleep-timer guard was racing its own eight seconds

`round10773-the-timers-end-is-said-on-screen.browser.cjs` came back red twice on the tip (8aca3d205), both times on "the timer
ends and the video pauses". It was the guard, not the app: the end was written before the boot as `now + 8 s`, and the boot
and the file pick can take longer than that on this box. Measured with a probe: the end is still set and the pill is showing
after the boot, and by the time the video is playing the end is gone and the note says "Sleep timer finished." - the timer had
already fired with nothing playing, so the video the guard then played had no timer waiting for it.

Arming it from inside the page is not a door either: the app's storage listener adopts an end from another tab on purpose and
never fires it (the tab that armed it does that), which the probe showed by arming one and watching the pill sit there.

So the guard keeps the only door there is - the saved end read at boot - and widens the window past its own setup: 35 s for
the half with a video playing, polled for rather than slept through, and 14 s for the half with nothing playing, also polled.
Measured after: green, 57 s, both sentences as the app writes them - "Sleep timer finished - paused. Press Play to continue."
with a video playing, and "Sleep timer finished." with nothing playing.

The lesson is the one this lane keeps meeting: a guard that writes a deadline before it does its own setup is measuring how
fast the box booted.

## A second page in the same run was still on eight seconds

`round8920-a-pack-link-says-which-failure-it-was.browser.cjs` came back red while a landing ran, with "page.goto: Timeout 8000ms
exceeded". That timeout is playwright's default, and it is the one reload stopped using in round9625, when a reload was given 60
seconds because a page boot on this box takes about eight. `page.goto` was left behind: a guard that opens one page per case it
tries - round8920 opens one per pack link - dies on its second page whenever the box is busy, and the red names the app.

The harness gives goto the same 60 seconds reload has, and a guard that passes its own timeout keeps it. The guard
`round15517-a-second-page-gets-the-same-room.browser.cjs` measures both halves with a page the harness itself holds for twelve
seconds: the goto returns after 13.6 s instead of throwing at eight, and a goto that asks for 1500 ms still fails at 1500 ms.
Measured red-first: on the tree without the fix the same guard dies with the same "page.goto: Timeout 8000ms exceeded".

What this does not cover: round8920's own red is not only this. Run alone with the fix in place, its pack link still never
raises a toast - the app's import block returns before saying anything, for a pack that would not decode and for one that
decodes to nothing alike. That is a real red on the app, not a false one, and it is not this round's subject.

## A run killed with SIGKILL kept its browser running

The pile of zombies the fleet keeps counting is not made by runs that forget to close a browser. It is made by runs that are
killed and carry on. Measured on this box: `kill -9` on a guard's node process killed the process watching the run and nothing
else - 20 chrome processes, 4 crashpad handlers and the subreaper wrapper were still alive 72 seconds later, still driving a
browser nobody was reading. When that tree finally exits its children land on PID 1, which never reaps them, and the next
sweep pays for it.

The wrapper sits between the sweep and the run, so it is the one place that can notice: it asks the kernel to tell it when its
parent dies (`PR_SET_PDEATHSIG`), and the SIGTERM handler it already has (round15457) forwards that to the run, which closes its
browser and exits 143. Measured after: the same `kill -9` leaves no chrome at all eight seconds later, and the box's zombie
count does not grow.

The guard `round15530-a-killed-run-leaves-no-browser.test.cjs` starts a real guard, waits for its browser to be up and stay up
three seconds, kills the node process outright and watches `/proc` until no chrome is left. Red-first: on the tree without the
fix the same guard fails - the browser stays up for the whole 25 seconds it watches.

What is still not coverable: a zombie whose parent is PID 1 cannot be reaped by anything in this repo. Prevention is the only
lever, which is what this round is.

## The two-timers guard was racing its own nine seconds

`round10714-the-countdown-and-the-sleep-timer-in-order.browser.cjs` came back red on the tip (8aca3d205) on "the sleep timer is
counting before anything ends", with the sleep label already reading "Sleep timer finished - paused. Press Play to continue."
The app was right and the guard was early: the sleep end was written as `now + 9 s` before the reload, and the reload, the fake
player, the load and the wait for the first command take longer than that on this box, so the timer fired on an empty page
before the guard had anything playing.

The end is 30 s out now and the guard polls for the sentence instead of sleeping eight seconds, so the setup fits inside the
window on a slow box. The countdown still comes due first - three seconds after the state change, well inside the window - so
the order this guard exists to pin is unchanged. Measured after: green in 45 s, the second video plays and the sleep timer then
pauses it and says so.

Same shape as round10773 one round earlier, and worth saying plainly: two guards in this family wrote their deadline before
their own setup and measured the box's boot instead of the app.

## The offline-shell guard was holding a fixed port

`round9156-the-offline-shell-carries-the-app-script.browser.cjs` served the repo on port 8461 and died in setup with
`EADDRINUSE` whenever anything else held that port - a sweep and the gate, two lanes, or one earlier run that had not let go.
The red said nothing about the app, and it was the guard's own server: measured on this box, with 8461 held by another
process, the guard failed before it ever opened a browser.

The port is the operating system's to pick now (`listen(0)`), and the route and both page loads read the port it actually got.
Measured the same way: with 8461 still held by another process, the guard passes in 14 s and the worker installs, saves every
script the page names and serves them offline.

This is the port half of the same family as the fixed paths and the eight-second goto: a guard that hard-codes something the box
owns is measuring the box.

## The dock-mini wait was 9 s on a box that needs 7.6

Fourteen guards scroll the page and wait for the dock to become mini, most of them on nine seconds and round15201 on ten. On this
box, alone, that step takes 7.6 seconds - 76 per cent of the budget before anything else is running. Measured with one probe on
one sha, three cases:

- alone: the player's iframe is up 856 ms after the click starts, the click settles at 3.9 s, and the dock-mini step takes
  7654 ms.
- three guards at once: the iframe takes 4.0-4.3 s, the click does not settle inside its 8 s in 3 of 3 runs, and the dock-mini
  step times out in 3 of 3.
- six guards at once: five of the six never boot ("the page did not boot: readyState=loading").

So the wait was not a promise, it was a budget, and it was already nearly spent on an idle box. The fourteen guards ask for 30
seconds now; the click's own 8 s is not touched here (that is w8's round 16018).

The assertion still bites: with the app's own `playerDock.classList.toggle("is-mini", on)` changed to `false` in both places it
appears, `round3557w4-mini-single-slider.browser.cjs` goes red on its own mini wait, and with the bundle put back it passes.
Measured green alone (16.5 s) and in three at once (3 of 3 PASS).

## Two guards pinned a sentence the app stopped painting

Found while asking the service-worker question, on the tip: `round12812-the-note-names-why-the-reload-did-not-work` and
`round12657-the-note-comes-back-when-the-reload-could-not` both came back red on a clean tree, and neither was an app
regression. The note that says a reload did not deliver the build now reads "This page is still on the old version - the new
one did not load. Try Reload now again in a minute." - the app's own translation table carries that sentence with its Hindi
and Gujarati - and 12812 still demanded the old "Could not reach the server." concatenated with its chip.

The app also clips the note's text at about ninety characters - the note element reads "...Try Reload now again in " and the
action sits in its own chip - so a guard that demands one concatenated string cannot pass however the sentence is worded.
12812 reads the reason from the note (a prefix match) and the action from the chip; 12657 reads the sentence from the note.
Both were red before this round and are green after, measured one at a time.

Worth naming as a defect for whoever owns the note: a person meets a sentence that stops mid-word ("...again in "), which
reads as a broken note rather than a clipped one.

## The sentence's source file decides whether a mutation measures anything

Measured on the tip while asking which of the service-worker guards are blind. Mutating the read-back sentence inside
`app-1` left `round12657-the-note-comes-back-when-the-reload-could-not` green, which reads as a blind guard. It is not one.
In English that sentence never comes from a bundle: `index.html`'s own inline read-back passes it -
`tellNewer12528("This page is still on the old version - the new one did not load. Try Reload now again in a minute.")` -
and the copy in `app-1` is the translation table's key, used for the Hindi and Gujarati lines. An instrumented copy of the
guard printed what the page actually loaded after its reload: the bundle it fetched carried the mutation (the mutated
sentence present, the original absent, 10,260,517 bytes), the page had no service worker controlling it, and the shell
cache was `vp-shell-v36`. So the mutation did reach the page; the guard stayed green because the sentence it reads is
passed by the document.

The same mistake made four other guards look blind. Measured one at a time, with the occurrence count printed first:

| guard | mutated file | count | colour |
| --- | --- | --- | --- |
| round12657 the note comes back | index.html | 1 | red |
| round12799 the note waits for the connection | index.html | 1 | red (its wait for the sentence times out) |
| round12557 the reload does not claim the device file came back | index.html | 1 | red (same wait) |
| round12787 the note comes back when the person returns | index.html | 1 | red (same wait) |
| round12962 one sentence one action | index.html | 1 | red (the note's text is no longer the sentence it expects) |
| round12870 the page's own check tries again | index.html | 1 | red (the same sentence) |
| round12812 the note names why the reload did not work | app-1 | 1 | red |
| round14377 | app-1 | 6 | red |
| round14963 the readiness line names the file that is missing | app-1 | 4 | red |

Every guard in that table notices the sentence it reads. None of them is blind to the bundle, and the earlier green
verdicts were measurements of the wrong file. The rule for the next audit: print the mutation's occurrence count, and
confirm the mutated file is the one the app reads that sentence from - for the update note that means `index.html` for the
English sentence and `app-1` for the table that translates it - before reading the guard's colour. A guard that stays
green under a mutation in the file the sentence is read from is a finding; one that stays green under a mutation somewhere
else is a measurement of nothing.

## A guard that could not run, and what it read when it finally did

`round14772-a-reload-that-came-back-on-the-old-build-says-so` had never measured anything. Its tree came from
`process.env.VP_ROOT || '/downloads/vp-13303'`, a copy that existed only on the box the round was written on, so every run
without `VP_ROOT` in the environment failed on ENOENT - and a sweep that cannot start a guard reports nothing about it.
Measured with the default pointed at the tree the guard lives in, it came back red on a clean tip, and the reason was
three separate faults in the guard, none of them the app's:

1. The page's first-boot offline-save toast took the toast slot. The guard's init script set the tour, the preferences and
   the library, but not `vp-offline-told.v1`, so at boot the app said "Saved for offline use. The app opens without
   internet; videos still need a connection." into the one element the note is raised in. The sentence the guard asserted
   was nowhere in the document - a text walk found it once, inside the inline script's own source.
2. The guard never closed the server, so the press reloaded from a live site and nothing made the reload come back on the
   old build - the case in its own name. It closes the server before the press now, the way round12657 does, and waits
   700 ms for the shell to take over.
3. It waited for `waitForLoadState('load')` after the press, which the page that pressed had already reached. It waits for
   the document that comes back to be complete, then 1.6 s for the read-back, which speaks 1.2 s after the load event -
   round 13148's lesson, written down in round12657 and not carried here.

Green on a clean tip after the repair, and red under a mutation of the sentence it reads: with `index.html`'s "still on the
old version" changed to "still on an older build" (one occurrence) the guard fails on "the card says the page is still on
the old build", and the card it prints carries the mutated sentence. Nothing a person using the player can see changes:
the app was right all along, and the guard had never said so.

## The service-worker family is not blind: eight guards, eight mutations

Asked of the guards that register a service worker and name a bundle: which of them would stay green if the app stopped
keeping its promise? Each was measured alone, on the tip, with the mutation's occurrence count printed before the colour
was read - the rule the section above this one paid for.

| guard | sentence it reads | mutated file | count | colour |
| --- | --- | --- | --- | --- |
| round11604 an update that did not touch the worker is still an update | "You have the latest version." | app-1 | 7 | red |
| round12528 an open page is told a new build is ready | "A new version is ready" | index.html | 1 | red (the note never appeared) |
| round12986 the repair control is where the sentence names it | "Offline copy ready" | app-1 | 4 | red |
| round12970 the offline copy is ready only when it is | "Offline copy ready" | app-1 | 4 | red |
| round13014 one action one name | "Offline copy ready" | app-1 | 4 | red |
| round13053 a slow repair is not a broken one | "Offline repair finished" | app-1 | 2 | red |
| round14772 a reload that came back on the old build says so | "still on the old version" | index.html | 1 | red |
| round10102 a saved offline copy plays without the network | "saved offline copies can play without internet" | app-1 | 1 | red |

Eight guards, eight reds, so this family has no guard that passes while blind - the question the audit was opened with.
Two of them took a second measurement to answer honestly. round12528 stayed green under the app-1 mutation because the
sentence it waits for is passed by the document, not by a bundle. round10102 stayed green twice because the first two
mutations tagged the phrase instead of breaking it: `MUTBAN saved offline copies can play without internet` still matches
`/saved offline copies can play without internet/`, and a mutation that leaves the matched text intact measures nothing.
round14772 could not run at all until its tree default was repaired (round 16154), and round13053 needs about 105 s alone
(round 16157 gave it a budget line).

What this does not cover: the guards in the same family whose subject is a cache or a file count rather than a sentence -
round10101, 11304, 11604's sibling checks, 11795, 12410, 12445, 13147, 13169, 9180 - were not mutated here. A guard that
counts what the shell holds needs its own instrument, and the next pass starts from that list.

## The cache guards, measured by breaking the worker

The guards whose subject is a cache or a file count rather than a sentence need a different instrument from the one the
service-worker family used: there is no sentence to change, so the worker itself is broken and the guard is asked whether
it notices. Each mutation's occurrence count was printed first, and the tree was restored between runs.

| guard | mutation in `sw.js` | count | colour |
| --- | --- | --- | --- |
| round11304 the shell keeps only the scripts it names | the prune of app scripts the page no longer names is disabled (`if (APP_SCRIPT.test(p) && namedScripts.indexOf(p) < 0)` gains a `false &&`) | 1 | red (the old bundle stayed in the shell) |
| round12445 three updates leave one bundle in the shell | the same prune, disabled | 1 | red (the shell listed the old bundle as well) |
| round13169 the offline copy is the last whole build | the same prune, disabled | 1 | red (6 !== 5) |
| round10101 the reload swaps the bundle and drops the old cache | the delete of the previous `vp-shell-*` cache is disabled | 1 | red (the old cache was still there) |

Four guards, four reds. One is open: **round9180 the offline shell serves the language pack** stayed green under two
mutations that should have stopped the pack from being saved - first removing `LANG_PACK` from the shell decision in the
fetch handler, then returning early for a language pack before anything is cached - and its own log kept reporting the
pack "saved in the shell cache". So the cache entry it reads is not written by the path those mutations broke; the next
pass has to find where the pack is actually stored (the page's own code, or a worker path neither mutation reached) before
this guard gets a verdict. A guard left green by two mutations in the file it names is either blind or measuring a second
writer, and the row stays open until the two are told apart.

## The open row closed: round9180 has two write-through paths

The row left open above said round9180 stayed green under two mutations in the file it names, and that the guard was
either blind or reading a second writer. It was reading a second writer, and the worker has two of them: the branch that
serves an app script or a language pack (`if (APP_SCRIPT.test(url.pathname) || LANG_PACK.test(url.pathname))`) writes the
pack through, and the generic shell branch below it (`if (!shell) return;` ... `await c.put(key, copy)`) writes the same
request through as well. A mutation in either one leaves the other doing the work.

Measured on the tip, one at a time, occurrence counts printed first:

| mutation in `sw.js` | count | colour |
| --- | --- | --- |
| `LANG_PACK` removed from the script-or-pack branch only | 1 | green - the generic shell branch cached the pack |
| an early return for a language pack in the generic shell branch only | 1 | green - the script-or-pack branch cached it |
| the generic shell branch disabled entirely (`return;` before it) | 1 | red |
| the whole fetch handler disabled (`return;` at its top) | 1 | red |
| both write-through paths broken at once | 1 each | red, and the guard printed an empty cache list: "the pack that was fetched is saved by the shell" |

So round9180 is live, and the two greens before it were measurements of the worker's redundancy rather than of the guard.
The rule this row adds to the register: when two paths write the same cache, a mutation in one of them measures the other
path. Break every path that can do the writing - or the whole handler - before calling a guard blind, and say in the row
which paths were broken.

## A guard that needed a file nobody writes

`round8751-the-dock-stays-while-the-player-is-away` read its device file from `process.env.VP_VIDEO || '/tmp/fix8737.mp4'`.
That path was left behind by an earlier round on one box, and nothing on main writes it, so on a clean tip the guard died
before it measured anything:

```
round 8751: harness error ENOENT: no such file or directory, stat '/tmp/fix8737.mp4'
```

A fixture a guard needs and does not create is a guard that runs only where somebody happened to leave the file. It carries
its own now: a one-second 32x32 video, base64 in the file, written to `os.tmpdir()` at the start and unlinked at the end,
with `VP_VIDEO` still overriding it for a run that wants another file. Measured after the repair: green on a clean tip, and
red when the dock is broken (`lpMini447` renamed in `app-1`, four occurrences) - so the fixture made the guard run, it did
not make it pass.

Two things worth keeping. A missing fixture now says so in its own words instead of a bare ENOENT: run with
`TMPDIR=/nonexistent-dir-xyz` and the guard prints "the guard could not write its own video fixture at ... The dock cannot
be measured without a device file, so this is a missing fixture and not a red about the app." A red that reads as an app
defect when it is a missing file costs the next person an investigation; the sentence is the cheapest part of the fix.

## Three more guards, each asked with the app broken under it

The rows left after the cache pass, closed the same way: break the thing the guard is about, print the mutation's
occurrence count, and read the colour.

| guard | mutation | count | colour |
| --- | --- | --- | --- |
| round11795 a stable bundle name still updates | in `sw.js`, the fallback to the saved copy fires at once instead of after 4000 ms, so a script request is answered from the cache before the network can answer | 1 | red - "the answer is the bundle the network has now, not the saved copy the cache held" |
| round12410 a saved copy survives an update | in `app-1`, `indexedDB.deleteDatabase("vp-offline-media432.v1")` runs at boot, so the shelf cannot keep what it saved | 1 | red - the guard waits for the saved copy's open button and times out, because nothing was saved |
| round13147 a build that renamed only app-4 is an update | in `index.html`, `appScripts13147` keeps only the first name (`names.slice(0, 1)`), so the build is decided by app-1 alone | 1 | red - the chip said "You have the latest version." where the guard expects "A new version is ready - reload the page to use it." |

All three notice the app broken under them, so none of them can pass while lying. round11795's mutation is the exact
promise its round wrote down - network first, the saved copy only as a fallback - and round13147's is the whole point of
its round: a build that renames only app-4 is still a build.

One row of housekeeping, not a defect: round12410 needs a real webm clip at `/tmp/clip.webm`, and it says so in its own
words ("this guard needs a real webm clip at /tmp/clip.webm, and nothing in this repository creates one. Make it with: sh
scripts/make-clip.sh") instead of dying on ENOENT. A sweep on a fresh box still has to run that script first; the message
is the honest half, and round 16222 is what the other half looks like when a guard makes its own fixture.

## Two guards red on a clean main, and only one of them was the guard

Both came in as inherited reds - a landing's gate saw them fail on the base, so neither was that landing's fault. Measured
alone on a clean tip they fail for different reasons, and the difference decides who owns each one.

**round12970-the-offline-copy-is-ready-only-when-it-is was the guard's.** Its broken-copy assertion demanded the sentence
end right after "use Repair offline app." (`...app\.$/`), and round 14963 appended the file that is missing:

```
Offline copy incomplete: 10 of 11 app files saved - use Repair offline app. Missing from the copy: app-1.00a6e25316.js.
```

The guard reads the app's sentence, so it reads the whole of it now: the clause 14963 added is allowed for and still
required to be the only thing after the sentence. Green after the repair, and still red when the sentence it reads is
broken - the same mutation the cache pass used on it ("Offline copy ready" rewritten in `app-1`, four occurrences).

**round9229-a-line-dropped-at-load-is-named is the app's.** Its last check switches the page to Hindi and asks that the
subtitle line be rebuilt in Hindi; it fails with the English line still on screen:

```
a language switch rebuilds the line in Hindi ("Subtitles loaded: bad.vtt (1 line) 1 line ends before it starts. 1 line has no text.")
```

Not a timing artefact: a copy of the guard that waits for `document.documentElement.lang === 'hi'` and then 1.2 s fails
the same way, and the Hindi pack does carry the row ("1 line has no text." -> "1 लाइन में कोई टेक्स्ट नहीं है."). So the
translation exists and the message is not being rebuilt through it. That is the app's to fix, and this round does not
touch it - the row stays open with the measurement above, for whoever owns the subtitle line.

## The row I got wrong: round9229 was the guard's, not the app's

The section above this one said round9229's Hindi failure was the app's. It was mine, and the correction matters more than
the fix: the guard switched language and waited a flat 700 ms, and the measurement behind "not a timing artefact" was a
copy that waited for `document.documentElement.lang === 'hi'` and then 1.2 s - not long enough either.

Measured again, printing the page's own state after the switch: at 1500 ms the line is Hindi -

```
{"lang":"hi","packs":0,"text":"सबटाइटल लोड हुई: bad.vtt (1 लाइन) 1 लाइन खत्म होने से पहले ही शुरू होती है. 1 लाइन में कोई टेक्स्ट नहीं है."}
```

- and `packs: 0` says the Hindi rows that rebuild it come from the bundle, not from a language pack the guard's server
cannot serve. The app rebuilds the line on a language switch; the guard gave it 700 ms to do it.

It waits for the rebuild now (language is `hi` and the line carries Devanagari, up to six seconds) and passes twice in a
row. The guard is still toothless-checked: with `dropNote9229`'s "1 line ends before it starts." hard-coded to English in
`app-5` (one occurrence), the rebuilt line keeps the English fragment and the guard fails on it -

```
a language switch rebuilds the line in Hindi ("सबटाइटल लोड हुई: bad.vtt (1 लाइन) 1 line ends before it starts. 1 लाइन में ...")
```

So the fix made the guard measure the app rather than the box, and it did not make it pass.

The lesson is the one this register keeps paying for: a fixed wait in a guard measures the box it ran on, and a red that
comes from a fixed wait is a claim about the box until the guard is run with the wait replaced by the signal. I read it as
an app defect and wrote that down; the next person should not inherit that.

## A click that waits for a navigation nothing schedules

`round13233-the-paused-clock-waits-three-minutes` came back red on a quiet box with a shape none of the earlier click rows
had: the click landed - `locator resolved to <button id=playBtn> Pause`, `click action done` - and then the guard died on
`waiting for scheduled navigations to finish` after eight seconds. Not a dead control, and not the click's own timeout.

Measured on this box: the click took **7509 ms** while logging no navigation request and no frame navigation at all. The
button is `<button type="button" id="playBtn">`, it submits no form, and the app navigates nowhere when it is pressed - so
Playwright was waiting for a navigation that nothing schedules, and the 8 s ceiling is simply how long that wait lasts on a
box slower than this one.

Both presses take the wait off now (`click({ noWaitAfter: true })`): the first click drops to 4117 ms and the guard passes.
The guard still measures what it was written for - with the app's three-minute gate changed to fire at once
(`if (Date.now() - pclkSince >= 180000)` -> `>= 0`, one occurrence) it fails on "the clock is on screen nine seconds into a
pause, where the chip promises three minutes".

This is a different family from round 16018's click wait: that one is the click's own actionability and timeout, and this
one is the post-click navigation wait. A guard that presses a button which navigates nowhere does not need it, and a box
that is slow enough makes it fatal.

## Changed-guards pass: the newest nine, each run alone

Two hundred and eighty-two `.browser.cjs` files have changed since round 15147's pass, so this is a pass in batches,
newest first, each guard run alone on the tip. Nine green:

`round12840-a-control-stays-inside-its-container`, `round10768-the-answer-to-the-tap-takes-the-line`,
`round16177-the-lock-screen-keeps-the-song-after-a-resume`, `round16223-the-harness-can-boot-a-real-first-boot`,
`round16219-the-pinned-row-is-named-not-called-unwatched`, `round16220-the-queue-hint-names-the-file-limit-in-every-language`,
`round16215-the-save-link-sentence-names-the-file-limit`, `round12663-each-half-of-the-gesture-pad-sits-on-the-side-it-names`,
`round16195-the-clear-note-does-not-call-a-queue-with-a-running-row-cleared`.

Two that a single call cannot judge, and what they say about themselves:

- `round16199-the-queue-share-names-the-queue` carries `// GUARD-BUDGET: 150 s - two boots (English then Hindi), one width
  each at 320 px`. Its budget is honest and longer than one call here allows; the next pass runs it in a detached window
  rather than calling it red.
- `round12731-lane13-the-not-media-line-does-not-invent-a-replaced-file` carries **no** budget line and did not finish in
  110 s. That is the row round 13053 already paid for: a guard with no budget line is one the sweep cannot schedule and the
  next person cannot judge. It needs a measured budget before it is run again.

Nothing here is a verdict on those two: a call that was stopped by its own timeout says nothing about the guard.

## Guards that are green in the afternoon and red after midnight

`round16271-todays-list-ticks-off-a-held-row` and `round16278-todays-list-ticks-off-a-held-row` both seed today's list with `new Date().toISOString().slice(0, 10)` - the UTC
date - and the app builds the day it compares with `getFullYear`, `getMonth` and `getDate`, the local clock. At 01:30 in
Asia/Kolkata those are different days: the app starts a fresh list, the card reads "Nothing on today's list yet.", and the
guard fails on its own premise -

```
(390) the list shows its three videos: {"prog":"Nothing on today's list yet.","rows":0,"doneRows":0,"playRows":0}
```

The same guards passed the same afternoon, when UTC and local were both the 29th. Both seed the local day now, and 16278
passes at 01:34 - the run went on to its second pointer pass and was stopped by the call's own timeout, not by an assertion.

This is the shape the register cares about most: the guard was not red because the app was wrong, and it was not green
because the app was right - it was reporting the clock of the machine it ran on. A day-precise seed has to come from the
same clock the app reads, or the guard is only true for part of the day.

Two more from the same batch, for the next pass: `round16284-a-held-history-match-is-counted` did not finish in 55 s (no
verdict), and `round16285`, `round16286` and `round16283` are green on the tip.

## Changed-guards pass, second batch: eight green and four windows

The pass continues down the recency list, each guard alone on the tip. Eight more green:
`round16285-clear-history-clears-what-the-list-never-drew`, `round16286-two-surfaces-the-card-points-at-have-a-name`,
`round16283-whats-new-rows-name-the-control-they-open`, `round16280-the-restore-toast-names-the-four-lists`,
`round16277-a-note-time-past-the-end-says-so`, `round16275-a-saved-search-listed-twice-is-counted-once`,
`round16268-every-control-has-a-name-and-readable-contrast`, `round16266-a-full-recent-list-rides-the-backup`.

Two in this batch were red and are repaired in round 16348: `round16271` and `round16278`, the today's-list guards that
seeded the UTC day where the app reads the local one. That row is its own section above.

Four carry no verdict here, and the reason is the window rather than the guard:

- `round16284-a-held-history-match-is-counted` did not finish in 55 s.
- `round13020-the-queue-clear-watched-names-the-lock` did not finish in 55 s.
- `round16199-the-queue-share-names-the-queue` declares `GUARD-BUDGET: 150 s`.
- `round12731-lane13-the-not-media-line-does-not-invent-a-replaced-file` declares no budget and did not finish in 110 s.

The last one is the row round 13053 paid for: a guard with no budget line cannot be scheduled by a sweep and cannot be
judged by the next person. It needs a measured budget before it is run again, and until then its colour is unknown rather
than green.

## The window-limited four, each given a whole window

Four guards had been carried as "window-limited" - no verdict, because a batch call gave each of them fifty-five seconds. Run
alone, with the whole window to itself, every one of them finishes and every one is green:

| guard | alone |
| --- | --- |
| `round16284-a-held-history-match-is-counted` | 65 s, pass |
| `round13020-the-queue-clear-watched-names-the-lock` | 72 s, pass |
| `round16264-clear-finished-clears-the-store-too` | 35 s, pass |
| `round16265-the-recent-downloads-list-names-the-row-that-drops` | 43 s, pass |

That is worth saying plainly: "window-limited" was a fact about the batch, not about the guards, and a pass that runs four
guards in one call will keep producing that word for guards that are simply slower than a quarter of a call. One guard per
call, or a budget line the sweep can read, is what turns it back into a colour.

Still open, and for a different reason: `round16199-the-queue-share-names-the-queue` declares `GUARD-BUDGET: 150 s`, which no
call here can give it, and `round12731` is being split into three guards that each fit (its own row above).

## Guards that run at their ceiling

A guard that needs 57 s of a 60 s budget is a guard the sweep will sometimes kill and sometimes not, and the fleet pays for
that in retries. The repo keeps measured costs in `docs/guard-costs.json`, written by `scripts/record-guard-costs.py` from a
sweep document, and `round13475` holds the rule against it: a guard over its effective budget must declare a GUARD-BUDGET at
or above its measured cost.

Read against that record today, the closest to its ceiling is:

| guard | measured | budget | share |
| --- | --- | --- | --- |
| `round13435-car-seek-labels-stay-inside-their-buttons` | 56.9 s | 60 s | 0.95 |
| `round12602-a-corpse-lock-is-broken-from-the-wait` (node) | 18.2 s | 30 s | 0.61 |
| `round13429-library-speed-streaks` | 33.0 s | 60 s | 0.55 |
| `round13448-the-selection-survives-200-percent-zoom` | 31.0 s | 60 s | 0.52 |

That is the whole list the record can support: it holds 26 guards, from one sweep, and there are 342 `.browser.cjs` files.
The other 316 have no measured cost anywhere, so "which guards run near their ceiling" is one sweep away rather than a
question this register can answer by reading. What it can say is that a guard at 0.95 is the first one to convert to
signal-based waits, and `round13435` is that guard.

Two that cannot run at all from a lane like this one, for the record:

- `round16199-the-queue-share-names-the-queue` declares `GUARD-BUDGET: 150 s`. No call here gives a guard 150 s, so it is
  **needs a long window** rather than window-limited, and its colour is unknown until a lane with a longer window runs it.
- `round12731` needed about 115 s and is being split into three guards that each fit (its own row above).

## The ceiling table, read against the budget each guard declares

The table above ranks measured seconds against 60 s, the default a browser guard gets when it declares nothing. Five of the
six guards in it do declare a budget, and two of those declarations are far above the default, so the ranking it gives is not
the ranking the sweep sees. Read against the number each guard writes in its own first line:

| guard | measured | declared | share |
| --- | --- | --- | --- |
| `round13440-the-selection-says-how-big-each-file-is` | 28.4 s | 40 s | 0.71 |
| `round13448-the-selection-survives-200-percent-zoom` | 31.0 s | 45 s | 0.69 |
| `round12602-a-corpse-lock-is-broken-from-the-wait` (node) | 18.2 s | 40 s | 0.46 |
| `round13429-library-speed-streaks` | 33.0 s | 105 s | 0.31 |
| `round13435-car-seek-labels-stay-inside-their-buttons` | 56.9 s | 205 s | 0.28 |

`round13435` was named in that table as the guard at 0.95, and it is not: it declares 205 s and spends a quarter of it. The
0.95 came from dividing 56.9 s by the 60 s default, which is the one number a guard with a budget line is not measured
against. A ratio computed from a default that the guard overrides is a ratio about the default.

`docs/guard-costs.json` cannot answer this either, which is how the mistake got made. Its `budget_seconds` field is the kind
default (60 s for a `.browser.cjs`, 30 s otherwise) written by `scripts/record-guard-costs.py`, not the budget the guard
declares - so every share read straight out of the record is read against the wrong number for the guards that declare one.
The record needs the declared number beside the measured one before it can rank anything; until it has it, read the guard's
first line.

## round13440: the two fixed waits were not the cost

`round13440` was the guard the corrected table puts first, so it was measured alone on this box, one guard at a time, and
its two `waitForTimeout` calls were replaced with signals: the 800 ms after the file loads became a wait for the two queue
rows to exist and carry text, and the 500 ms after the resize to 320 px became two animation frames.

| tree | measured alone | declared | verdict |
| --- | --- | --- | --- |
| before, fixed waits | 61.0 s | 40 s | green |
| after, signal waits | 63.1 s | 40 s | green |

The change is right and it saves nothing measurable: the two waits were 1.3 s of a 61 s run. A probe of the guard, printing
the clock at each step, says where the time is:

- 13.6 s before the first pass starts - the harness's own startup, browser launch and static server;
- 13.8 s for pass one: `boot()` 6.3 s, `setInputFiles` 2.0 s, the ready wait and the rows 2.5 s, the 320 px rows 2.5 s;
- 15.0 s between the passes - the harness relaunches the browser with a coarse pointer because the guard measured at 320 px;
- 20.7 s for pass two: `boot()` 8.1 s, `setInputFiles` 2.5 s, the rows 7.1 s, the 320 px rows 2.4 s.

So 28 of the 63 s are the harness's two launches, and the guard's own work is 35 s across the two passes it is made to run.
The 40 s declaration was written for one pass of that work ("two files loaded, one row read, and the same row measured at
320 px") and the harness makes it two. On this box, with 64 zombie processes and one CPU, the same guard reads 61 s against
that 40 s declaration, and it read 28.4 s when the record was taken.

That is not this guard's defect, and it is not only this guard: 1,421 of the 7,172 `.browser.cjs` files set a viewport, and a
guard that sets one is run twice by the harness. For those guards a measured cost carries two boots and two launches, so the
budget they declare has to cover both, and a ratio against a one-pass declaration overstates the guard's own weight. The
honest next step for this family is a budget that counts the passes, or a harness that reports the passes it runs as part of
the cost - not a hunt for fixed waits inside guards whose time is mostly not theirs.

The red-first check for the new waits: with `app-3.d8e0cbfe90.js` painting no size in the row, the guard fails on its own
sentence - `the first row does not say how big its file is: 01 Quiet-map demo.mp4 Remove` - so the wait does not swallow the
diagnosis the guard exists to give.

## The record says which budget it measured against

`docs/guard-costs.json` carried `budget_seconds` as the kind default - 60 s for a `.browser.cjs`, 30 s otherwise - for every
row, whether or not the guard declared its own. Twenty-three of the twenty-six rows name a guard that declares a budget, so
for those rows the number in the record was not the number the guard is measured against. That is how the ceiling table
above ranked `round13435` at 0.95: 56.9 s against a default it overrides with 205 s.

`scripts/record-guard-costs.py` writes `declared_seconds` beside the measured cost now, and `budget_seconds` is the budget the
guard is actually measured against - the declared number when there is one, the kind default when there is not. `--backfill`
fills the rows a record already holds, without a sweep, and the record in this round was backfilled: twenty-three of the
twenty-six rows declare their own budget.

`tests/round13475` reads the record's own number instead of re-deriving it, and fails when the record and a guard's header
disagree - the record would be ranking that guard against the wrong budget, which is the defect this field exists to stop.
Checked with the record made to say 60 s for `round13435`: the guard fails with
`the record and these guards disagree about the budget they declare`, and passes again with the record restored.

## Eleven measured guards, and a writer that only half read the header

The record held 26 of the 6,841 `.browser.cjs` files, so the next batch measured eleven more: the newest guards that were not
in it, one at a time on this box, each killed at the budget its own first line declares. All eleven are green.

| guard | measured | declared | share |
| --- | --- | --- | --- |
| `round16411-an-already-lined-up-playlist-says-so` | 45.2 s | 60 s | 0.75 |
| `round16426-a-dead-connection-is-named-at-once` | 76.4 s | 110 s | 0.69 |
| `round16403-clear-this-day-leaves-the-other-day` | 75.9 s | 110 s | 0.69 |
| `round16425-a-repeat-limit-belongs-to-its-loop` | 39.0 s | 60 s | 0.65 |
| `round16424-a-removed-waiting-row-still-says-what-waits` | 28.4 s | 60 s | 0.47 |
| `round16428-the-select-panel-drops-ticks-whose-rows-are-gone` | 27.5 s | 60 s | 0.46 |
| `round16396-the-subscriptions-import-names-the-rows-it-skipped` | 24.2 s | 60 s | 0.40 |
| `round16394-the-empty-shelf-names-the-chip-it-means` | 22.5 s | 60 s | 0.38 |
| `round16419-notes-stay-with-their-video` | 41.4 s | 120 s | 0.34 |
| `round16412-the-language-card-takes-the-mouse-too` | 13.2 s | 60 s | 0.22 |
| `round16397-the-five-remaining-keys-say-youtube-in-the-sheet` | 7.6 s | 60 s | 0.13 |

None is over 0.8 of its declared budget, so none is next. The batch was asked for twelve and measured eleven: the loop that
read the list used `while read`, the list was written without a trailing newline, and the last line was dropped without a
word. A batch that says how many it will measure and then measures one fewer is the same silence this register keeps
finding - the count is the check.

The row above says the recorder writes the declared budget beside the measured cost. It did that on `--backfill` and not on
the sweep path, which is the path a night's measurement actually takes: the first run of this batch wrote eleven rows with
`budget_seconds: 60` and reported two guards over budget that are not over it - `round16403` at 75.9 s and `round16426` at
76.4 s, each declaring 110 s. Both paths read the header now, and the same sweep document writes 110 for both and leaves the
over-budget list empty.

The check that was missing is the plain one: a writer has more than one path, and a round that changes what a writer records
has to run every path that writes before it calls the change done. The carry check in that round tested `--backfill`, which
is the path the round happened to use.

## Fourteen more measured alone, and the box the first measurement ran on

The record held 37 of the 6,860 `.browser.cjs` files, so fourteen more were measured: the newest guards not in it, one at a
time, each killed at the budget its own first line declares. All fourteen are green, and none is over 0.8 of its budget.

| guard | measured | declared | share |
| --- | --- | --- | --- |
| `round16491-a-retry-chip-that-does-nothing` | 85.9 s | 110 s | 0.78 |
| `round16486-the-import-line-names-the-saved-sessions` | 40.7 s | 60 s | 0.68 |
| `round16392-a-moments-link-that-could-not-be-copied-says-so` | 33.5 s | 60 s | 0.56 |
| `round16472-a-bundle-restores-one-file-per-transaction` | 31.5 s | 60 s | 0.53 |
| `round16478-the-frame-save-says-what-it-did` | 30.9 s | 60 s | 0.52 |
| `round16473-the-armed-clear-chip-keeps-focus` | 51.4 s | 120 s | 0.43 |
| `round16477-the-download-list-export-that-was-swallowed-says-so` | 24.5 s | 60 s | 0.41 |
| `round16490-the-moments-export-that-was-swallowed-says-so` | 23.7 s | 60 s | 0.39 |
| `round16493-the-continue-watching-export-that-was-swallowed-says-so` | 23.6 s | 60 s | 0.39 |
| `round16485-a-history-row-removed-in-one-tab-stays-removed` | 23.2 s | 60 s | 0.39 |
| `round16488-the-vtt-save-says-what-it-did` | 20.2 s | 60 s | 0.34 |
| `round16489-the-note-to-moments-press-names-what-it-skipped` | 29.8 s | 90 s | 0.33 |
| `round16480-alt-z-drives-the-import-undo-chip` | 17.9 s | 60 s | 0.30 |
| `round16479-the-language-card-lets-the-page-through` | 7.8 s | 60 s | 0.13 |

`round16392` is the guard my last batch dropped, and it is also the row that shows what a measurement is worth. Its first run
here recorded `rc=124` at 60.2 s - a guard that did not finish inside its own 60 s budget - and alone on a quiet box the same
guard finishes in 33.5 s. The difference was my own instrument: a sandbox restart after the first launch left two measurement
loops running at once, so two guards were booting a browser on one CPU together. The `rc=124` was a fact about the box,
exactly as a red from a loaded sweep is.

Two habits from that, both in the loop rather than in this note: a batch prints the number it will measure and the number it
did, and a second launch looks for a first one before it starts. The record is what the next person reads, and a number
written from a contended box is worse than no number, because it looks like a measurement.

## A guard that never declared a budget, and thirteen that did

The batch measured the newest guards that were not in the record. Thirteen went in; one did not, and both halves are worth
reading.

| guard | measured | declared | share |
| --- | --- | --- | --- |
| `round16510-the-compare-panel-names-the-playlists-that-exist` | 103.0 s | 110 s (declared now) | 0.94 |
| `round16500-a-copied-error-names-the-link-that-failed` | 86.3 s | 110 s | 0.78 |
| `round16454-the-broken-copies-chip-asks-first` | 35.0 s | 60 s | 0.58 |
| `round16466-the-frame-save-says-what-it-did` | 30.8 s | 60 s | 0.51 |
| `round16461-the-welcome-tour-says-its-step` | 72.7 s | 150 s | 0.48 |
| `round16494-the-remove-all-confirm-names-the-bytes-that-exist` | 28.9 s | 60 s | 0.48 |
| `round16495-the-more-entries-button-keeps-focus` | 54.8 s | 120 s | 0.46 |
| `round16502-a-broken-row-has-no-live-chips` | 25.8 s | 60 s | 0.43 |
| `round16471-the-double-chip-says-when-the-loop-is-at-the-end` | 25.0 s | 60 s | 0.42 |
| `round16511-copy-undo-forgets-the-copy` | 80.7 s | 200 s | 0.40 |
| `round16475-a-watch-later-row-removed-in-one-tab-stays-removed` | 23.5 s | 60 s | 0.39 |
| `round16469-a-text-file-export-that-the-browser-swallowed-says-so` | 23.4 s | 60 s | 0.39 |
| `round16463-the-sound-export-says-what-it-did` | 16.1 s | 60 s | 0.27 |

`round16510-the-compare-panel-names-the-playlists-that-exist` declared nothing, so a sweep gave it the 60 s kind default and
killed it at 60.1 s - `rc=124`, a guard that looks like it cannot finish. Alone with a longer window it passes in 103 s. That
is not a slow guard, it is a guard that was never schedulable: the same shape as round13053, which declared 30 s for a run
that needs 180 s. It declares 110 s now, and the record reads 103 s against that.

`round16505-the-save-chip-at-the-cap-says-why` is red on a clean tree in 11.6 s: `ENOENT: no such file or directory, stat
'/tmp/rs3/aa.mp4'`. Nothing in the repository writes that file - it is the round12410 class, a guard that needs a fixture
nobody makes - so it has no colour at all on a fresh box, and it is deliberately not in the record: a cost of 11.6 s would
record a failure as a measurement. Giving it its own fixture, the way round16222 did for round8751, is the next round.

Thirteen of the fourteen measured are green and none is over 0.8 of its budget: the closest is
`round16500-a-copied-error-names-the-link-that-failed` at 86.3 s of 110 s (0.78).

## The guard that read a file nobody writes now carries its own

`round16505-the-save-chip-at-the-cap-says-why` fed the shelf a device file at `/tmp/rs3/aa.mp4`. Nothing in the repository
writes that path, so on a fresh box the guard died in 11.6 s with `ENOENT: no such file or directory, stat '/tmp/rs3/aa.mp4'`
before it measured anything: no colour at all, the same class as round12410 and the reason round16222 exists.

It carries its own one-second 32x32 video now - the same bytes `round8751` uses - makes `/tmp/rs3` itself, and removes
nothing, so a second run finds the file already there. With the fixture it passes in 31 s and declares `GUARD-BUDGET: 60 s`,
which it did not declare at all before.

The row matters because of what the guard was doing before: it was not red about the app, and it was not green about it
either. A guard whose first act is to open a file nothing writes measures the box's history, not the page.

## Thirteen more, and a budget my own instrument read from the wrong line

| guard | measured | declared | share |
| --- | --- | --- | --- |
| `round16534-w17-the-look-reset-says-so` | 51.4 s | 60 s | 0.86 |
| `round16520-playlist-files-keep-a-non-latin-name` | 51.4 s | 60 s | 0.86 |
| `round16512-the-resumes-undo-says-where-it-went` | 48.4 s | 60 s | 0.81 |
| `round16514-the-search-line-counts-playlists-as-playlists` | 42.6 s | 60 s | 0.71 |
| `round16518-a-loop-that-stops-stops-on-b` | 37.3 s | 60 s | 0.62 |
| `round16513-the-word-drives-the-offer-and-the-drawn-rows` | 33.1 s | 60 s | 0.55 |
| `round16525-the-two-workbench-sections-say-their-names` | 64.6 s | 120 s | 0.54 |
| `round16484-done-leaves-pick-mode-and-says-so` | 75.9 s | 150 s | 0.51 |
| `round16523-remove-quick-opens-reaches-the-rows-the-size-set-aside` | 120.0 s | 240 s | 0.50 |
| `round16429-the-link-error-fits-both-buttons` | 90.0 s | 180 s | 0.50 |
| `round16532-w17-the-preset-save-hands-the-field-the-focus` | 21.5 s | 60 s | 0.36 |
| `round16528-w17-the-imports-answer-a-reader-too` | 16.2 s | 60 s | 0.27 |
| `round16527-a-running-queue-row-offers-cancel-at-once` | 15.3 s | 60 s | 0.26 |

Three of these sit close to their ceiling without crossing it: `round16534-w17-the-look-reset-says-so` and
`round16520-playlist-files-keep-a-non-latin-name` at 0.86 of 60 s, `round16512-the-resumes-undo-says-where-it-went` at 0.81.
They are the next candidates for a signal-based pass, and none of them needs a budget change yet.

The row to read is `round16523-remove-quick-opens-reaches-the-rows-the-size-set-aside`. The batch recorded it as `rc=124` at
60.2 s - a guard that cannot finish - and alone with a longer window it passes in 120 s against the 240 s it declares. The
declaration is on line 10 of the guard, inside its leading comment block, and my measuring loop read `head -1`. So the loop
gave a 240 s guard the 60 s default and killed it, and the record would have said the guard was the problem.

Both readers in the repository already do this right: `scripts/sweep-guards.py` searches the first 4000 characters of the
guard and `scripts/record-guard-costs.py` reads the leading comment block, which is why the record that came out of this batch
carries 240 s for that guard rather than 60. The instrument that was wrong is the loop this lane runs by hand, and it reads
the leading lines now. The lesson is the one this register keeps repeating from the other direction: a number is only worth
the instrument that took it, and the instrument is not the repository.

## The budget I set was the tightest thing in the record

`round16510-the-compare-panel-names-the-playlists-that-exist` got its first budget last round: 110 s, from one 103 s
measurement. That is 0.94 of the budget on the best run, which is the defect this register names in round13053 - a guard the
sweep kills on any box that is not quiet.

Measured alone three times: 103 s, 103 s, 99 s. The guard is steady, so the number is right and the headroom was wrong. It
declares 150 s now, the same declaration `round16534-w17-the-look-reset-says-so` carries for its own two boots, and the
reasoning is in the line.

The mistake behind it is worth its own row because I made it twice. The batch table in the previous round ranked guards by
measured seconds over the budget the loop killed them at, and the loop read `head -1`, so every guard that declares its budget
further down the file was ranked against the 60 s default. Two of them - `round16534` at 51.4 s of 150 s and `round16520` at
51.4 s of 90 s - were reported as near their ceiling when they are at 0.34 and 0.57. The record itself was right the whole
time, because the recorder reads the leading comment block; the table I read to the register was not.

The rule: a share is measured against the number the guard declares, and that number is read the way the record reads it -
never against the budget an instrument happened to use.

## A promise whose guard could not run, and the guard that can

The Focus card promises "Long break every 4 rounds (3x longer)". `round10718-the-long-break-comes-every-fourth-round` measures
it by running three whole rounds first, and on this box one simulated minute of that card costs about 7 s of wall time:
measured 60 simulated seconds at 7.1 s and 180 at 20.3 s. So 10718 needs nine to ten minutes of clock, which is longer than
any window this fleet gives a guard - it died at its 60 s budget and had still printed nothing at 240 s. The promise was not
wrong; it was unmeasured, which reads the same in a green suite.

The card keeps its rounds in `vp-focus.v1` as `{ day, rounds, pick, auto, long312 }` and reads them on load, so the fourth
round can be reached without running the first three.
`round16647-the-fourth-round-breaks-long-from-a-seeded-three` seeds `rounds: 3`, the long break on and the 15/3 plan, starts the
card, and measures exactly what the promise says: the round it starts is a focus round, the fourth round's break says "Long
break", it starts at 09:00, the toast names it, the video is paused under it, and when it ends the card is back on Focus with
four rounds counted. It passes in 224 s alone, and it declares 220 s - the three rounds it does not run were about 315 s of
that clock.

Round 17142 re-formed `round10718` the same way and closed the last gap in it: it seeds the three rounds, then jumps the
card's clock with `p.clock.fastForward` instead of `runFor`, so the card's 500 ms interval fires once per jump instead of once
per tick - about 8300 callbacks saved. Measured on the tip: 16 s clean, and two mutations of the rule in `index.html` go red
in the same 16 s - `begin("break", isLong312 ? 3 : 1)` to `begin("break", 1)` reads "Break" at 03:00, and `rounds % 4 === 0`
to `rounds % 4 === 1` puts the ordinary break on the fourth round. The length is held honestly too: eight minutes in it is
still "Long break" with a minute left, and the toast, the pause and the return to Focus are asserted. `round16647` says the
same thing in 224 s; 10718 is the one a lane can afford.

## "Rewind on resume" did nothing for a local file

The setting promises that a half-watched video comes back a few seconds early: chips 5s / 10s / 30s in `vp-rewback.v1`,
default 10, and `resumeStart()` returns the saved place minus that number when the place is 20 s in or more. It is called
from two places - the Continue-watching card's Go for a YouTube id, and the library's previous-item path - and from nowhere on
the path a local file takes. A file's card opens the file picker and leaves the record alone (round 15006, so cancelling
loses nothing), and the picker's own restore was exact. Measured on the base: rewback 5, played to 20.0 s, paused, reloaded,
picked the same file, and it came back at 20.00 with the note "Back at 0:20 - the place you left this file".

The file path rewinds now, under the same 20 s rule, and the note's Undo goes to the exact place the person left instead of
the start - the rewind is only safe because that Undo is there. The note names the place it actually came back to.

`round@N@-a-file-resume-rewinds-and-undo-returns-the-exact-place` measures the three cases: a place under 20 s comes back
exact (8 s, 5 s chosen, still 8 s), a place past it comes back the chosen seconds early (20 s, 5 s chosen, 15 s), and the Undo
returns the exact place (20 s). It passes in 46 s and declares 90 s. Red-first: on the base tree it fails on the second case
with "expected about 15 s, read 20".

## The guard my own round left red, and what it was holding

Round 16673 made a local file's resume rewind and sent the note's Undo to the exact place. Two things went with it that the
round did not carry, and both were found by running `round16512-the-resumes-undo-says-where-it-went` on the tip it landed on:

- the Undo's confirmation said only "Undo", so the one sentence round 16512 exists to protect - the undo reports where it put
  the playhead - was gone on this path. It says "Back at 0:09 - the place you left this file." now, the app's own translated
  sentence, with the exact place in it;
- the guard's case B still pinned the old promise ("puts the playhead back at the start"), so the round that changed the
  promise left its guard red. The guard holds the new one now: the playhead lands at the place the person left, and the note
  names it.

The rule this is the second instance of in this lane: a round that changes what a control does has to run the guards that pin
that control, not only its own new guard. The landing gate runs the guards that name the files a round touches, and a bundle
round touches one bundle - so the guards that pin the behaviour inside it are exactly the ones nobody runs.

## Three guards that simulate time, and one of them runs here now

The rewind promise is the one this lane has been measuring by hand, so the guards that pin it were run on the tip that carries
round 16720. None of them finishes:

| guard | declares | measured alone here |
| --- | --- | --- |
| `round10700-the-rewind-after-a-long-pause` | nothing | 28 s since round 17214 - green, and red under both mutations of the rule |
| `round12729-a-pin-that-the-rewind-waits-for-the-30-second-pause` | 110 s since round 17231 | 84 s - green, and red under both mutations of the rule |
| `round10718-the-long-break-comes-every-fourth-round` | nothing | 16 s since round 17142 - green, and red under both mutations of the rule |

The reason is the same in all three: they drive the app's own clock forward with a fake timer, and that card costs about 7 s of
wall time per simulated minute - measured directly, 60 simulated seconds in 7.1 s and 180 in 20.3 s. A thirty-second pause is
cheap; the guards around it are not, because each also boots the page, picks a file and reads the result twice.

So the promise these three guards exist to protect has had no colour in this fleet. What it has instead is a measurement:
the 30 s threshold holds (a 20 s pause does not rewind, a 32 s pause rewinds by the chosen number), the chips write and paint,
and the file path now rewinds with the exact-place Undo (rounds 16673 and 16720, with `round16673` as the guard that runs in
46 s). `round16647` is the model for the other three: seed the state the app reads and measure one step instead of the whole
rhythm.

None of the three declares a `GUARD-BUDGET`, so a sweep gives each the 60 s default and kills it - the round13053 and 16510
shape. They need re-forming, not a bigger budget: a budget that covers nine minutes of clock is a budget no sweep will ever
give them. Round 17142 re-formed the third one: `round10718` seeds the three finished rounds and jumps the clock instead of
replaying it, and now finishes in 16 s. Round 17214 re-formed the first: `round10700` jumps the 31 second pause instead of
replaying it and pins the second it paused at with the fixture's own hold, and now finishes in 28 s - green, and red under
both mutations of the rule (the 30 second threshold to 0 lets a five second pause rewind, and the picked seconds to 1 sends
99.75 where the promise says 95.75). Before the hold, the app's clock drifted between deliveries and the seek carried the
drift - measured 98 where the promise says 95.75 - which is why the guard pins the time it paused at. `round12729` was the last one
still waiting, and round 17231 re-formed it too: the four cases jump their breaks instead of replaying them and pin the
second the video sat at with the fixture's own hold, so it finishes in 84 s with a 110 s budget - green, and red under both
mutations (the 30 second threshold to 29000 lets a 29 second break rewind, and the picked seconds to a fixed 5 puts the 10 s
chip on 55 as well). All three guards that simulate time now have a colour.

`round16647-the-fourth-round-breaks-long-from-a-seeded-three` is redundant since round 17142: it measures the same promise as
`round10718` in 224 s, over any lane's budget. It stays in the tree as the slow path, and this register keeps its row so
nobody re-forms it a second time thinking it was never done.

## The 30-second rule gets a guard that runs

`round12729-a-pin-that-the-rewind-waits-for-the-30-second-pause` pins "After a pause of 30 seconds or more, Play goes back a
few seconds" through the fake player. It did not finish for a long time - killed at 120 s, then alone at 300 s with no verdict
and no output - so the rule had no guard that runs, the state this register keeps calling a promise with no colour. Round
17231 re-formed it: 84 s, a 110 s budget declared, and both mutations of the rule red.

`round16774-the-rewind-waits-for-the-30-second-pause-on-a-file` measures the same rule on the real path with real seconds: with
the row set to 5 s, a 31 s pause comes back 5 s earlier and a 20 s pause does not go back at all. It passes in 80 s and
declares 120 s. Red-first: with the row set to 10 s instead of 5, the same guard fails - "a 31 s pause goes back the 5 s the
row has picked (paused at 8.58, played on at 8.95)".

It is a second guard for a rule that already has one, and that is the point: the first one cannot run, so the rule had nothing
behind it. If round12729 is ever re-formed the way round16647 was, this one can go.

## A guard that pinned a translated sentence, and the promise it was really about

Eight old guards run on the tip, one at a time: seven green, one red. The red was
`round1908-hi-volume-5-button`, and it is the stale-pin shape in its plainest form. The guard asserted the Hindi label word
for word - `आवाज़ 5 प्रतिशत करें` - and the app says `वॉल्यूम 5 प्रतिशत करें` now. The button did not change what it does; the
word for volume did.

A guard that pins a sentence is right to, when the sentence is the subject. Here the subject is the promise in the button's
own name: it sets the volume to 5 percent. The repair pins the number and the action in the label (`5 प्रतिशत`) and then
presses the button and reads the player's volume: about 0.05, from 0.8. Red-first for the new half: with the same guard
clicking the 25 percent button instead, it fails - "the button sets the volume to about 5 percent (now 0.25)".

The eight, for the record: `round349`, `round783-gain-privacy`, `round1908-hi-volume-5-button` (the red),
`round5579-queue-filter-knows-the-operators`, `round8658-a-queued-link-and-the-one-behind-it`,
`round10086-overlap-row-two-names-and-a-count`, `round13437-the-pad-reads-two-taps-as-one-only-when-they-are-close`,
`round16773-w17-the-percent-jumps-move-a-device-file`. All eight finished inside the budget they declare, between 18 and 36 s.

## The inbox emoji became an SVG, and two guards pinned the emoji

The Archived chip draws its icon as `<span class="vp-ic"><svg aria-hidden="true">...</svg></span>` now, so the chip's
`textContent` is " Archived" - the words, without the 📥 the app used to write into the text. Measured on the tip:
`{"text":" Archived","kids":["SPAN:","#text: Archived"],"aria":"Show or hide the archived shelf"}`.

`round10136` and `round10137` compared the chip's text against `'📥 Archived'` and `'📥 Archived (1)'`, so both were red on a
change that kept every word and every count - the shelf still lists the row, the chip still counts it, the heading still says
"Archived (1)". They compare the words now, and both pass in about 20 s each.

Thirteen `.browser.cjs` files still mention 📥; the two repaired here were the ones that compared it. The rest read it another
way (or not at all) and were not touched - the next spread that finds one red on the same shape gets the same repair.

The class, for the next reader: an icon that moves from text into markup changes `textContent` and leaves the accessible name
alone. A guard that pins the words keeps working; a guard that pins the emoji is measuring the markup, not the promise.

## A guard named for 3000 seconds that could not tell 3000 from 5

`round3003-forward-3000-seconds-button-click` is named for the number in the button, and what it measured was the
button reaching the end of the file. The fixture is a two-second WAV (`round799-sqrt-fixture`), and the handler is
`Math.min(v.duration || 0, (v.currentTime || 0) + 3000)`, so every step of 1.7 s or more lands on the same position.
Measured on the base bundle: with the step changed from 3000 to 5 in `app-3`, the guard still passed - `after=2`, the
end of the file, exactly as before the change.

The repair takes the media element's clock out of the way: `duration` reads 100000 and `currentTime` records what the
handler writes to it, so the guard reads the number the button asks for, 3000.3, instead of where the file ends up.
Red-first: with the same 3000-to-5 mutation in place, the repaired guard fails - "the button moves the file forward the
3000 seconds its name says (asked for 5.3)". The clamp half stays: on the real two-second file the click still lands at
the end.

The shape to look for elsewhere: a guard whose subject is a step, an offset or a duration, run against a fixture
shorter than the step. The position it asserts is the clamp, and the number in its name is unchecked. Measured here on
this one guard; the rest of the "N seconds" seek family in `tests/` has not been mutation-tested, so the others are
suspect, not proven.

Its sibling `round3002-forward-3000-seconds-button` reads the button's text and never presses it, which is the label
half of the pair by design. It is green and it stays.

## 103 seek buttons whose numbers nothing checked

97 click guards cover the "N seconds" seek family. Every one of them measures the button reaching an end: forward
asserts `currentTime >= duration - 0.3`, back asserts `currentTime < 0.2` from 1.5. The fixture is a two-second WAV
(`round799-sqrt-fixture`), so any step above about 1.7 s lands on the same position, and the number in the button's name
is never read. `round1803-back-15-seconds-button-click` and `round1851-back-3-seconds-button-click` are the same file
apart from the button id, and both pass on the same measurement.

Measured on the base bundle: every seek constant in `app-3` set to 7 s (40 forward handlers, 59 back). Six of the 97
guards re-run alone under that mutation - back 15, back 300, back 6000, forward 15, forward 300, forward 6000 - all six
stayed green, between 19 and 25 s each. The other 91 are the same shape and were not run; this is measured on six and
inferred for the rest.

`round16886-every-seek-button-asks-for-the-number-in-its-name` covers the whole family in one boot instead of 97 repairs.
It stubs the media element (duration reads 100000, `currentTime` reads 50000 and records what is written), clicks every
`lpFwd<N>Btn` and `lpBack<N>Btn` the page has, and asserts each asks for the number in its own id in the right direction.
Clean: 103 buttons, 0 wrong, 45 s, declares 120 s. Under the same all-steps-to-7 mutation: 98 of the 103 wrong. It also
fails when the page offers fewer than 100 of these buttons, so it cannot go quiet by finding nothing.

The old guards stay: their clamp promise is real and they check it. They are named for a number they never read, which is
now the family guard's job. The shape, for the next reader: a family of guards that each drive one control and assert a
clamp will pass whatever number the control carries - one guard that reads the number covers all of them.

## Three families whose numbers are real, measured by mutation

The seek family above was blind because its guards assert an end and never the number. Three other families were checked
the same way - break the number in the app, re-run one guard, see whether it notices - and all three went red:

- **volume** (121 guards): the half button set to `v.volume = 0.4` instead of `0.5`. `round1347-volume-half-button-click`
  red in 19 s, "expected 0.5, actual 0.4".
- **speed**: the speed-up step `+ 0.25` changed to `+ 0.5`. `round1259-speed-up-button-click` red in 22 s, "actual 1.5,
  expected 1.25".
- **sleep timer** (46 guards): the chip still labelled "5 min" armed six minutes (`[5, "5 min"]` to `[6, "5 min"]`).
  `round14966-sleep-five-minute-chip` red in 36 s, "the label counts down from five minutes, got: Pauses in 5:59
  (07:34 AM)".

The sleep one is the label-against-behaviour case in a single line: the chip said five and the timer ran six, and the guard
noticed. That is the contrast that matters - the same one-number drift in the seek family would have passed 97 guards.

One guard per family was measured, not all 121 / 308 / 46. What the rest share is the shape, and the shape is the rule for
telling the two kinds apart when reading a guard: a number in the assertion (`0.5`, `1.25`, `4.5 to 5.5 min`) is a guard
that can fail; an end (`>= duration - 0.3`, `< 0.2`) is a clamp and will pass whatever the control carries.

## A reminder that fell out of the card in silence

The reminder card's hint promises "Up to 5 reminders stay saved on this device, ride your backup". `clean517` drops a row
whose time is more than seven days past, and `read517` cleans before every render, so a reminder that came due while the page
was closed and that nobody acted on stops being listed a week later with no word. The row stays in `vp-remind517.v1`,
invisible, until the next add or cancel writes the cleaned list back - then it is gone for good.

Measured on the base bundle with two rows seeded, one eight days past and one an hour ahead: the card listed only the future
one, the store still held both, and nothing on the card mentioned the other. The person's only clue was a reminder that
quietly stopped existing.

`round17080-a-reminder-older-than-a-week-says-so` seeds the same two rows and requires the card to say what it dropped and
how many, and to keep listing the one that is still ahead. The card shows "Reminders older than a week were dropped: 1." in
the app's own translated sentence, above the list. Red-first: on the base bundle the line does not exist and the guard fails
at "the card says a reminder was dropped for being older than a week".

The cleaner still drops the row - a reminder from eight days ago is not something to fire - but it says so now, which is the
rule this register keeps arriving at: a thing the app takes away without a word reads as a bug even when the rule behind it
is right.

## The import gained a preview, and the guard that never pressed it

`round8132-reminders-say-what-was-left` was red on every tip - "the line names how many came back: (the line never
appeared)" - and it was not the app. Round 243 put a preview between the change event and the import: the event raises
`#vpAskBg`, and nothing is written until a person presses Import there. The guard dispatched the change event and read a line
that could never come, so it reported a broken restore for a flow that had gained a confirm step.

Measured before the repair: driving the input with the change event alone leaves `#libBackupMsg` empty and the reminder store
untouched, by every route I tried - an overridden `files`, a `DataTransfer` assignment, and Playwright's `setInputFiles`.
Driving it through `#libImport` with the file chooser gives the same nothing, because the preview is waiting for an answer.
The guard presses Import now, and the same backup lands: "Reminders restored: 2. Not restored: 3 - 1 older than a week, 1
more than 30 days ahead, 1 not a usable reminder." in 28 s.

The rule, next to the ones about sentences and tolerances: a guard that drives a control which later grew a confirm step goes
red for a reason that is not the app's, and the red looks exactly like a product break. `round10146` already knew the preview
exists; this guard was written before it.

## Four break chips, and the guard that read one of them

The Break reminder offers four chips - 15, 30, 45 and 60 minutes - and promises "Suggests a rest after this much active
watching." `round10736-the-break-chips-are-the-number-the-card-counts` is named for exactly that promise and reads one chip:
it clicks 30 min only to show that ten minutes of watching raises nothing, then clicks 15 min and measures the fire point
there.

Measured with the chip arming cut to `Math.min(n, 15)` in `index.html`, so the 30, 45 and 60 chips all count fifteen minutes
while the store still says what the chip says: `round10736` stayed GREEN in 25 s, and the new
`round17263-every-break-chip-fires-at-the-minutes-it-names` went RED in 25 s - "nothing is asked at 29 minutes of watching
against the 30-minute choice: {up: true}". Three of the four numbers could have been anything.

The new guard drives all four chips in one boot with the card's own tick (`window.__vpBreakTick`) and a stepped `Date.now`,
the driver `round10736` already uses. For each chip: the chip writes its own number to `vp-break.v1`, nothing is asked one
minute short of it, and the card is up two minutes past it, with its own words. It asserts it drove all four, so it cannot go
quiet by finding none. Clean: 29 s, 0 wrong. Under the same mutation: red at 25 s on the 30-minute chip.

`round10736` stays - its clamp promise and its "changing the chip starts the count again" case are real, and it is the guard
that measures the restart. What it never read is the other three numbers.

## The guard that waited for the value it fills afterwards

`round9334-a-channel-speed-the-device-refused-is-not-announced` and `round9335-a-channel-quality-the-device-refused-is-not-announced`
were both red on every tip with the same sentence - "the speed chip never got a title within its timeout", "the quality chip
never got a title within its timeout" - and neither was the app. The chip's `title` IS the channel name (`chSpeedBtn.title =
n ? n : ""`, `chQualBtn.title = n ? n : ""`), and the name only arrives from the info panel's channel link, which the embed
stub cannot supply. Both guards filled `#infoChannel` AFTER waiting for the title, so the wait could never finish: the guard
was waiting for a value it was itself going to supply. Each header even said the name is set "before it touches the chip".

Measured before the repair (2026-01-01 02:30 and 02:33 IST): EXIT 1, `page.waitForFunction: Timeout 20000ms exceeded`, on
the tip. With the fill moved in front of the wait, both pass in ~35 s and every assertion after the wait is unchanged. A sweep
of tests/ for the same shape (`title !== ''` waited for, `infoChannel` filled later) finds exactly these two.

The rule, next to the ones about sentences and tolerances: a guard whose precondition is satisfied by the guard's own setup
must do that setup first. The red looks exactly like a product break - a chip with no title - and the honest reading is that
nothing about the app was measured at all.

## A pause the guard's own seed made, blamed on the tap

`round8823-fullscreen-wrapper` asserts that a tap in the middle with the touch lock on does not pause the file. It was red on
the tip, and the pause was not the tap's: the guard seeds the daily limit spent (1900 s against 30 minutes), so the app stops
playback by itself a moment after it starts. Measured with `paused` logged at every step (2026-01-01 02:40 IST): after ready
false, after fullscreen false, right after the lock press false, 400 ms later TRUE, with no eye overlay and no limit card on
screen yet. A clean probe with no seed keeps playing through fullscreen and the lock.

The section cannot be repaired by re-playing: with the limit spent the app refuses to resume, which is its job. The lock and
the break sections take a fresh seed now (`seedFresh`, limit nobody has reached) and the spent seed is applied only to the
daily-limit section that is about it; the lock section also asserts the file is playing when the lock is taken, so the tap is
the only thing that can pause it. Before that, this guard's red said nothing about the touch lock.

## Three eye-rest chips, and the guards that only ever set 20

The Eye rest row offers Off, 20, 30 and 45 minutes and promises "After this much watching, the video pauses for a 20 second
eye break and then continues." Eleven guards drive its tick, and every one that sets the interval sets it to 20: the 30 and
45 minute chips were never measured at their fire points.

Measured on the tip with the app's own tick (`window.__vpEyeTick268`) driven by hand, two mutations:

- `prefs.eyeRest = Math.min(o[0], 20)` - the chip that says 30 writes 20: `round17314` RED in 20 s, and
  `round10709-the-eye-rest-off-means-never` GREEN in 27 s;
- `eyeDue268` clamped to `Math.min(mins, 20)` - the chip writes 30 and the card asks at 20: `round17314` RED in 20 s,
  "nothing is asked at 29 minutes of watching against the 30-minute choice".

`round17314-every-eye-rest-chip-fires-at-the-minutes-it-names` drives all three chips in one boot: the chip writes its own
number to `vp-prefs.v1.eyeRest`, the toast says "Eye rest is {n} minutes.", nothing is asked one minute short, and the card is
up at it. Clean: 21 s, three chips, 0 wrong.

The card's shape is worth writing down next to the break chips': `eyeClose268` leaves `#eyeOverlay268` in the DOM and sets
`hidden`, so "is the card up" has to read `hidden`, not existence. The first draft of the guard read existence and saw a card
that had already been dismissed - which is how a guard goes green against nothing.

## Three idle-lock choices, and the guards that only ever set Off

The touch lock's row offers Off / After 5 idle minutes / After 15 / After 30 and promises the lock comes on after that much
no touch, typing, scrolling or playback, checked about every 15 seconds while the page is visible. Four guards mention
`lockIdle345` at all and the values they set are 0 and -1 - off, both of them. The 5, 15 and 30 minute choices were never
measured at their fire points.

Measured with the idle check clamped to `Math.min(minutes, 5)`: `round17355-every-idle-lock-choice-locks-at-the-minutes-it-names`
RED in 28 s, "with the lock set to 15 idle minutes, 14:30 of no activity does not lock", because the 15-minute choice locked
at 5. Clean: 38 s, three choices, 0 wrong.

Two shapes the guard had to get right, both measured here rather than guessed:

- the idle check is a 15 second interval created at page load, so `p.clock.install()` has to happen BEFORE the reload. A clock
  installed after the page is up never fires that interval, and the guard sits green against a lock that never comes. This is
  the opposite of the Focus card, whose interval is created by the Start press and can be reached by a clock installed later.
- a fresh open asks for the PIN whatever the away rule says, so each case unlocks first, and no video plays: the row counts
  playback as activity, and a playing file keeps the idle clock at zero forever.

Still unmeasured: the away choices (30 s, 1 min, 5 min away). This guard covers the idle half only.

## Five away-lock choices, and the guards that only ever set Off

"Lock after switching apps" offers Off / On every return / After 30 seconds away / After 1 minute away / After 5 minutes away
(-1, 0, 30, 60, 300) and promises the PIN is asked again on return. The four guards that mention `lockAway345` set it to -1
or 0 only, so the three timed choices were never measured at their thresholds.

Measured with `awayDue345` clamped to `Math.min(seconds, 30)`:
`round17361-every-away-lock-choice-locks-after-the-seconds-it-names` RED in 43 s - "with the away rule "60" seconds,
returning after 59 s does not lock yet", because the 60-second choice locked at 30. Clean: 53 s, five choices, 0 wrong,
GUARD-BUDGET 110 s.

The shape it needed: the away check runs on the `visibilitychange` event itself, not on an interval, so it does not need the
clock before the reload the way the idle half did (round 17355) - but the stub has to replace `document.hidden` AND
`document.visibilityState`, because the app reads both, and the clock has to be in before the hide/return pair.

With this the touch lock's whole row is measured: idle 5/15/30 in round 17355, away -1/0/30/60/300 here.

## Preview mode had no guard at all

"Preview mode" (row `#previewRow267`) promises "Play each video for only this long, then go to the next queue video. Good for
sampling a queue. YouTube player only." with chips Off / 30s / 60s / 120s. The check is `previewDue267`: the setting must be
one of 30, 60 or 120, and the video's own second minus the second the check first saw must reach it. Nothing in the suite
mentioned `previewSec` at all.

`round17467-preview-mode-ends-each-video-at-the-seconds-it-names` measures the numbers (nothing at sec-2, the preview at
sec+2, for 30, 60 and 120), the once-per-video rule, the reset when a new video starts, and the next-video branch. Clean: 67 s,
GUARD-BUDGET 120 s. Red-first, both broken on purpose:

- `previewDue267`'s "cur - from >= sec" to ">= 5": RED in 22 s, "at 28 s of a 30 s preview nothing has been said";
- the once-per-video check removed: RED in 23 s, "playing the same video on does not preview it out a second time".

The second mutation is the interesting one. The app pauses the video when the preview ends, and a paused video never reaches
the check at all, so a guard that read the line once would have been green against a rule that was gone - the first version of
this guard was, and the mutation proved it. The guard now lets the line expire and plays the same video on again before it
asks.

## Four swipe distances, and the guard that measured one

The gesture pad's "Horizontal swipe distance" row offers 15s / 30s / 60s / 90s (`prefs.swipeStep`) and writes the number into
the pad's own sentence: "Swipe left or right to jump {n} seconds." The swipe calls `seekBy(... * swipeStep266())`. Three
guards mention `swipeStep`; the one that measures a swipe (round13070's pin) measures it at the default 30 only, so 15, 60
and 90 were never measured.

`round17480-every-swipe-distance-moves-by-the-seconds-its-chip-names` drives all four on one page and asserts both halves
of the pad's own line ("Back {n} seconds, now at M:SS") and the seek the app sends. Clean: 64 s, GUARD-BUDGET 120 s.

Red-first, two ways:

- `swipeStep266()` fixed at 30: RED in 31 s - the pad still says "Swipe left or right: 30s" when the 15s chip is on;
- the seek fixed at 30 with the sentence left honest: RED in 34 s - "and it asks for 15 back from 59.5: 30.25".

The second is the one that matters: a guard that only read the sentence would have been green against a swipe that moved the
wrong distance.

Two measurement notes: the fake player's video is 60 s long, so the guard lengthens it to 600 first - a 60 or 90 second step
back clamps to 0 on a 60 s video and the assertion would then measure the clamp instead of the step; and the position is
topped up before each step with the pad's own forward taps rather than by teleporting the player, because a player that jumps
without a seek leaves the app holding two ideas of the time (round13070's note).

## Three auto-dim choices, and the guards that only ever set 30 seconds

"Auto-dim when idle" offers Off / 30 s / 1 min / 2 min (`prefs.autoDim285`) and promises the light sinks after the time you
pick and any touch brings it back. Three guards mention `autoDim285`; the one that uses a value uses 30, so 1 minute and 2
minutes were never measured at their fire points.

`round17495-auto-dim-waits-the-seconds-each-chip-names` clicks each chip, drives the clock to five seconds short of the
chosen time (no veil), five seconds past it (veil down) and then a touch (light back), plus Off never dimming. Clean: 31 s,
GUARD-BUDGET 90 s.

Red-first: the wait fixed at 30000 RED in 24 s ("with auto-dim at 60 s, 55 s of no touch leaves the light on"), and `wake()`
no longer undimming RED in 23 s ("a touch brings the light straight back").

The clock goes in before the reload - the auto-dim check is a one second interval created at page load, the shape the idle
lock taught in round 17355.

## The snooze guard measured its own jump, not the ring

`round10717-the-snoozed-alarm-rings-ten-minutes-later` was red on the base in 28 s - "ten minutes later the ring comes back
()". The alarm was fine.

The guard snoozed and then jumped the page clock with one `runFor(10 min + 5 s)`, and read the line after the jump. The ring
fires inside that jump, and so does the note's own four second expiry: the guard read an empty line against a ring that had
happened. The first repair repeated the mistake in a smaller way - a fixed `10 min - 4 s` from "now" - because the guard
waits for the snooze sentence in 250 ms steps first, so the clock has already moved on when the jump starts, and the jump then
overshoots the ring by exactly that much.

The guard now takes the tap's own `Date.now()`, jumps to four seconds before the ring measured from it, and walks through the
ring in 250 ms steps. Clean in 24 s; red-first with the snooze timeout set to 20 minutes (RED in 24 s, same sentence). Nothing
about the app changed.

The rule, next to the expired-note one: a guard that jumps the clock must jump to a point before the thing it waits for,
measured from the event that started the wait, and then walk through it - a jump that covers the event also covers the event's
own expiry.

## The break's reload note was never lost - the guard's poll was

`round10757-the-break-keeps-its-clock-across-a-reload` was red on the base in 34 s - "and the app says the break is still
running". Reported as a possible product defect, then measured properly: the app writes the line.

Measured with an observer on `#vpToast`: the element already held "Your break is still counting down." at the first hook, and
a mutation two seconds later cleared it - the note is written during the reload and lives its own 2.2 s while the page is
still settling. The guard read the card first and then started polling, so on a loaded box its first poll landed after the
line had gone: the same shape as the expired-note reds, one step further from the note.

The guard now records every note as it is written (an init script hooks `#vpToast` and pushes each non-empty text), and the
assertion reads that record. Clean in 38 s. Red-first: with the app's toast call removed the guard goes RED in 23 s, "and the
app says the break is still running (notes seen: )".

The rule: a note a reload writes can be gone before any poll starts - record it as it is written instead of reading the line
afterwards.

## Three alarm fade-in choices, and the guards that only ever set 1 min

"Alarm fade-in" offers Off / 1 min / 3 min (`prefs.alarm290.fade`) and promises the alarm starts soft and rises to the ring
volume over that long. Two guards touch the row and both read 1 min: round16707 checks the chip's word and the keyboard,
round10766 checks that a one-minute fade reaches a downloaded alarm. The ring's step interval is
`Math.max(5000, Math.round(span * 1000 / steps))` over five steps, so 3 min rises over three minutes - and nothing measured it.
Fixed at a minute's worth, 3 min rises in one minute with both guards green.

`round17540-alarm-fade-in-waits-the-minutes-each-chip-names` clicks each chip, rings the alarm with a downloaded file
playing and drives the page clock: Off is at the ring volume at once, 1 min is soft at 20, one step up at twelve seconds and at
the ring volume a minute in, 3 min is still one step up a whole minute in and reaches the ring volume three minutes in. Clean:
27 s, GUARD-BUDGET 90 s.

Red-first: step interval fixed at a minute RED in 27 s ("a whole minute in a three minute fade is still one step up, not the
ring volume, at 80"), 3 min clamped to 1 min RED in 25 s, the Off gate dropped RED in 18 s ("with the fade off the alarm starts
at the ring volume, not soft, at 20"). round10766 stays green under the first mutation.

The clock goes in after boot: the fade's step interval is created by the ring, not at page load.

## The pad's double tap, and the one guard that only read the row's words

"Double-tap skip" offers 5s / 10s / 15s / 30s (`prefs.seekStep`), and the gesture pad's double tap promises to jump that many
seconds. `dtStep()` is what the pad reads, and the only guard that named it was round8138 - a sheet-row TEXT test that reads
the words the row prints. No browser guard measured the gesture at any step, so the pad's double tap could seek a fixed ten
seconds with every guard green.

`round17564-the-pad-double-tap-skips-the-seconds-the-row-names` clicks each chip, tops the position up with the pad's own
forward taps spaced wider than the double-tap window, double taps the pad's left half and asserts both halves of the promise:
the sentence ("Back {n} seconds, now at M:SS") and the seek the player receives (exactly n seconds back). Clean: 38 s,
GUARD-BUDGET 120 s.

Red-first: dtStep() fixed at 10 RED in 22 s ("and it says it went back the 5 seconds the row names: 'Back 10 seconds, now at
0:16.'"), the double-tap branch seeking a fixed 10 RED in 24 s, the double-tap window closed RED in 33 s ("the pad says what
the double tap did: 'Double-tap skip: 5s'"). round8138 stays green under the first mutation.

The guard's own trap, found while measuring: the top-up taps have to be spaced wider than the double-tap window (350 ms), or the
top-up loop double taps by itself and the step it measures is the loop's, not the assertion's.

## The icon-pass guard counted from after boot, so its number moved with the tip

`round17553-the-icon-pass-asks-closest-about-the-text-that-can-hold-an-icon` installed its `closest` wrapper AFTER boot and
counted for 600 ms around one probe paragraph. The page's own full-document sweeps never entered the number, so the figure was
whatever a per-root sweep happened to do inside that window: 13382 on one tip, 6691 on the next, and 1 in another lane's run,
all on the same code. The bound of 200 only held because the count started late.

Round 17611 replaced the pass's order and measured it deterministically (270 asks over 6690 text nodes). This round gives the
old guard the same shape: the wrapper goes in through addInitScript before boot, so the count covers the sweeps the page runs
on its own, and the bound is 2000. Clean: 20 s, 264 asks over 6729 text nodes.

Red-first: with the pass's order reverted (closest asked before the cheap string test) the guard is RED at 8440 asks over 6729
text nodes. The old counting shape also reds on that mutation, so this repair is about the number being stable, not about new
coverage - round 17611 carries that.

## The up-next countdown's only word on "the next video starts" was a property read

`round9868-the-up-next-countdown-keeps-its-own-time` proves the countdown keeps its own time at 3, 5 and 10 seconds and that
Off advances at once. The one claim it makes about the countdown *reaching zero* - that the next video then plays - was read
straight off a trace entry (`r.advance.ms - r.lastSecond.ms`), and that entry is `undefined` when nothing starts. So the
mutation that matters (the countdown ends and `tryNext()` is never called) did not red the guard: it crashed it with
"Cannot read properties of undefined (reading 'ms')", which the fleet reads as HARNESS-FAIL, i.e. not measured. Measured
2027-01-02: the old guard on that mutation exits 1 with that TypeError and names no claim; the repaired guard on the same
mutation exits 1 with "3s: the next video starts when the countdown reaches zero (Next in 3s/2s/1s)". Clean: PASS, both
passes, ~100 s including the new reload case.

Round 17665 also adds the reload case: the countdown is a page timer, so a reload takes it with it and nothing jumps to the
queued video at the moment it would have fired. Measured on the tip: the bar is showing before the reload, absent after it,
still absent six fake seconds later, and the queued video never starts. That side is a must-not-break: no current code path
re-arms a countdown across a reload, so no mutation short of inventing the feature can red it.

## The practice circuit said "Playback paused." while the device file kept playing

On a device file the circuit reached "Circuit complete. Playback paused." and the file played on: measured 2027-01-02 on tip
a146ca09, twenty seconds of samples with `paused:false` and currentTime 27.9 -> 29.0 s while the status already read that
sentence. `stop(message, clearLoop)` paused with `send("pauseVideo")`, the YouTube bridge only - the same shape as round14062
(Start circuit), round14539 (Loop chip) and round14681 (limit and rest chips), each of which had to learn the device file
exists. Round 17682 pauses the local element too. Mutation: delete that pause and the guard is a named red.

The boundary rule next door stays UNGUARDED, and this round says so rather than pretending: with
`if (window.__vpCircuitBoundary421 && window.__vpCircuitBoundary421(restart)) return;` deleted from `abLoopBack`, the circuit
still advanced (status "Circuit loop 1 of 2" -> "Circuit loop 2 of 2" at 0:10 -> "Circuit complete. Playback paused."), so the
advance is driven by another path and no assertion on the card or the file position names that call. Whoever owns the
circuit next should find what actually advances it before a guard is written for it.
