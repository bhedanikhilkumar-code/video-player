# Writing a test here

Three rules, learned the hard way. They apply to every test in this directory.

**Two traps a killed run leaves behind.** A run stopped by a time budget can leave
its server holding port 8499, so the next attempts fail with `EADDRINUSE` and
read exactly like a broken test - check the port before believing the failure.
And a patch script that writes `open(path,'w').write(apply(text))` truncates the
file before `apply` can raise on a bad anchor: build the new text first, then
replace the file, so a patch that cannot apply leaves the file as it was.

**Before claiming a stored value is lost, prove the store can hold that value for
the fixture you built.** A position store that only saves when `t > 5` and
`t < duration - 10` can never hold anything for a six-second clip, so "the
position was lost" was an artefact of the fixture, not a defect. A void half in a
finding is worse than a missed one, because it spends attention the real defect
needed.

**A mechanical sweep that rewrites a shared file must exclude that file by
name, not by luck.** A find-and-replace of the harness's own default origin
turned it into a self-reference and killed every test that loaded it.

**Know what the slow files cost before you set a budget.** In the zoom and
layout set the slowest files take 57-71 seconds each - 3539w4 is 68s, 3548w4 is
71s because it boots the page eight times for eight combinations - so a 70-second
budget manufactures failures and a 55-second one manufactures more. Run those
solo with a 90-second budget, and when a batch run reports them red, re-run them
alone before believing it.

**A window shorter than the file needs reports as a browser crash.** The ring
set costs far more than the zoom set: 8306 and 8309 finish in about 15 seconds
each, 8307 needs about 160, 8308 about 290, and 3575w4 about 370 - it boots four
theme modes and each shot is a cold-tile capture at depth. Kill node at 110
seconds and Playwright closes the browser under the in-flight `page.evaluate`,
which surfaces as "Target page, context or browser has been closed" with an
empty log. That line reads exactly like a page that died and it is not: an
instrumented run of 8307 with the browser's own stderr, its exit code, a page
crash listener and chrome RSS sampled every two seconds showed no crash event,
no signal, no disconnect before the harness's own close, and a peak of 646 MB
of the box's 1993. Give these files 400 seconds and read the line they print.
Any timeout under about 400 seconds is a known-insufficient window, not a
verdict, and no file should be called cannot-complete-here until it had one run
at 400 seconds or more. The same rule one level down: `page.screenshot` carries
Playwright's 8-second default, and 3575w4 died twice on a TimeoutError at that
exact line while the identical call on the same control took 1.8 seconds in
isolation. A timeout whose value is shorter than the work is the instrument
failing, not the app - the helper now gives the shot 30 seconds and retries
instead of failing the file.

**Slice source text by function boundaries, and assert what you got.** Two node
tests read functions out of `index.html` by position and both had been reporting
nothing for months: one sliced from a function to a marker and swallowed a later
function that read the app's closure (`lib is not defined`), the other sliced to
the end of the first line and cut an eleven-line function in half (`Unexpected end
of input`). Neither was wrong about the app - they never ran. End a slice at the
next declaration at the same indent, assert the slice contains what you meant and
nothing after it, and never assume a function is one line.

**Know the box.** This machine is one CPU and about 2 GB of RAM (`nproc` = 1,
`free -m` total 1993). Two browser tests at once is two renderers on one core, and
a killed run leaves its Chrome processes behind: after one abandoned batch, 507 MB
was still held by stray renderers and every later run failed with "Target page,
context or browser has been closed" or an 8-second screenshot timeout. Kill them
(`pkill -f chrome`) before believing a red, and run one browser test at a time.
Check before a long run rather than after a mysterious failure: `ps aux | grep
-c '[c]hrome'` should be 0 or 1 and `free -m` should show the `available` column
in four figures - if it shows a few hundred, the last run's renderers are still
there and the next red is yours, not the app's.
A test that decodes many full-page screenshots in a loop can exhaust what is left
on its own - clip the shot to the control's box, or decode one at a time.

**Concurrency manufactures its own timeouts.** At concurrency 3, six files that
each pass alone in about 38 seconds hit 8-second boot timeouts. Prove a parallel
fix at a concurrency the machine can actually hold, and say which.

**Before reporting a measurement as a property of main, confirm the tree you
measured contains the other lane's merge**: `git merge-base --is-ancestor <sha>
HEAD`, or measure on `origin/main` after a fetch. A worktree you reset forty
seconds ago is not main, and an overflow reported from it will send another lane
chasing a defect that is already fixed.

**To find what widens a document, geometric scans do not work.** 61 elements whose
right edge passed the viewport were all inside a clipping ancestor and none
explained the width. Hide body children one at a time and watch
`document.scrollWidth` drop, then descend the same way - a clipping ancestor hides
an overflow from every rect-based scan.

**A sentence builder that reads and assigns in the same expression is where an
assignment typo hides best.** `T(name = n)` assigns to the global while it reads
it, and the sentence still reads correctly, so no test catches it. Write `T(n)`.

**When a CSS change moves nothing at all, read what the cascade is actually
resolving before concluding the code is not live.** Walk `document.styleSheets`
for the rule in question and quote the count. The usual cause is two matching
rules at equal specificity with source order deciding, or a later rule
outranking yours on specificity - not dead code. (Worker 8 retracted the
dead-code version of this line with evidence: the script-assembled block does
reach the document, 24 car-stage rules present, and the real cause was two
media queries matching at once at equal specificity, the later one winning.)

**`overflow-wrap: anywhere` is a no-op on a nowrap control.** With `white-space:
nowrap` there is no wrapping to apply, so the label stays past its box and the rule
looks exactly like one that lost on specificity. Turn nowrap off first, then wrap.

**A reset destroys work that is already written.** `git reset --hard origin/main`
reverts tracked test files too, so reset first and then edit the tests - or keep a
copy of what you wrote outside the tree. Same failure as building the text before
replacing the file, from the opposite end: one destroys work before the write, the
other destroys work after it.

**Run `node tests/round8513-inline-scripts-parse.test.cjs` first.** It parses every
inline script block in `index.html` on its own and then loads the page to check
its ready flags, so a file that cannot run is named by block and line instead of
arriving as fifty unrelated timeouts. On 12 Dec a missing comma in one Gujarati
string stopped the page from initialising and every browser test in the repo
failed at boot; the parse half of this guard needs no browser and reports the
block even then.

Two rules that incident produced. A guard that reads source text cannot prove the
file runs - two such guards passed on the exact `index.html` that could not load -
so any commit touching `index.html` runs at least one browser test before the
push, whatever it changed, because a strings-only change still lands inside the
one script block that has to parse. And when a red arrives that you did not
expect, the first question is whether it is yours: three neighbour failures that
looked environmental were one lane's own breakage, and that is the moment a
broken main survives.

**Build the precondition before you measure.** A panel that needs a file, a row,
a language or a settled layout shows nothing until it has one, and a sweep over
what happens to be visible measures whatever the page felt like hiding. Load the
file, seed the row, set the language, wait for the layout to stop moving - then
measure.

**Prove the guard fails before you trust it.** Write the check, then break the
thing it exists to catch in a scratch copy and watch it go red naming that
thing. A guard that has never failed is a guard nobody has tested. Run it
against the commit before the fix when there is one.

**Print what it actually measured.** A sweep that saw nothing and a sweep that
saw everything correct both report success. Print the count, the sample or the
list, so the two look different in the log.

**Adding a filter to a list.** A list with its own filter must write the per-row verdict (`data-libhide`)
on its rows, or the explanation machinery cannot see it: the search summary and the way-out chip read that
verdict to know which filter hid the match. The shared list filter writes it for the queue, Watch later,
Favourites, Recently watched and the Archived shelf; a list that filters itself must do the same. This bit
twice in one night - the playlists find box read a verdict nothing wrote, so its "both boxes" sentence could
never appear (round 5674), and a filter that cannot hide a library row was counted as one, so a way-out chip
reset a playlist videos-box choice that had hidden nothing (round 5675). A test that sets two filters must
set them in both orders, because one order can hide the gap.

**Take your round number from your own block.** Each lane owns a range and never
leaves it - worker 2: 81xx, worker 3: 82xx, worker 4: 83xx, worker 5: 84xx (its
earlier 56xx rounds stand as landed and are not renumbered),
worker 6: 85xx, worker 7: 86xx, worker 8: 87xx. Take the next free number inside
your block and increment it. Numbers already used stay as they are; nothing gets
renumbered. Eight lanes checking main for a free number still collide, because
two can open a pull request in the same minute.
**Before you open the pull request, diff your branch against current main and
require the diff to be exactly your own hunks.** Eight lanes edit index.html at
once, and a commit built on a base that has moved uploads the whole file: it
does not fail, it deletes the other lanes' work and goes green. The base check
on its own is not enough, because it can be satisfied while comparing the wrong
pair. If the diff shows a removal you did not make, the base is stale - rebuild
on current main, re-run, re-push.

The base a branch declares must be the sha its tree was patched on. A base that
is stale but honest is unreadable - rebuild, and nothing is lost. A base newer
than the tree it declares is destructive: the commit's parent is the newer main
while its tree came from the older one, so the diff against the merge base
carries the reversal of everything that landed in between, and merging it
deletes other lanes' work. Assert the pair rather than checking it - fetch main,
require HEAD to equal the fetched sha before the commit is created, and pass
that same sha as the branch's base - so the declared base and the tree it came
from cannot be different objects.

Two traps in that check, both of which make it pass while the problem is still
there:

- A branch re-pushed from a different base needs `+refs/heads/<branch>` in the
  fetch refspec (`git fetch origin +refs/heads/<branch>:refs/remotes/origin/<name>`).
  Without the `+` the fetch is a non-fast-forward and is rejected, the old
  remote ref survives, and the diff quietly shows the previous push.
- `FETCH_HEAD` is overwritten by the next fetch. Fetching the branch and then
  main, then diffing against `FETCH_HEAD`, compares main with itself and prints
  an empty diff - which reads as "nothing to check" when it means the opposite.
  Diff against a named ref, never `FETCH_HEAD`.

**A source-shape check is a test like any other, and it runs before every merge.** A
merge with it red is a merge with the suite red. On the night this was written, a round
went in with a source-shape test red because the lane ran the words list and treated the
source-shape list as a separate errand, and another lane then spent a run diagnosing a
red that was not its own. Run every list the suite declares, not the one that seems to
belong to the change. The companion fact from the same failure: when a check requires
every store to be accounted for, the account carries a written reason beside the key and
not just the key in a set - a key with no note is how the next person gets stuck.

**A marker or removal allowlist is the diff of the round, whichever files the round
touched.** Build it from every changed file, not from `index.html` alone. Two lanes in
one night had a guard correctly refuse a legitimate edit - a header change and a README
change - because the lines they removed were named only in index.html's allowlist. The
gate is right and the allowlist is what was wrong.

**Patch and commit in one bash call.** The base you patched on and the base you commit
against have to come from the same fetch. A commit refused for a stale base is not a
failure of the work; it is two trees being compared.

**The marker gate matches round keys, not lines.** `scripts/check-markers.mjs`
reports every `Round NNNN` key present in the parent and absent from the result,
anywhere in `index.html` - so a deliberate consolidation may delete another
round's original line as long as the surviving implementation carries a comment
naming it ("Round 5577's rule, now in one place: ..."). That is the sanctioned
move for a refactor: re-home the marker onto the survivor, declare the removed
text in your patch's own allowlist, and run `node scripts/check-markers.mjs
<base> <head>` on the branch before the merge.

**Your allowed-removals list comes from your own patch, never from a git diff.**
A list generated with `git diff origin/main -- index.html` on a stale tree
describes whatever that tree happened to contain - including another lane's
work - so the guard ends up told to expect exactly the removals it exists to
catch. Derive the expected removals from the patch you applied, and refuse when
the branch is missing a line your patch uploads, so a patch that did not apply
cannot pass by having nothing to compare. Record the exact removed line too: one
long minified rule means a one-property edit reads as a whole-line removal, and a
removal helper scoped to `index.html` calls another file's legitimate removals
foreign - both lanes that hit this read their own work as an attack.

**Apply your patch with a script that asserts its exact old text first.** Write
the change as a script that checks the text it is replacing appears exactly once
(`assert s.count(old) == 1`) before it writes anything. A patch that cannot apply
is a patch that fails loudly, and a diff check can only tell you afterwards - so
this is the recommended form for every change to index.html, ahead of every
check listed above, because a stale base breaks here, at the patch step, which
is the point where corruption would otherwise enter the file.

**A re-apply is a second attempt at writing the patch, not a repeat of it.** When
a round is rebuilt on current main, every file the round touches has to be
written again - not just `index.html`. A reset to current main restores the old
contents of every tracked file, including a test the round edited, so a re-apply
that rebuilds `index.html` alone ships the product change with the old
expectation beside it and goes red on the behaviour it was meant to pin. Two
re-applies lost a piece this way in one night: an edited test expectation, and a
call left out of a re-applied hunk. Both were caught by a neighbour test, not by
the re-apply, so run the full neighbour set before the push and treat a red
there as a missing piece of the patch rather than a stale test.

**Run the measuring tests alone, and re-run every red on its own.** Three at a
time produced "rgb(198,198,236) is 1.65:1" for a badge-contrast test that passes
alone in 38 seconds - a plausible number, and exactly the kind of red someone
spends a round chasing. A false red costs work and teaches people to distrust
the whole sweep, which is the same damage a permanently-red test does from the
other side. So: measuring and timing-sensitive tests run alone; text assertions
may share a process only where it has been shown to hold for that group; and no
red counts as a defect until it fails alone. Two at a time was still too many
for one timing test that passes in 33 seconds by itself - a page heavy enough to
distort a timing test at two boots is heavy enough to distort a text test that
waits on rendering. The cost of being strict is wall-clock time; the cost of
being permissive is a red somebody chases.

**A rebuilt patch is not the patch you tested.** When main moves and you re-apply
your hunks onto the new base, run the full family for your change before pushing,
not just the round's own test. Two rounds lost a line this way in one night: one
left a call out of the re-applied hunk and only the parked-frame assertion of a
neighbour caught it, and one had a `git add` fail as a whole after a reset, so
the commit was a no-op and the push reported a forced update to plain main.

The rules that come with it: add and commit as separate commands; print the new
sha before pushing and refuse to push when it equals the fetched main - a reset
can lose a path your add list still names, and an add that fails as a whole
leaves nothing staged, which is exactly the state where the new sha equals main,
so that refusal is a guard against a commit that looks like it worked, not
noise to delete; read a
three-dot diff of "0 added, 0 removed" as a failed round, not a clean one; and
check the three-dot diff against the merge base, not the two-dot one, because a
two-dot diff only says the base has moved.

**A pin that reads the last toast can be masked by a later one.** On the Watch
later clear, the app's storage warning arrives about a second after the clear's
own note, so a pin reading the toast at 1.5s passed even with the guard mutated
out. Record every toast in the window and assert on the set, not the last one.

**The import's undo snapshot is not covered by the storage warning.** A failed
save is caught by `__vpImportSnap`, which removes the key and repaints silently,
so someone who expected an Undo simply does not see one. This is a known gap,
recorded so it is not rediscovered as a new finding.

**A fixture that depends on position must be asserted to have the length it
assumes.** The picker dedupes identical files, so a queue fixture built from
[good, junk, good] silently becomes a two-row queue and you measure the wrong
shape while believing you measured the middle of a batch. Use three distinct
files when you need three rows, and assert the count before the measurement -
otherwise the measurement is of whatever the app built.

**Check the whole exclusion set before calling a control unreachable.** Disabled,
the tabindex attribute and its computed value, an inert ancestor, an
aria-hidden ancestor, computed display and visibility on the element and every
ancestor, and content-visibility on any ancestor. A disabled button reports
tabIndex 0 from the IDL and cannot be focused: a reachability sweep's first
bucket listed 261 "visible, focusable, never visited" controls, every one of
them disabled, and the count went to zero once that field was checked. A
missing field does not give a smaller number, it gives a finding that looks real
until the next check.

**A picked file does not autoplay in the harness.** `setInputFiles` is not a user
gesture, so a file selected that way sits paused at 0 with "Ready to play" and
no error - exactly like a file that would fail on play. Start it with a click or
an explicit `play()` before asserting anything about playback. A file that fails
at LOAD is a different case and does report with no gesture at all (error 4, the
not-a-media sentence), because the browser fails before playback is asked for.
The silent case is only the one where the browser neither starts nor errors, and
the app is reporting what the browser tells it.

**A card's single winner must be counted, not chosen by iteration order.** Four lines
on the Watch stats card named "the" winner while two entries held exactly the same
figure: the most replayed video (8530), the peak hour (8532), the best day (8534) and
the day part under the hour chart (8535). All four were the same code shape -
`if (x > best) best = x` with a strict `>`, which keeps the first of a tie - and the
sentence beside it then named one entry as the winner. The rule is one sentence: a tie
is counted and said, and a single winner is still named by its own date, hour or title.
Two parts a reader gets wrong. The tie wording has to work in all three languages,
because it is a label plus a short list in a table row and not a sentence whose grammar
can change, so give every word its own key and render it in Hindi and Gujarati with a
real tie before believing it. And a genuinely lower value must stay out of the tie
list: two hours at 300 s are a tie while a third at 299 s is not part of it, so do not
"fix" a tie by widening the comparison.

**Closing a defect that read the wrong copy of the data is two jobs.** The insights
average read `vp-stats.v1` straight out of storage while the card drew from the pruned
copy, so it averaged days the panel had already dropped (8533). The fix was one line;
the close was a grep for every other reader of that key, which proved that line was the
only one. Fix the line, then find out whether the class has other members.

**A before-and-after screenshot comparison must assert the page did not move between the
two shots.** Focus with `preventScroll`, re-read the rect after focusing and assert it did
not move, then read pixels. A focus sweep that pressed Tab before focusing moved the tab
order and the page, so the "after" shot was taken at a different scroll position; it
compared pixels at coordinates the element no longer occupied and reported five controls
as having a clipped focus ring. All five were fine. The shortlist predicate was right -
they are flush with the container's edge - and the pixels then answered a different
question: flush is not clipped. A rect that is right and a screenshot taken somewhere else
produce a confident wrong answer, which is the worst kind.

This is the third painted-versus-computed instance: 8347 (matched styles said 9.12, the
shot said 4.13), 8348 (computed outline present and correct, invisible at offset 0 on a
fill of the same colour), and this one (pixels read at the wrong rect). The first two were
the browser's own account disagreeing with the paint; this one was the agent's
measurement.

**A truncated read is not an absence: a negative finding needs a search that cannot be
cut short.** A translation row was reported as dead copy because a grep printed one very
long line clipped at 200 characters and the call site sat past the clip. The search had
found it; the read had lost it. Widen the grep, count the matches, or read the whole line
before writing "nothing uses this" - and the same shape covers the toast that stays in the
DOM at opacity 0, where a pin reads the last toast and a later one masks it: the answer
was there, the instrument did not see it.

**Before reporting "no effect", check the instrument.** Three probes in one night
reported that a control did nothing when the probe was the problem: a synthetic
touch event that cannot engage `:active`, a control inside a closed `<details>`
that cannot take focus at all, and a key measured against `#subFile314` when the
handler clicks `#lpSubBtn` / `#lpChAdd` / `#lpPickBtn`. Each read exactly like a
defect. Before writing "the key does nothing", confirm the probe is looking at
the element the code actually touches, and that the thing it measures can
register the effect - find the observable by doing the action by hand and
reading the DOM, rather than assuming the id or the shape.

**Name the store exactly.** The palette keeps recents in `vp-pal-recent.v1`
(singular) and pins in `vp-pal-pins.v1`. A probe that reads `vp-pal-recents.v1`
gets an empty list that reads exactly like a defect - an instrument failure, not
a finding. Copy the key out of `index.html` rather than typing it.

**The palette's late script block cannot see `TR_MSG`.** It runs outside the main
closure where `TR_MSG` lives, so `Object.assign(TR_MSG, ...)` there throws
"TR_MSG is not defined" three times at load and breaks the palette open path.
Translations added in that block go through `window.vpTrAdd`.

**A dead key is usually the wrong observable.** Four "the key does nothing" results
in one night were the instrument, not the app: D read at `documentElement.className`
when the theme lives in `prefs.theme` and `data-theme`; A/B read in the link
player's A-B inputs and a store named from memory instead of the loop box's own
status line; every key after a press read as dead because the previous press had
left focus in a text box, where the sheet says keys stay quiet; and the file
chooser keeps focus after picking, so the first press after `setInputFiles` is
ignored by design. Before writing "the key does nothing", confirm the key reached
the document (a capture-phase listener that records the key and whether anything
took it), put focus on the body and assert it, and read the thing the row's own
words name - including dialogs, not only toasts and stores.

**"I found nothing" is a statement about the search, never about the app.** Four
shapes of this in one night, all the same mistake. A grep printed a very long
line clipped at 200 characters, so a call site past the clip looked absent
(worker 5 reported a translation row as dead copy and caught it with a wider grep
before deleting anything). A scan matched nothing and looked clean, which is why
the translation check now asserts the row count is above ten thousand. A guard
could not fail - worker 4 wrote the failing-first test for a fix and it passed on
the unpatched tree, so the guard was deleted rather than shipped. And a grep
found only a label's creation and no assignment, read as proof the label was
never filled, when the rendered DOM showed the sentence and both labels present
on main. When a search returns nothing, say what the search could not have seen -
the clip length, the scope, the unrendered state - and then look at the rendered
thing before calling it a defect. A negative finding is the one that most needs a
second instrument, because there is no positive result to disagree with it.

**A ceiling on a flex column shrinks its children; it does not scroll them.** A
card measured 160x26 inside a 144px box because the column carried a max-height
and the children had no pinned height - nothing overflowed, so nothing scrolled,
and the card was simply cut. Any test that asserts a card fits inside a short
viewport has to assert a real height, not just that its top edge is on screen.

**One card can carry a top offset and a bottom offset at the same time.** A
higher-specificity rule can set both, and the card then collapses to its padding
while still passing a position check - it is on screen, and it is not there.
Assert that the card's own box is at least its content's height, and that its
dismiss press works: a press is better proof of reachability than a hit test.
Both of these belong to the "flush is not clipped" family above.

**A second reader is only a defect if it computes the same number.** The parity
rules above say what to look for; this is when to stop looking. "Most replayed"
counts plays and "Most watched" ranks seconds, so a video opened three times and
watched for no whole second belongs in the first and not the second - two
questions with two labels, not two readers of one number. Check the metric behind
each line before filing the pair, or the rule starts generating findings that are
just two correct sentences.

**When a parity check names a defect, name the reader and the line.** Two lanes
can reach one line from different directions - one fixing the arithmetic, one
fixing the words - and land the same fix twice, or land one and silently revert
the other. Write the report as "the copy chip, the average per play line" rather
than "the average was wrong": the reader plus the line is what lets a second
lane see the collision before both approve it.

**A probe that changes the state to make a measurement stable can delete the
layer that causes the defect.** Three rounds set reduced-effects for a steadier
run, and reduced-effects sets `.btn::before { content: none }` - so each of them
measured a state in which the failing sheen did not exist, and the defect lived
in the default state nobody sampled. Measure what the person actually sees first,
with nothing forced, and only then the forced states. If a harness sets a flag to
make a run stable, it must also prove the defect with that flag off, or say in
the test that it cannot.

**A text-contrast number is sampled behind the glyphs, not across the element
box.** Take the union of the text node's client rects and sample there. Sampling
the whole box read 2.08:1 on a button whose label sits on a band lighter than the
box's top highlight - an instrument error that would have failed a correct
button.

**A fixed sleep is not a readiness check; wait for a signal and report the wait
time.** The harness's boot wait rode the page's 8-second default timeout, which is
a sleep with a name. Measured here: a solo boot reaches its signal in about 3 s,
and four concurrent browsers on the same 1-CPU box took the document from 2.6 s
to 16 s and the signal itself to 3.8 s, so the fixed budget was spent before the
signal was even set. Wait on a flag the app sets or a condition on the document,
with a generous ceiling, and print how long it took - contention then shows up as
a number instead of being hidden behind a longer timeout.

**A trigger that silently does nothing looks exactly like a missing element.**
The long-press sheet does not open on a synthetic mouse or touch press; dispatch
`contextmenu` on a seeded row instead. Before reporting that a surface is
missing, check that the gesture that opens it actually fired.

**When a mutation passes, read the test's content on disk before believing it.**
A passing mutation is a claim that the assertion is weak - but one round chased
an assertion that "survived" a mutation that had run against a stale copy of the
test in a scratch directory. This is the mirror of failing-first: a test that
cannot fail is not evidence, and neither is a mutation run against the wrong file.

**A screenshot is a scroll position, not a state.** Text or a control hidden
behind an overlay in a shot is not yet a finding: ask what is topmost at the
element's own rect points, and ask it at a scroll position a person can reach. A
sentence was under the dock at one position and clear at another, with the
message on top at both of its own points - the shot was the artifact, not the
card. Before reporting occlusion, name the scroll position and the topmost
element at the element's own points.

**A guard needs a green corpus as well as a red one.** Proving a guard fires on
the defect is half the claim; the other half is proving it does not fire on
correct text of the same language and shape. A rule written for a bare Gujarati
letter standing as a word treated any neighbouring Gujarati letter as a boundary
and flagged twenty correct lines - ઘણાં, ઘટાડો, ઘેરો - and that only surfaced by
running it against known-good text. A regex reasoned about is not a regex tested.
This sits beside the failing-first rule: one proves the guard can fail, this one
proves it does not fail on what is right.

**Land only from a command whose exit status is the test's own.** A round landed
with its test still red because the command chained the test and the landing, and
the status that was read belonged to the last stage of the pipeline, not to the
test: `node the-test.cjs | tee log && <merge>` reports `tee`'s status, while
`set -e; node the-test.cjs && <merge>` reports the test's. The same trap sits in a
piped grep - `node the-test.cjs | grep PASS` succeeds only if grep matched, and
fails silently in the other direction - so read the test's own pass line as well
as the status. If a red test does reach main, the correction is its own commit
with the marker check re-run, never a quiet fix folded into the next round's diff.

**A sibling that shares the write is a candidate, not a finding.** When a defect
turns up in one store, the others written through the same path are candidates
until each is driven - the per-video memories were reported as replacing rather
than merging because they share the raw-key write with the tags store, and they
already merged. The claim had reached the parent as a finding before it was
measured, and a lane acting on it would have spent a round adding a merge that
was already there. Say "candidates, unchecked", name what each check was, and
report the finding only once it has been driven.

**A sha in `merge_commit_sha` is not evidence of a merge until it is an ancestor
of main.** A 405 "Base branch was modified" with `merged: false` still returns a
`merge_commit_sha`, because GitHub fills that field with a speculative merge
commit - so reading it as proof reports a merge that never happened, and that
speculative sha is not an ancestor of main at all. After any merge attempt, prove
it from the graph: the PR head, the merge sha, `rev-list --merges <merge>^1..<merge>`
equal to 1, and the merge's parents being the new base and the PR head. This sits
next to the retry rule as the same trap from the other side: the null/200 retry
taught us to look, this teaches what to look at.

**On a transparent element the contrast number is a property of the backdrop,
not of the text.** The same chip read 15.56 four times in one run and 6.76 in
another - an 8.8-point swing that looked like instrument noise and was the surface
changing underneath it. For a transparent element, measure every surface the app
can actually put behind it and report the worst, knowing which direction is worst
for that ink: for dark text the darkest surface, for light text the lightest. Pure
black or pure white is not a bound if the app cannot produce it there. This
belongs with the paint-is-the-measurement rule - a number means nothing until the
thing it was measured against is named.

**Before any browser run, syntax-check every script block in the patched file.**
A page that never boots can be your own patch: two rounds read boot timeouts as
contention when the real cause was a dropped comma in a replaced translation row,
which broke the whole script block so the page never parsed. The sweep is
mechanical: pull every script block out of index.html, write each to its own .js
file, run `node --check` on each. 96 blocks by this sweep on the tree it was
written against, zero failures expected, about a second, and it prints the block
and the file line when one fails. The habit that prevents the failure is next to
it: when a patch edits a line inside a translation table, copy the original line
and substitute inside it rather than rebuilding the line, so the trailing comma
survives - a rebuilt line that drops one comma breaks the whole block, and the
harness then reports a boot timeout with no line number. The same symptom has a
second cause: a comment inside a string literal is content, and its quotes are
syntax - patches carrying CSS comments inside JS strings whose text included
"Play now" closed the string early and stopped the block parsing. The sweep
catches both, and the sweep is what distinguishes "my patch" from "the box",
which is its whole point. A boot timeout is contention only after the sweep is
clean. This sits next to the boot-signal rule.

**A layout claim computed from one rule is a claim about the sheet, not about
the page.** A bar was reported as overflowing from a single rule's min-content
arithmetic; a later `@media (max-width:480px)` block in the same sheet already
turns it into a centred column, so there was no defect and no round. The rule
that was read was true - the page was fine. Name every rule that touches the
element, including later media queries in the same block, or say plainly that you
read one. This belongs with paint-is-the-measurement: the same mistake in another
medium, reasoning about a value instead of looking at the result.

**Run the same probe against the parent commit, served separately.** When a
change alters rendering or layout, the answer to "did this make anything worse" is
a before/after on two builds, not a before/after you remember: keep the parent
build available, serve it, and run the identical probe - same seeds, same
assertions - against both. One change was verified that way on findability, a far
row's scroll, focus into a far row, and a row that grows after first paint, with
identical results on the merged page and on the pre-rule copy. Say afterwards
which of those behaviours a test now pins. This sits with paint-is-the-measurement:
it is how that rule stays practical across a change.

## An observer in a browser guard watches the app's answer box, not the document

Four things went wrong inside one guard (w16, round 17680), and each of them alone was enough to make it red on a correct app.

**Do not run a refusal pattern over the whole document.** A guard that asked the whole document for `/cannot/` also matched
the app's own standing hints (`#spList` carries "Skip parts are for YouTube videos - this file cannot have any.") and its
help text ("Find triples that cannot all remain unmatched..."). The app had done nothing wrong; the pattern was too wide.

**Scope the observer to the boxes the app answers in** - `#libBackupMsg` (`role=status`) and `#libError` (`role=alert`) -
empty the list immediately before the action, and then assert that the answer you drove was actually caught. A list nothing
ever wrote to proves nothing either way.

**A module-level regex or constant is invisible inside `page.evaluate`.** The page is a different realm, so the observer threw
`ReferenceError` on every evaluation, every answer read as "gone", and the guard went red (or green) on an empty list without
saying why. Write the pattern as a literal inside the evaluate function.

**A guard that fails on "nothing arrived" polls first** - 200 ms for the first 3 s - and checks which element it is reading
before it calls the answer missing.

## A guard that presses a control: measure at the press, and wait on one predicate

Three ways a guard misreads a working press (w10, round 17675), each of which makes a correct app look silent.

**Measure the box at the press, not before it.** A rect read before the click is stale by the time the press lands. Re-read
the rect and `elementFromPoint` together, give the layout 150 ms to settle, and retry up to six times, then press where the
element actually is.

**Make the confirmation line part of the same wait as the change it confirms.** One predicate: the state changed AND the
line arrived. A guard that read the line on a state that had already changed, while the toast was one poll behind, reported a
working press as silence.

**A guard that takes 100 s or more is killed by the pool at 115 s.** Writing `GUARD-BUDGET: 170 s` does not raise the pool's
cap; match the declared budget to the cap, or split the guard.

## Known red on main

Tests found red on unpatched main by a lane that did not write them. A lane's own
green run does not make the suite green, so this list is stated at the top of a
report as "known red: N". Ownership stays with the lane that can fix each one;
nobody else should spend a round on them.

**What this list covers, and what it does not.** It is a record of reds a lane has
actually run and reported, not a census of the suite: a test nobody has run since a
change is not on it and may be red. As of this entry the suites run in a batch by
the stats lane are `round8526`-`round8556`, and the rest of the repo is unchecked
here. Where a red's cause is a sentence change, the row names the round that
changed the sentence, so the next person can grep for siblings instead of finding
them one at a time - `round5551` and `round5554` were the same sentence in two
pins, found a sweep apart.

| test | cause | owner |
| --- | --- | --- |
| `round8109-remembered-says-so.browser.cjs` | `page.goto` to localhost:8443 times out before any assertion; red at an older base too. **The behaviour behind it was verified by hand with a pinned fixture** - the own-subtitle restore comes back at +1.0 s after a reboot and re-pick, both rows say "(Remembered for this video.)", and the shift is applied (the overlay is empty at 1.0 s and shows the line at 1.7 s) - so this is red for the harness, not the app | unowned |
| `round8110-sync-row-says-remembered.browser.cjs` | same: `page.goto` to localhost:8443 times out before any assertion, red at an older base too, and the behaviour it protects was verified by hand with a pinned fixture. Red for the harness, not the app | unowned |

Fixed, with the reason it was red and the proof it can now fail:

| test | was | fixed by |
| --- | --- | --- |
| `round6014-remembered-timing-says-so.browser.cjs` | its fixture regenerated its own timestamp, so the pin could never pass and had been proving nothing | worker 2: the fixture is built in-page with a pinned `lastModified` so the seed survives the reload the test makes; proved the pin can fail by removing the offset save in a scratch worktree and watching it go red. Merge `fd3553e` |
| `round5551-search-all-lists-chip.browser.cjs` | its expectation still asserted the sentence rounds 8431 and 8432 deliberately replaced (sentence changed in 8431/8432; grep the family for the old words), so it was red on main from 8431 until someone swept for regressions | worker 5: the expectation follows the new sentence (test-only). Merge `4bc217a` |
| `round5554-voice-search-keeps-the-summary.browser.cjs` | red on main since 8431/8432 replaced a sentence - the same sentence as `round5551`, in another pin. Reported fixed by worker 5, still listed until this lane runs it green | worker 5: this lane ran it green on main at 11:56 IST on 2026-12-12 ("a voice search keeps the search summary instead of writing over it"), so it is off the list |
| `round5557-chip-only-when-a-match-exists.browser.cjs` | the third pin from the same sentence change (8431/8432), never on this list before because nobody had run it | worker 5, reported fixed; this lane ran it green on main at 11:56 IST on 2026-12-12 and it is off the list |
| `round3490w4-focus-ring-inside-clip.browser.cjs` | listed as a focus-ring pixel test with no cause recorded, so nobody could tell whether the app or the test was wrong, and the fix behind it was never confirmed by a run | worker 4's fix, confirmed by this lane on main at 11:56 IST on 2026-12-12: the flush chip, the flush checkbox and the flush player button each paint the ring inside their own edge, the band is anchored to the edge of each control in both states, a control outside a section body still paints its ring outward, and the negative control (`outline:none`) reports 0 ring pixels on both sides. **Re-run it on any change to the focus ring or the section body's clip** - the pass is a measurement, not a promise |

A sentence census, done once rather than a pin at a time - three numbers at three widths, each with the
pattern that regenerates it:

| pattern | width | files |
| --- | --- | --- |
| `grep -rln "Try another word" tests/*.cjs` | substring, top-level tests, index.html not searched | 17 |
| `grep -rlF "Nothing matches. Try another word." tests/*.cjs` | the exact sentence | 14 |
| `grep -l 'assert.*Nothing matches. Try another word.' tests/*.cjs` | the sentence on an assert line | 9 (8 browser pins and the static `round8443`) |

The third is the number that answers "how many tests break if this sentence changes again", and it is the
one to quote: of those 9, three were stale (5551, 5554, 5557). The other five files mention the sentence
without pinning it - inside a longer expected string, in a comment, or asserting it is no longer printed.
Record the pattern and the width with every count; a count alone is a fact with an expiry date.

A cheap measure of the wider problem, run once: of 6007 test files, **none**
carry neither an assertion nor a failure path once helper modules and the several
harnesses are excluded - a first pass said 46, and that number was an artifact of
knowing only one harness and counting exported helpers. So the four above are
runtime failures, not vacuous tests. Vacuous *assertions* inside files that do
assert are the remaining risk and need reading, not grep.

**Before merging a sentence change, grep the tests for the old sentence.** A round
that rewrites a sentence leaves its own pin asserting the old words, and nothing
catches that until a sweep finds the test red on main - which is how
`round5551` sat red from 8431 to a later regression sweep, its expectation still
quoting the sentence 8431 and 8432 replaced. Three lanes have hit this from three
directions. The grep is the whole check: search the tests for the words being
removed - the words on screen, not the key you are changing. A pin copies the
rendered sentence, which is a different string from the identifier, so a search for
the key reads as satisfied while the pin stays red: two of my own pins sat red on
main for exactly that reason, one after a total line changed "2 videos" to
"2 YouTube videos" and one after a streak became "day goal streak". Fix the pin in
the same commit as the sentence.

The rule was broken by the very rounds that created the problem. Rounds 8431 and
8432 replaced the no-match sentence in the library search, and neither grepped the
tests for the words it removed. Three pins went red on main behind them - 5551,
5554 and 5557 - and stayed red for hours until three separate regression sweeps
found them, one at a time. The rule as written already covered this; what failed
was applying it in the round that changed the sentence. So: a sentence change is
not finished until the old words have been grepped and every hit run, and a sweep
that finds one stale pin greps for the whole sentence rather than stopping at the
first red - the second and third were found only because the first sent someone
looking.

**A round that adds or changes a translation key runs the coverage gate before
merging, and names it in the report.** A key changed in English went to main with
the gate red, so that sentence read English on a Hindi or Gujarati phone until
another lane repaired it - and the report that landed it named two other sweeps,
neither of which was this one. The gate is `node tests/round373-trcoverage.test.cjs`
(4790 literal `T()` keys against 12335 rows on the tree this was written on); it
needs no browser and takes under a second.

What it actually does, measured rather than assumed: adding two keys with no rows
and running it once printed **both** and exited 1, so one run shows the whole
missing list. The discipline is still to re-run after fixing, because a repair can
introduce a new key. And it only sees literal `T("...")` calls, so a key built from
a variable needs `round5946` and `round8137` as well.

**A pin that checks a translated sentence asserts in a second language, or it is
testing the fallback.** `T()` returns the key itself when a row is missing, so an
assertion on the English sentence passes whether the row is wired or not - a pin
written that way would have stayed green with its row deleted. The same pin now
switches the page to Gujarati and requires the Gujarati sentence, which only a
real row can produce, and it goes red when the row is removed. This sits next to
the coverage-gate rule as the same concern from opposite ends: the gate finds a
key with no row, this finds a pin that cannot see one.

**A line and a chip on the same empty screen must name the same cause, and the
cause a line should name is whichever thing would actually change the screen if the
person did what it says.** A library search scoped to Favourites said "Nothing
matches. Try another word." while the Search all lists chip beside it led straight
to three matches in another list - the word was right and the scope was the reason,
so the box blamed the person's typing. The stronger case proves why naming "a"
cause is not enough: scoped to Favourites with Only rated on, the line blamed the
filter, and turning the filter off showed nothing - the scope was the reason all
along. Following the advice changed nothing, which is the test. This sits with the
true-sentence rule: a sentence can be true of one condition and attached to
another.

**A probe must use an input that can trigger the condition it is looking for.**
A measurement of whether the `<track>` row keeps a refusal used a 763 KB file -
under that row's 2 MB cap - so the row accepted it and reported a load, and the
conclusion drawn from that run was "the row never refuses", which was wrong. The
same file was refused on the other row only because that row's cap is 600 KB.
Nothing about the probe was broken except the input. Before trusting a negative,
ask what in the input could have prevented the condition from arising at all.

**When two things are supposed to agree, sweep every instance on the live page
rather than checking one by reading.** Visible text and its accessible state, a
label and the control it names, a count and the rows under it - compare them
across the whole page in one pass, not one case at a time. A sweep of every
element whose text ends in "on" or "off" against its `aria-pressed` found exactly
one disagreement in the app - the queue's Feed limit, which lit its class and
changed its wording without ever marking its state - in four lines and one pass,
with no reading of paint functions. The sweep is usually cheaper than the reading
it replaces, and it finds the instance nobody thought to name.

**A test that measures a row's box must make the row paint first.** Rows carry
`content-visibility`, so an unpainted row reports its 160px placeholder: a test
asserting that a note line adds height read 160 and 160 and went red on main for a
product that was fine. Scroll the row into view before measuring, the way the
far-row test does. The dangerous half is the opposite case - a test asserting two
rows are *equal* now passes because both read the placeholder. So the rule has two
halves: paint before measuring, and treat an equality assertion over geometry as
suspect after any `content-visibility` or containment change.

A sweep of eleven tests that assert a row's height found two that could not fail:
one measured before the row painted (both sides 160), and one compared a row with
itself, so it was true even painted - 200px of padding on the mark did not move
that row at all. Both are real assertions now, the second replaced with the claim
it stood in for. This is what the vacuity question looks like at the assertion
level rather than the file level: a comparison of a thing with itself, or with a
value that cannot change, is not a measurement.

The way to tell the two apart is to break the thing the test is about in a scratch
copy and watch for red: a forced block style on the mark made the first test fail
at 164, 164, 171 and left the second green, which is what said the second needed a
different claim rather than a better measurement.

**Run your own lane's pins in batches, not only the ones your round touches.** A
batch of ten caption pins in one pass gave nine passes and one red on main, and
the red's subject was a sentence that had gone stale when a fourth format shipped
- a pin guarding a wording rather than the agreement it was written for. Unlike a
sweep, the red arrives with its own explanation already written: the pin names
what it expected and what it got. Treat a red on main as a lead, and let the pin
say whether it is a stale sentence or a real regression.

**The rule bites the round that writes it.** Round 8546 changed a count's wording and wrote a pin
for the wording it shipped - `Average per play: 1 min · 4 plays`. Round 8547 gave that same count
its source word hours later, and 8546's pin went stale on the day it was written, by the lane that
wrote it. A round that changes the wording of a count greps for the old wording before it merges,
and that includes the test the same round just added: the pin is the last reader to be updated,
not the first, because it is written against the sentence the round is still changing.

**A helper declared in one closure and called from another is dead code that looks alive.** Round
8552 declared `anyStreakCapped8552` inside the goal block's closure and called it from the two share
cards' closures. Both cards threw "anyStreakCapped8552 is not defined" and drew nothing for as long
as nobody opened one, and 8552's own test passed the whole time - it opens the panel's goal line,
which lives in the declaring closure, the one place the name resolves. A round that adds a helper
called from another closure needs a test that opens the caller, not the declaration. This is not the
fixture-that-cannot-reach-the-edge failure: there the input is wrong, here the test is aimed at the
wrong caller. And when a canvas card's pin reports an empty string where text should be, read it as
a dead surface first - "stale pin" is the cheaper explanation and it was the wrong one.

**A count may keep a scope wider than the screen only when its own words name that scope.** The
history line's "2 / 4 finished" names history, so it may count all of history while a filter chip
narrows the rows below it. An unlabelled "3 unwatched" beside a row count that follows the view
names the list, so it has to follow the rows on screen. The test is one question: does the count's
wording name a scope wider than what is on screen? If it does, it may count that wider scope; if it
does not, it follows the rows. A figure that is right about a set the reader is not looking at is
the same defect as a wrong one, because nothing on screen says which set it counted.

**A non-breaking space makes the same sentence a different string.** The card renders
"weekend 24 min/day" with a non-breaking space, while the paste and the saved file carry ordinary
spaces on purpose (8512, 8545) - so a comparison across that boundary needs normalising on both
sides, or it reports a missing line that is present. It cost round 9004 its first red and the app
was right both times. This is the fixture-reaches-the-edge family in text: the string a reader sees
and the string a test compares are two objects, and only one of them is the sentence.

**A patch script replaces a whole line, not a prefix of one.** A script that swapped the first
half of a long `status.textContent` line applied cleanly and its test passed, and the line the
diff removed appeared nowhere in the script, so the removal was unauditable - the pre-push gate
refused it with "unauthored removal in index.html" while the patch itself looked honest. Replace
the whole line and assert it appears exactly once. Two traps sit beside this one: a line carrying
literal `\u00b7` or surrogate escapes has to be held in a raw string, or Python turns the escapes
into characters and the script quietly matches nothing; and a prefix match is how a lane reverts
someone else's half of a line without meaning to.

**A count that goes into a report comes from a whole read.** Three wrong numbers in one day came
from clipped reads: a grep whose long line was truncated hid two call sites and a live control was
reported dead; an assertion message cut by `tail -6` hid which assertion had failed; and a test's
own case list piped through `tail -5` turned seven cases into six in a report to main. When the
number is going into a report or a commit message, print the whole list or count it with `wc -l`,
and never quote a figure taken from the end of a stream. The tell is easy to miss because a tail
of a list looks exactly like the list.

**A header that names a rule is a claim the code has to keep.** Round 7533 stopped the
spreadsheet writing a row for a day or an hour with no whole second, and its header said the
video rows already followed the same rule from round 3484. Round 3484 had changed the saved
text file's wording to "No watching"; the spreadsheet's video rows kept writing 0 in the
seconds column beside a link. The fix was two lines, and the cost of the wrong header was that
the rule looked kept for as long as nobody read the rows. When a commit cites an earlier round,
read what that round actually changed before writing it into the header.

**And a fixture that cannot reach the edge cannot see it.** 7533's fixture holds a single video
at 7201 seconds and asserts that its row is still there, so the claim it repeated about the
video rows was never exercised - the assertion tested the case that already worked. The same
shape as the 35-second fixture that hid the 61:40 clock. A fixture has to hold the state the
rule is about, here a video with a play and no whole second, or the pin agrees with itself.

**A number written into a comment is a fact with an expiry date.** A guard's
header said "1,612 ids, 4,745 live"; another lane merged an element and both
became false on main, and nothing in the repo can notice. State the property
instead - "every id is unique, every aria reference resolves" - and let the run
print the counts. If a number genuinely has to survive in a header, anchor it to
the commit it was measured on and say it is not current.
