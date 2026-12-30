# Guard discipline: what a guard has to pass before it counts

Every rule below was paid for by a round that got it wrong first. The round is named beside the rule so the sentence can be
checked instead of trusted. Read this before writing a guard, and before believing a green one.

The numbers are stable references. A lane note, a report or a guard comment cites a rule by its number, so a section keeps
the number it was written with; a new rule takes the next free number, and a section is never renumbered to close a gap.

## 1. Read the name the browser computes, not the attribute the page sets

`aria-label` is not the accessible name. Round 9882's label-in-name sweep compared visible text against
`getAttribute('aria-label')` and reported two real misses; read through CDP `Accessibility.getPartialAXTree`, both
chips were named "Highlight - Jump to the video's most-liked moment, as marked by viewers" and "Loop highlight - Loop
the video's most-liked moment, twenty seconds each way". The app's convention is visible text, then `" - "`, then the
description, so the attribute misses by construction. Re-measured in round 9885 over 1937 controls: 29 flagged by the
attribute, 0 real.

## 2. Read the script the page names, not the file the code used to live in

A test that fetches `/index.html` and asserts on the source shape measures where the code used to be. Round 9353 moved
those rules into `app-*.js`, and round 9881 found two guards still reading the old file: one reported "got 0" for two
filters that were both present, the other 0 mentions of a rule defined at `app-3:277`. They read the scripts
`index.html` names now and take the one carrying the symbol, which survives the next relink because it asks the page
rather than a filename.

## 3. Scroll the element into view before asking about it

`content-visibility: auto` (round 9650) keeps an off-screen card out of layout, and out of the accessibility tree with
it. Round 9885 found `#lpRotBtn`, `#lpSubMinus5` and `#rpExportAll484` coming back `role: none, ignored: true` from
`getPartialAXTree` while their computed style read `display: block; visibility: visible` and no ancestor carried
`aria-hidden` or `hidden`. Scrolled into view they are ordinary named buttons. A sweep that does not scroll each
element in first reports a card it never looked at as unreachable.

## 4. Plant into a state that actually hides the thing, and prove the plant landed

A mutation has to be present in the file, on the path the test drives, and in a state that hides what the guard claims
to watch. Round 9883's first plant went into `#battStatus`, which is rendered once the controls panel is mounted, so
the guard correctly said nothing; the plant into `#installHelp`, hidden in that state, failed it at once with one write
recorded. A PASS under a mutation that did not land is not evidence either way.

## 5. A guard that passes on unpatched main is the proof the premise was false

Round 9882's label-in-name test passed on unpatched main. That is not a green to land: it says the thing the guard
claims to catch is not there. The test was deleted rather than landed as a green that proves nothing, and the figure it
produced was withdrawn.

## 6. An empty verdict is the instrument's ignorance, not the app's health

Round 9296's mutation, run during worker 8's guard audit: the first run printed no assertion at all, and it was nearly
read as a pass. The re-run produced the failure cleanly. A guard that prints nothing has said nothing. Re-run it before
recording anything, and treat silence the way a red is treated.

## 7. The proof a click worked is the state, not the click

Round 8800 (w6) lost three probes to a click that reported success. The probe measured `getBoundingClientRect` after
`scrollIntoView`, called `mouse.click` on the centre it had just computed, and printed `hit: null` from an
`elementFromPoint` taken at the same moment. The rect had gone stale between the measurement and the click, so the press
landed on the page next to the button, the switch never toggled, and the card was then read as saying "off" while the app
had been asked nothing at all. The same probe, using the driver's own `page.click`, toggled both switches first time: it
scrolls, waits for actionability and hit-tests at the moment of the click.

The rule: the proof a click worked is the state it was supposed to change, read after the click. On a tall page, use the
driver's own click rather than a hand-computed centre. Print the before and after state of the thing the click should
have changed (round 8800 read `aria-pressed` on both chips), so a click that missed shows up as "nothing changed" and
not as the app refusing.

## 8. A surface that opens on a key is invisible to a sweep that only opens buttons

Round 9924 (w17): four sweeps of a Hindi page looked for elements that hold a video's name and carry no dir, and all four
reported their list complete. The shortcut sheet's own find box was not in the document during any of them, because the
sheet opens on pressing `?` - and a sweep that opens every `details` element and clicks nothing else never presses a
key. The field turned up only when a round set out to open the sheet on purpose.

The rule: before a sweep is called complete, list the ways the surfaces it covers come into the document - a `details`
toggle, a click, a key, a hash, a stored flag - and open one of each. A sweep reports the ground it covered, so a surface
it never opened is not a clean result; it is ground the instrument never stood on.
## 9. A state is not an answer: a live region says what happened, not what it holds

A live region is announced on every text change, so whatever the app writes into one is said out loud, whether or not
anyone asked. The distinction that decides what belongs there is what the sentence is, not when it is written:

- An **answer** is what just happened to the person - a run started or stopped, a save was refused, a range was rejected,
  another tab cleared what they were reading. It is announced, because they acted and the app owes them the result.
- A **state** is what the region holds - "No clips yet.", "Itinerary ready.", "Cues are disarmed.", "No companion
  captions loaded.", "22 sec watched". It is read when the person opens the card and reaches it, and it is not announced.
  Saying a state on load is the app talking to itself.

Measured, not assumed: rounds 9888, 9910, 9911 and 9913 each drove the state and counted announcing writes into lines
off the page. One video load announced fifteen analysis-card resets; the first five seconds after load announced three
closed-card empty states; the clip card announced a stop for a run that never happened; the stats card recited six
totals every ten seconds of playback, for as long as the video ran. None of those sentences was false - every one was
still in its line to be read. What was false was that they were spoken.

Two shapes do the work, and they are not interchangeable:

- **Per element**, in the markup: `role="status" aria-live="off"`. The line keeps the marker the app's card-toast rule
  reads and is never announced. Use it when every sentence the line can hold is a state. It has to be in the markup, not
  set by a boot-time pass, when the card is built after the page settles (9910 failed its first attempt exactly there).
- **Per write**, in the writer: mark the region off for a state and `polite` for an answer, so one line can hold both.
  Use it when the same line carries both kinds (9911's clip line: "No clips yet." and "Itinerary stopped."), and keep
  the answer reachable - the test proves the answer is still announced after the state is silenced.

The guard has two halves, and a round that proves only one is half a round: nothing is announced with nothing happening,
and the answer is still announced when something does. Both are shown able to fail, one plant each - the state mark
removed fails the first, the answer path removed fails the second. And the card must stay readable: a line silenced by
`aria-hidden`, by an empty region or by a card that cannot be opened is a different failure from one that talks, and the
guard asserts the text is there and no line is hidden from the tree.

The same rule covers a repaint nobody asked for. A region written because something repainted - a stats tick, another
window's save - is announcing the app's plumbing, not an event. If a person needs to know that another tab changed what
they are looking at, that is an answer and gets one sentence, once (9912: a clear from another tab speaks; an arrival
does not).
## 16. Check the state you are measuring in, not the state you asked for

Round 8805 (w6) went to read the app's failure sentences in Hindi and Gujarati and got every one of them in English,
which reads exactly like a whole untranslated family. It was the probe: the language was seeded in one init script and
passed in through a second, so the seed ran before the language was known and stored `en`. Nothing was wrong with the
app, and the readings would have been filed as a defect family if the page had not been checked first.

The rule: before recording what a page says, read back the state you meant to put it in - `prefs.lang` and one visible
word in that language (round 8805 used the search button) - and print them beside the reading. A probe that is silently
in the wrong language, the wrong theme or the wrong account turns a clean surface into a fake defect, and it is the same
shape as every other false red in this file: the instrument was never in the state the claim assumes.

## 17. Two ways an instrument double-counts

Round 8807 (w6) pinned a copy claim with an instrumented probe and met both of these; each one makes a passing proof
worthless without any code being wrong.

**A click can run a handler twice.** The harness's own click retried once, and the handler logged two `execCommand`
calls for one press. A test that asserted "exactly one attempt" failed on an app that was behaving. Assert what must be
true of every attempt ("each asked for copy") and what must be true of one ("one of them really returned true"), not a
count that measures the instrument's retries.

**Arming a probe twice nests the wrapper.** The second arm wrapped the first arm's wrapper, so a single call was logged
twice and the second half of the test carried the first half's entry - which read exactly like the app lying about a
copy. Capture the real function once (`window.__realExec = window.__realExec || document.execCommand.bind(document)`) and
always wrap from that.

## 10. A shared harness that serves its own tree makes every old-tree comparison meaningless

Round 8490 (w4) found `tests/round538-harness.cjs` resolving its document root from `__dirname`, so it always served
the tree the harness file lived in, whatever directory the test was launched from. A lane ran a probe from a worktree
at an older commit to compare against that tree, got an identical result, and only caught it because that tree's bundle
had no `lpNothing9809` and no "Nothing to copy yet." string at all - the probe could not have been running it. Two
lanes lost an hour to it, and every old-tree comparison made that night rested on the same line.

The harness serves the launch directory now, prints which tree it served and which commit that tree is on when it
differs from its own, and refuses to run at all when the launch directory has no `index.html`. When a comparison
against an older tree matters, say in the report which commit the instrument served, not which commit you meant it to
serve - a run that names the tree is the only run that proves anything.

## 11. A cleanup that fires on the wrong condition destroys the thing it was cleaning up

Round 8488 (w4) taught land.py to close the pull request it abandons, so a lane cannot leave an open PR with a verified
commit that a reader later takes for a landed round. The first version closed on any 405, and its own landing was
refused with `mergeable_state` `clean` - a head that had moved a moment earlier, not a conflict - so it closed its own
PR #3439 with a verified commit in it and nothing merged.

The rule now is `closes_a_pull_request()`: only a pull request that cannot merge (`mergeable` false, or state `dirty`)
is closed. A refused merge on a clean or blocked state is a head that moved or a check that has not settled, and the
same pull request still merges, so it is left open with the `--resume` command printed. A guard that tidies up after a
failure has to be as careful about what it tidies as the landing is about what it lands.

## 12. A coverage walk has to drop what an ancestor made untouchable

Round 9947 (w5) measured the page at 320x568 for controls painted over at their centre and reported three - the sleep
pill's own buttons, one of them 16x8. They are not defects: `#sleepPill` is `opacity:0; pointer-events:none` until it is
showing, so they are neither visible nor tappable. Filtering on the element's own computed style is not enough; the walk
has to go up the ancestors for `opacity:0`, `pointer-events:none`, `visibility:hidden` and `display:none` and skip
anything it finds. Without that, every hidden overlay on the page reads as a collision with whatever is beneath it.

## 13. Pairwise overlap is unusable on a page of nested containers; hit-test the centre

The same sweep's first version compared every control's rectangle against every other's and reported 690 "overlaps" at
320px wide - almost all of them a container sharing a band with its own children, or two rows that happen to cross an
absolutely positioned element. Hit-testing each control's centre - `document.elementFromPoint` at the middle of the box,
asking whether the thing a person would tap receives the tap - reported 3, and 0 once rule 12's filter was in. Overlap is
only a defect when the tap lands on something else; rectangle arithmetic on a nested page finds geometry, not defects.

## 14. A property check reads the statement that claims, not the handler that contains it

Round 9825 (playlists lane) audited every chip in the playlist card for four properties and reported a table: does it
save the playlist, does it repaint, does it read the save before it claims, does it refuse when locked. The check for the
third property searched the whole handler for `=== false` - and two chips that saved and then claimed without reading
anything passed, because their toast line carries the verdict and the line that claims does not. The table said "reads
the save: yes" for both. Round 9827 found it the hard way, when a one-shot flag that had been hiding the defect was
removed and both chips started announcing saves the device had refused.

The handler is not the unit. Find the statement that puts the words on screen and ask whether that statement is
conditional on the write it describes; a verdict that appears anywhere else in the handler, or in a neighbour's state,
proves nothing about the sentence a person reads. Any audit table built by searching a handler is suspect until it has
been re-read line by line at the claiming statement.

## 15. Liveness is decided by the parser, not by the spelling in the file

Round 9694 (w2) had a batch of nine dead translation rows ready and one row that looked dead by every count: its key
appears once in the tree, and a twin row with `two&#39;s-complement` appears twice. The twin is the dead one. The second
occurrence of the entity spelling is a `data-ws` attribute inside `card.innerHTML`, and the HTML parser turns `&#39;`
back into an apostrophe before the string is ever used as a key - so the row with the plain apostrophe is the one that
answers at runtime, and the row that looks live in the file can never match. Deleting the apostrophe row would have
shown that paragraph in English in Hindi and Gujarati, and no coverage check would have noticed, because the row the
scan called missing is the row that was there all along.

A scan compares the file against the file. The app looks up whatever survives the path from the file to the call: an
HTML attribute read back through the parser, `\uXXXX` unescaped by the JS engine, `&#39;` and `&amp;` decoded by the
HTML parser, a string built by concatenation, a key passed through `T(variable)`. Count occurrences in the file to find
candidates; decide liveness by the key the runtime actually looks up, after every parser and unescaper between the file
and the call.

One step further (round 9700, w2): the key the runtime looks up can also be built at the call. The WAV stereo magnitude card
paints its nine transition headings with `T(from + ' to ' + to)` over three words, so "Left greater to Right greater" and
its eight siblings each appear once in the file - their own row - and a literal count calls all nine dead. They are the
only literal trace of a live feature. Liveness is decided by the key the runtime builds, not by whether the literal
appears elsewhere: before deleting a row, look for `T(` calls whose argument is not a literal, and for a literal that is
a prefix or suffix of the row's key next to a `+`.

What that check does not cover: it finds a key assembled from literal parts. A key assembled from a data table, a template
string, an array joined at runtime or a value read from the DOM is invisible to it. Nothing in the tree can prove such a
row dead; only running the card and logging the keys `T()` is asked for can. Say so in the round that deletes the row.
Audited with this check at the time of writing: the 39 rows removed in rounds 9690, 9693, 9694 and 9698, none built.

Beside it, the same round's other mistake: removal is by bracket-matched substring, never by line. One of those rows
shares a physical line with dozens of others inside a one-line `Object.assign(TR_MSG, {...})` block, so deleting "its
line" removed the block, and `round373` named the casualty - "Download reversed excerpt WAV" had no row - which is the
only reason it was noticed before it landed. A line is a unit of the file, not a unit of the table.

And the gate belongs where the mistake cannot escape. The same landing was refused for a committer address typo
(`benedanikhilkumar`) that the author override had hidden from me and that nothing in my own report would have caught;
the gate read the committer, refused before the push, and nothing had to be undone. A rule that depends on a person
reading their own output is a rule with a hole in it.

## 18. A scan for `id="` cannot see an element whose id is assigned by script

Round 9960 (w17): three sweeps of the app looked for every text field on the page and each reported its inventory
complete, while the subtitle-search box was in the app the whole time. It is built by a script - `var inp =
document.createElement("input"); inp.id = "lpSubSearchQ"; ...` - so it has no `id="..."` anywhere in the source, and a
scan that reads markup only sees the box's CSS and the two help entries that name it. That reads exactly like a help entry
pointing at something the app does not have, which is a different bug and would have been fixed in the wrong file.

The rule: a sweep of "every field" or "every element with an id" looks for both shapes - `id="..."` in markup and
`.id = "..."` or `setAttribute("id", ...)` in script - and the two lists are compared before either is called complete.
A surface the scan cannot see is not absent; it is unmeasured.

## 19. A fix that adds a second copy of what it fixed is not a fix

Round 9460 (w2) found the shortcut sheet carrying its own copy of the settings panel's filter. Round 9457 had changed the
panel's rule - a one-letter query asks about a key, not about every sentence containing that letter - and the sheet still
answered the old way: pressing `?` and typing "m" returned 35 of 64 rows. The sheet had been written by copying the
panel's words, so the fix reached one copy and left the other. The repair was not to fix the copy; it was to delete it,
so the panel defines one matcher at boot and the sheet asks it.

Round 9692 is the same shape one level up. `round373` checks the repo page, where every translation row is inline. The
build moves 11,819 rows per language into `lang-hi` and `lang-gu` packs, so the page that ships is a second copy of the
table, and a row the splitter drops reaches a reader as English with the coverage check green. The guard that exists for
the first copy does not cover the second, and the second is the one people read.

Ask of every fix: how many copies of the thing does the tree hold, and which of them did the fix reach? A fix that
reaches one copy and leaves the other has made the two disagree, which is worse than the defect it closed. When the
copies are the same words in two places, delete one; when they cannot be deleted - a build artifact, a generated file -
the check has to run against the copy that is read.

## 20. A visually hidden span is a 1px box on purpose

The text-scaling sweep's first run failed at 16px - the size nobody was testing for - on two elements: the finder's
`#vpPalHint` and its `#vpPalLive` results counter, both `sr-only`, which is a 1px box with `overflow:hidden` and how the
text gets read out without being painted. A sweep that asks "is this box smaller than its text" answers yes for every
screen-reader-only element on the page, so it fails on the one class of element that is meant to be clipped. Anything
under about 3px in either dimension is hidden by design; skip it before asking whether it is clipped.

## 21. A fix that moves a rule onto a broader event takes the narrower listener with it

Round 9854 (lane 13) moved "entering full screen turns the video landscape" off the link's Full screen chip and onto
`fullscreenchange`, so a local file's full screen would get it too. It left the chip's own listener in place. Both
fired on the same entry, so the link asked `screen.orientation.lock("landscape")` twice for one full screen while the
file asked once - and nothing a person sees would ever say so. Round 9857 found it an hour later while sweeping the
exits, and the guard now asserts one lock per entry on both routes: one, then two entries, then three.

The shape is general: a rule widened to a broader event keeps running wherever it used to run unless that listener is
removed in the same commit. A duplicate is invisible in a screenshot, in a click, and in any reading that asks "did it
happen" rather than "how many times did it happen". When a rule is widened, count the calls in the same round.

## 22. A routed request never reaches the service worker

Round 9951 measured the library-pictures card end to end: four pictures saved into `vp-thumbs-v1`, and the favourites
row still drawing one with the picture host answering 404. The first two runs said the row showed the app's 320-wide
fallback, which reads exactly like a broken promise. It was the instrument. With `context.route()` active, Chromium
serves the intercepted request itself and the service worker never sees it, so a saved copy can never be read back:
the cache held all four pictures, the page could `cache.match` each of them by the very URL the row asked for, and the
request still went to the route's 404 instead of to the worker.

The shape is general: any interception layer - a page route, a proxy, a stub - sits in front of the worker, and a green
that depends on the worker has to be taken with the interception off. Make the host real instead: a local https server
answering on the `Host` header, `--host-resolver-rules=MAP i.ytimg.com:443 127.0.0.1:<port>` to reach it, and that
host in the certificate's SAN. The row then renders at the size the test served (333 wide here) rather than at the
fallback's 320, which is what makes the width an instrument rather than a decoration.

## 23. A test that manufactures the condition it tests has to assert the condition exists

Round 9845 (timers) landed a guard for "a frozen tab does not lose the sleep timer" that froze the page with
`Page.setWebLifecycleState` frozen. That freeze does not freeze. A plain 100 ms interval, put in the page only as a
meter, counted 10 ticks before the freeze and 40 after three seconds of it; `document.hidden` stayed false throughout;
and bringing a second page to the front did not hide the first. The page never stopped, so the sleep timer would have
fired whether or not it held an end time, and the guard was green over a claim it had not tested.

Round 9846 found it and replaced the mechanism. The stall is now the debugger paused, which stops the page's script
outright, and the same guard passes on it: seven seconds left, stalled twelve, and the timer has fired when the page
runs again - store cleared, file paused, the card saying so. The same stall answered the eye rest, the one timer that
counts its own ticks: it comes back where it froze, fifteen then fourteen, so a stalled tab stretches the rest instead
of ending it early.

The general form: when a test manufactures the condition it tests - a freeze, a throttle, a clock jump, a dropped
network, an offline state - assert the condition exists before asserting the behaviour. The meter does not have to be
the thing under test; a counter that must stop, a timestamp that must not advance, a request that must not arrive will
do. A freeze that does not freeze is a measurement of nothing, and it looks exactly like a pass.

## 24. A reset that does not remove untracked files does not return the tree to the state you are resetting to

Round 9859's prep (lane 13) re-applied a bundle round with `git fetch` + `git reset --hard origin/main`, then relinked
app-1 and regenerated the patch module. The first attempt died on the landing lock after it had already relinked, so
the new bundle was untracked; the next attempt's reset left that file where it was, the relink produced a second name,
and the prep refused because the tree held two app-1 bundles a moment after being reset to a commit that holds one.
`git reset --hard` returns tracked files to the commit. An untracked file the previous attempt wrote is not tracked,
so it stays, and the symptom reads as a broken tip rather than as a leftover.

A prep that resets has to remove what the previous attempt wrote outside the index: `git clean` scoped to the paths the
round creates, or an explicit remove of the untracked bundle names before the applier runs. Two lanes read the same
refusal as "main moved" and re-fetched, which cannot help.

## 25. A guard's cost is part of whether it runs

Round 8822 (w6) took `tests/round8176-gujarati-nothing-to-do-infinitive.test.cjs` from 23.1 s to 0.24 s without changing
a single assertion. It had been the slowest guard naming index.html, so the landing desk skipped it by name on every
bundle landing - the check existed, was correct, and never ran.

The cost was one line: `lineOf` was written `src.slice(0, i).split('\n').length` and called once for every table entry,
so each call copied up to the whole page and split it. At eleven megabytes and some thousands of entries that is
quadratic in the page size. Nothing about it looked slow - a line number is the cheapest thing in a test - and it only
became visible when the page grew past the point where a person would ever read it. The fix was one pass to build the
line starts and a binary search per call; the reported line numbers are identical, which is the only property a faster
guard may change.

Two rules follow. First, measure a guard's own time before deciding it needs a named budget: 23 seconds of arithmetic
looked exactly like 23 seconds of browser. Second, a skipped-by-name guard is not a deferred guard, it is a guard that
rots - it stops catching anything the day it is skipped, and every round after that lands with one fewer check than the
lane believes it has. Prefer making the check cheap to granting it an exemption.

Evidence: 23.1 s before and 0.24 s after on the same tree, same output (7,453 Gujarati values, 14 rules, the 7 fixed
lines still present and still used), and the `src.slice(0, i).split('\n').length` shape as the cause.

Round 8516 gave slow guards a way out: a guard declares its own budget and says why, in the guard itself. Rule 25 and
that mechanism are one rule, in this order. Make the check cheap first - the arithmetic case above cost nothing to fix
and nobody had looked. If it genuinely cannot be cheap, and a browser launch is the real case, then it declares a budget
and the guard itself carries the reason. A budget is the escape hatch for work that has to be slow, not the first answer
for a guard that is slow by accident, and "23 seconds of arithmetic looks exactly like 23 seconds of browser" is the
mistake to make in the other order.

## 26. A round number is not a unique handle

Six commits on `main` are labelled "Round 1001", three are "Round 8462", three are "Round 9805" - all since
2026-12-16. Two lanes pick the same next free number often enough that it is ordinary, not rare: each lane keeps its own
block, the blocks overlap, and nobody reconciles them at merge time.

That makes a round number a label in prose, not an identifier. Anything looked up by number alone can land on another
lane's work: worker 12 read one of its own attempts as aborted when it had merged, because it searched for a number
another lane also held. The number is still worth writing - it is how a person finds the round in a list - but the
handle to cite, quote in a message, or check against `main` is the merge sha, and the proof that a round landed is the
two git facts (both shas are commits, the merge's parents include the round's commit), never the number and never the
pull request's merged flag.

Two rules follow. First, when a report or a handoff refers to a round, it carries the merge sha next to the number.
Second, when a lookup by number returns something unexpected, check whether another lane holds the number before
concluding the round was lost, reverted or duplicated.

The numbering guard makes this page a queue by construction: rule n+1 is refused while rule n is not yet on `main`, so a
lane with a rule written and staged can be blocked behind another lane's unlanded rule. That is the guard doing its job,
and the cost is a wait, not a lost round. So a lane should check the highest number on `main` immediately before it
lands, not when it starts writing - a number that was free when the rule was drafted may be on `main` by the time it is
ready. If the queue ever costs more than it saves, the answer is stable slugs instead of numbers, not a looser check.

## 27. A script that names its input by a label can silently use yesterday's input

Round 10001 (playlists lane) re-scoped itself halfway: the first patch fixed a refused write, the second fixed the real
defect - the row's remove chip moving the video to the end of the list instead of removing it - and the second patch went
into `apply10001b.py` while the landing script still called `apply10001.py`. That script applied cleanly, because the
superseded patch's markers were still in the base; the marker-count assert that exists to catch a patch drifting past
its base cannot catch this, because the old patch has not drifted. The gate then ran the round's own test against a tree
carrying the rollback change and not the merge fix, and reported it as the round failing: two gate runs spent on a
pre-fix bundle that the lane had already replaced by hand in its own worktree.

A label is a round number, a task name, a "latest" symlink, a file named after the day. None of them say what is inside.
Identify the input by its content - a hash, or the marker the patch itself asserts on - or regenerate the script in the
same breath as the patch it names. The general form: when a script and its input are both named by the same label, the
pair can drift apart without either of them changing, and the failure surfaces in whatever the script produces, not in
the script.

Evidence: the same tree passed the test twice by hand and failed it twice through the landing script; pointing the
script at `apply10001b.py` turned the gate to "36 guards, 35 passed, 0 failed" and the round's own test to passed.

## 28. Absence on a line you were not watching is not silence

A guard that watches one line and reports nothing does not know whether the app said nothing or said it somewhere else.
Round 10013 drove "+ Add to queue" into a full queue with the paste box empty: the queue stayed at fifty, nothing
appeared where the guard was looking, and the finding - "the button does nothing and says nothing when the queue is full"
- was written before anyone checked the next element over. It was wrong. The button was answering "No valid YouTube link
found to add..." into `#linkError`, a line the guard was not watching because it only knew the queue-full wording. The
app had answered; the instrument was pointed at one line and the conclusion was drawn from another.

The rule: a guard that claims an absence has to watch every place the answer could land, not the place you expect it. In
this app that means an observer over the whole document, classifying each write by whether its line is a live region,
rather than a filter for one sentence on one element. Two corollaries, both paid for the same night: a guard keyed to the
wording you expected passes while testing nothing when the app says it differently ("Nothing new to import" for a wrong
file, round 10012), and a guard watching mutations reports silence when a toast repeats the sentence it is already
showing (round 10014). Watch the state of the lines, not the events that usually change them, and make the sweep wide
enough that "nothing happened" is a fact about the app rather than about the filter.

## 29. Take the hunks from another day's branch, never the file

A whole-file checkout from a branch cut on a different day is a destructive operation on a shared file, and it is silent.
Round 8830 landed two paragraphs into `tests/README.md` with `git checkout <branch> -- tests/README.md`, from a branch cut
five days earlier: main went from 788 lines to 437, and 351 lines of rules other lanes had landed in between were gone.
The two paragraphs were already on main, so the round added nothing and deleted 351 lines. Nothing failed - no guard read
the file's length and the round's own test read the page source - and the round looked landed and green.

The rule: `git show <branch> -- <path>` and apply the hunk, or retype the paragraph; never check the whole file out. A file
many lanes write has this hazard whatever it is - a README of rules, a lane note, a shared registry - and the older the
branch, the more it deletes. Where a shared file matters, also give it a guard that names content from several eras, so a
whole-file replacement fails while a lane that adds a line passes; the repair for 8830 is that guard, and it exists
because nothing was looking at the thing that changed.

## 30. A guard that calls a function cannot see a program that stopped running

Round 8547 put a new function at column zero in the middle of `main()`. Python ended `main` at that line, and the rest of
its body became unreachable code sitting inside the new function. `land.py` then ran, did nothing at all, and exited 0 - no
error, no output, no failure anywhere. The guard for that round called the new function and checked the words it returned,
and it was green the whole time.

The only signal was the silence: the landing printed nothing. Not a refusal, not a warning, not a traceback.

The rule: when a guard tests a piece of a program, it should also drive the program once and require the behaviour the
program has when it is whole. For `land.py` that is the refusal it has always given - `python3 scripts/land.py --branch x`
exits 2 and says `--base is required` - and that is the only assertion in the round that could see a landing which had
stopped working. A function test proves the part; one run of the whole thing proves there is still a whole thing for the
part to be in.

Two habits from the same hour. Prefer a guard that runs the entry point over one that imports it, whenever running it is
cheap and safe. And when a round changes the top-level shape of a file - a new top-level `def`, a moved block, a function
split in two - treat the smoke run as mandatory rather than nice to have, because that is exactly the change a function
test cannot see.

## 31. A control measured in its hidden state is not the control

Round 8547's follow-up measured the back-to-top arrow at 39x39 and reported it under the 44px minimum. `#toTop` is
`width:44px;height:44px` with `transform:scale(.88)` while hidden, and 44 times 0.88 is 38.7 - so the number was a correct
measurement of a state nobody taps. A size assertion has to bring the thing into the state a person meets it in, or it
measures the wrong object and reports a defect that is really a transform.

The rule: before asserting anything about a control's box, put it in the state a person uses - shown, scrolled into view,
not mid-transition - and assert on that. If the state is hard to reach, say the measurement is of the hidden state rather
than quietly reporting it as the size of the control. Opacity 0, `pointer-events:none`, `scale`, and `content-visibility`
are all states where the box is real and the size is not the one that matters.

## 32. Measure by id, never by the first element that looks like one

In the same hour the toast's close mark was reported at 30x26 while the element whose CSS I had just read, `#vpToastClose`,
was `flex:0 0 44px` with width, height and both minimums at 44. The 30x26 was a different element's dismiss: I had taken the
first "✕" in the DOM instead of the element by its id. It looked like an answer and it was a different element.

The rule: every measurement and every assertion names the element by id or by a selector that can only match it, and a
missing id is a failure rather than a fallback to "something that looks similar". A selector that matches the wrong thing is
worse than no selector, because it returns a number. This is the same failure as counting stores by name and reporting two
bypasses that did not exist: the instrument answered a question about something else, confidently.

## 33. A duplicate check on one field makes every other field silent

Three rounds in the restore-point panel, each the same shape at a different door. 8834 reported a drop it had caused; 8835
stopped a promise the trim would break; 8836 stopped a duplicate check from swallowing the pin a file carried - the import
compared snapshot data only, so a pinned copy of a point already on the card was skipped as a duplicate, and the card said
"Nothing new in that file" while the file's only new thing was the protection.

The claim was about the whole file and the comparison was about one field of it. Nothing in the guard was wrong: it asked
whether the snapshot data matched, the answer was yes, and the sentence around that answer said something the check had never
looked at.

The rule: when a check decides two things are the same, it says which fields it compared, and anything outside that comparison
is reported rather than assumed unchanged. "Nothing new" is a claim about everything, so either compare everything or say what
you compared. Two corollaries: a sentence that summarises a check is part of the check, and a duplicate rule that was right
for one field becomes a false silence the moment a second field starts to matter.

## 34. A shape assertion is a bet that the code stays written the way it is written now

Two of my own assertions rotted in one night, and they are not the same kind. The toast rule from round 8555 - the phone block
makes `#vpToast` a grid with the text and the mark on one row and the action on the next - is a legitimate shape assertion,
because the shape is what the person gets: if the rule changes, the layout changes. Round 8553's assertion about the exact form of
the guard-stage call was not: it matched `ran, skipped, failed = guards_naming(...)` on two lines, and round 8556 gave that call a
report argument, so the assertion broke while the guard stage went on running exactly the same guards with the same report.

The rule: make that bet only where the shape is the requirement. When a shape assertion is the only way to see the requirement -
a CSS rule whose effect is what a person sees, a file whose structure is the contract - say so in the file and keep it narrow
enough that a rewrite which preserves the requirement still passes. When it stands in for behaviour that could be driven, drive
the behaviour instead: a call that runs the same guards with the same report is not broken, and an assertion that says it is has
cost a lane a round for nothing.

## 35. A guard that has only ever run under one ambient condition is not known to hold under the other

Worker 5 found this one by running its lane's tests against main rather than only the test its round touched. The guard asserted
a toast line that the app writes in the singular for one dropped message and the plural for more, and the regex knew only the
singular. It passed every run because the box was always empty at the start, so exactly one message was dropped; the first time an
ambient low-end notice was already in the box, two were dropped, the disclosure used the plural, and the guard failed.

The rule: a guard that has only ever run under one ambient condition is not known to hold under the other. Either vary the state
the guard starts from, or say in the file which state it was run under, so the next person knows what was never tried. The cheap
habit that finds these is running the lane's own tests against main now and then - eleven tests, under two minutes, and it found
one.

This is rule 23 from the other side: rule 23 is about a condition the test creates and forgets to assert, this one is about a
condition the test inherits and never varies.

## 36. A media query the harness never enters is a state the app has and the guard does not

The queue row's reorder chips measured 28x30 at 390 wide, so a round fixed them to 44 - and the app already had
`@media (hover:none) and (pointer:coarse)` lifting those same chips to 40x44 and 44x40 on a touch screen. A mouse-driven harness never
enters that state, so the measurement was of the fine-pointer branch, and the guard written from it asserted that branch as the phone
truth. Every "at 390" claim made that night was measured the same way.

The rule: a media query the harness never enters is a state the app has and the guard does not. Any guard that measures at a phone
width runs in both pointer states, and the harness now does that for it - a second pass in a touch context (`hasTouch` and `isMobile`
at 390x844), with `pointer` passed to the test so it can say what it measured. A guard that holds in one state and not the other has
found something; a guard that never enters the second state has found nothing and cannot tell you which.

The habit that catches the rest: when a measurement surprises you, ask which media queries the page would apply to that element under
the conditions the test actually created, and which it would apply to a person's device. A cascade dump answers the first; only
reading the queries answers the second.

Beside it, the same lesson for file inputs: a backup import cannot be driven by a `DataTransfer` or a dispatched `change` event at all.
It needs `p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text, 'utf8') })`
plus `window.vpConfirm = () => Promise.resolve(true)` set before the interaction. Worker 3 spent two fires rebuilding that, and every
empty measurement it reported that night came from not having it - so when a file import reports nothing, the first question is whether
the harness reached the reader at all, not whether the app had anything to show.

And the same for a refused write: filling the device cannot refuse a rewrite that needs no new room. A sort, a reorder or an in-place
flag writes the same number of bytes the store already held, so a fill down to a one-byte probe that throws still lets it through - a
refusal that only needs the old room is injected on the key itself (`Storage.prototype.setItem` throwing for that key, the exception
the save path catches), with the real setItem restored for the happy path. Filling to full is the right instrument only for writes that
grow.

And a store the app reads conditionally needs the whole shape it asks for, not the part the test cares about: a `vp-stats.v1` whose
`total` is not a number is ignored entirely (`sIn && typeof sIn.total === "number" && sIn.videos`), so a seed holding only `videos`
reads as no stats at all and every surface that counts plays answers as if nothing had been watched.

And a panel built on demand needs its own wait, not the one that worked for a simpler one: the playlist Videos box is empty at 500 ms
after the click and built by 900 ms, so a probe that read it early reported "no container" and the control looked unreachable when it
was only slow. When a panel "does not exist", wait for the element the panel would create rather than for a fixed time - and if a fixed
time is what the harness gives you, say the number in the note so the next lane does not read the same absence as a fact.

## 37. The page names five scripts, so a search of app-1 alone is not a search of the app

Round 10116 probed the download queue's text export by grepping `app-1.*.js` alone, found no handler for `#dlQTxtBtn`,
and was one step from reporting a dead button. The handler is in `app-2`. The page loads five bundles, and which one
carries a symbol is decided by the relink, not by the number:

    grep -o 'src="app-[0-9]*\.[a-f0-9]*\.js"' index.html | sort

At the time of writing that prints app-1 through app-5. To find the bundle that carries a symbol, ask all of them:

    for f in $(grep -o 'app-[0-9]*\.[a-f0-9]*\.js' index.html | sort -u); do grep -l '<symbol>' "$f"; done

A clean result from one bundle is a clean result about a fifth of the code - the false clean that gets landed, and the
same shape as rule 2, one directory wider. Rule 2 says read the script the page names; this says read all of them, and
enumerate the set from `index.html` rather than from a filename someone remembered.


## 38. A landing killed after the gate leaves a commit with no pull request, and `--resume` needs the PR first

A landing call has a hard time limit, and a bundle round's gate plus re-apply plus test can spend all of it before the merge
step runs. What is left behind is a commit on the lane branch and no pull request: `git log --oneline -3
origin/<branch>` shows the commit, and the PR list shows nothing for it. Round 10119 hit this at 100 s.

`land.py --resume` finishes a landing whose pull request already exists, so make the PR first and then resume:

    python3 - <<'PY'
    import json, urllib.request
    tok = open('/home/sandbox/.vault/github-video-player-repo-token-fa21ce/password').read().strip()
    data = json.dumps({'title': open('/tmp/t10119').read().strip(), 'body': open('/tmp/b10119').read().strip(),
                       'head': 'w3-storage', 'base': 'main'}).encode()
    r = urllib.request.Request('https://api.github.com/repos/bhedanikhilkumar-code/video-player/pulls', data=data,
                               headers={'Authorization': 'Bearer ' + tok, 'Accept': 'application/vnd.github+json',
                                        'Content-Type': 'application/json'})
    print(json.load(urllib.request.urlopen(r, timeout=30))['number'])
    PY

    python3 scripts/land.py --repo-dir . --branch w3-storage --resume <number>

That merges the existing commit and prints the same two proofs, and it deletes the branch. Do not re-run the original
Resume as many times as it takes. Round 10123's first resume came back `http 405` with `mergeable=True
mergeable_state=unstable` and GitHub's "Base branch was modified. Review and try the merge again." - that is main moving
under the merge, not a broken pull request, and the second resume merged it. The two commands that did the work:

    python3 - <<'PY'
    import json, urllib.request
    tok = open('/home/sandbox/.vault/github-video-player-repo-token-fa21ce/password').read().strip()
    data = json.dumps({'title': open('/tmp/t10123').read().strip(), 'body': open('/tmp/b10123').read().strip(),
                       'head': 'w3-storage', 'base': 'main'}).encode()
    r = urllib.request.Request('https://api.github.com/repos/bhedanikhilkumar-code/video-player/pulls', data=data,
                               headers={'Authorization': 'Bearer ' + tok, 'Accept': 'application/vnd.github+json',
                                        'Content-Type': 'application/json'})
    print(json.load(urllib.request.urlopen(r, timeout=30))['number'])
    PY
    python3 scripts/land.py --repo-dir . --branch w3-storage --resume <number>

A 405 here costs a wait, not the round: the commit and the PR are untouched, and the same resume finishes it.
landing command: it would commit the round a second time on top of the first.

## 39. The stray-bundle refusal names the last commit, not the stray file

`check-bundles` refuses a landing when an `app-<n>.<10 hex>.js` in the tree is not the one `index.html` names, and the
message it prints points at the commit that last touched the tree - so a lane reads "introduced by <its own last round>"
for a file that was never on main. Round 10119 was refused that way for `app-1.e03146cb0c.js`, a leftover from an earlier
relink in the same worktree: a `--prep` cleans up `app-1.*` files that the page does not name, but a stray that predates
the reset survives it, and the reset does not remove untracked files either.

Read the tree against the page before blaming the round:

    ls app-*.*.js | sort
    grep -o 'app-[0-9]*\.[a-f0-9]*\.js' index.html | sort

Anything in the first list that the second does not name is a stray; delete it and land again. The same check catches the
opposite mistake - a bundle the page names that is missing - so read both lists rather than only the complaint.


## The canonical invocation, in the order the gates fire

Five refusals reached one lane one at a time on 2026-12-17 - files, prep, tree at base, test among files, base hashes - and each cost a
fire to discover. The whole shape, in the order land.py checks it:

1. **The files**, named exactly: `--files` the ones the round writes, `--delete` the ones it removes. A file the commit does not carry
   needs no base hash, which is why a dirty worktree no longer asks for one.
2. **How the round re-applies**: `--prep 'sh ./scripts/round-N-prep.sh'` for a bundle round (the script resets to the tip, applies,
   relinks and prints the plan), `--no-prep` when this landing path re-applies from scratch, or `--reapply 'sh ./script.sh'` for a round
   whose files must all hold still at once - that one runs inside the lock, on the base the lock holds, and its plan is what commits.
3. **The tree must be the base**: land.py refuses when HEAD is not `--base`. Commit nothing; reset to the base and re-apply.
4. **The round's own test**, which must also be among `--files`: "this landing changes tests/..., so it needs --test".
5. **The base hashes**: the module declares one per file it writes, and `scripts/mkpatch.py` writes them. With `--reapply` the plan is
   authoritative instead, because the script has just written those files on the tree the lock holds - two mechanisms guarding the same
   thing could otherwise refuse a round forever.

**A module written before the lock is a module about a tree that no longer exists.** index.html moves every time another lane relinks a
bundle, so a `WHOLEFILE_n` pair computed before the lock is already stale by the time the gate reads it; the gate then falls back to the
line check and refuses with "a removed line is not authored by any patch script", naming the script tag that used to be there. w2 lost
three refusals to that in one round, and it is not a stale copy of anything - the module was true when it was written. The re-apply
script writes the patch module itself, inside the lock, from the hashes of the base it reset to and the tree it produced, so the module
and the tree it describes are the same age.

**And the pair is written for every file that removes a line, not only for a bundle.** `scripts/mkpatch.py` emits
`WHOLEFILE_n = "<path> <base sha256> <result sha256>"` for any file whose patch takes a line out, and `"<path> <base sha256> absent"`
for a file the round deletes; a file that only gains lines gets no pair, because there is nothing for the gate to authorise. Before
that it wrote the pair only for a bundle or a file over 2 MB, so a small file's removals went to the line audit, and the audit refused
the round with "a removed line is not authored by any patch script" as soon as the module carried a line the diff against the new base
did not - w10 and w12 each lost a round there doing everything else right. The pair does not make a stale module fresh: it still has to
be written on the base the gate reads, which is the paragraph above.

## Before you re-run anything, and before you boot a hand-edited bundle

Two sentences from tonight, both about a wall that is not a verdict.

**A killed landing is not an unlanded one.** A shell wall, a timeout or a dropped call is not a refusal, and a merge may have happened
after the call died. w13's note round was re-applied and merged three times because of this, and an append-shaped edit landed three
copies. Before any re-run, prove the state: `git cat-file -t <sha>` for the commit the log named, then
`git merge-base --is-ancestor <sha> origin/main`. If it is an ancestor, the round is landed and there is nothing to re-run. The landing
script prints that line the moment a merge returns, precisely so a killed call still leaves the proof in the log.

**A test that needs a microphone or a camera asks for the fake device.** The harness launches Chrome without one by default, so
`navigator.mediaDevices.getUserMedia({audio: true})` rejects with `NotFoundError` and a recording path cannot be driven at all - w9's
voice-note writer was unmeasurable for exactly that reason. Set `VP_TEST_MEDIA=fake` before the guard and Chrome gets
`--use-fake-device-for-media-stream` and `--use-fake-ui-for-media-stream`: the permission prompt answers itself and getUserMedia resolves
with one track labelled "Fake Default Audio Input". It is opt in, not always on, because two guards on main measure what the page does
with NO device and one of them changed its answer the moment a device appeared - round9573 went from passing to failing on the same tree,
its "the chip answers honestly" assertion getting an empty string. A guard that needs the blocked path keeps the default.

**A hang in the boot wait is a broken bundle first, a slow page second.** A hand edit to a bundle that does not parse makes the page
throw before it signals boot, so a browser test never fails - it sits in its boot wait for the whole harness timeout and reads as a slow
test or a wall kill. w17 lost two runs to one dropped `+` in a string concatenation. After any hand edit to a bundle, run
`node --check <bundle>` before booting anything.

**Editing a bundle means relinking it, and the patch module has to carry the rename.** `node scripts/vp-relink.cjs <file>` renames
the bundle to the hash of its new content and rewrites index.html to point at it. The module then needs the renamed file, the deletion of
the old one, index.html, and a `BASEFILE_n` line for the deleted file - which `mkpatch` does not write for a delete, so it has to be added
by hand or the gate refuses the removal. w16 lost two refusals to that.

**And do not pin a bundle name from memory.** The bundle is named for the hash of its own content and index.html points at it, so the
name changes whenever any lane relinks: `app-1.f9650543da.js` is already a name the page no longer loads. Read the name out of
index.html at the moment you need it, or glob it, rather than pasting one you saw an hour ago.

## A landing that will not fit in one call is resumed, not stripped

Measured on this box, on a tree with no bundle change: the gate alone, cold, with `--with-load`, took 24.5 s and 24.7 s across two
runs at load average 1.70 to 1.79. A round that also relinks a bundle and carries a test costs more, and three lanes tonight lost
rounds to a call that ran out before the lock was free.

**Running it detached does not work, and this page said it did.** A lane's shell kills its children when the call returns - "detached
child processes were terminated after bash returned; use wait to collect background jobs before the command exits" - so `nohup ... &`
with a raised `VP_CALL_BUDGET` only makes the landing die later, at the wall, with the lock still held. In a lane, the call returning
is the landing finishing. Two lanes lost a round each to that advice before it was corrected here.

What actually works, in the order a lane should reach for it:

1. **Make the round fit.** The gate, the round's own test and the lock wait all come out of the same call, so the test's runtime is a
   landing parameter, not a detail: `land.py` refuses to land a change to a bundle or a boot file without `--test` naming its guard,
   which puts that guard on the critical path of every attempt. A 30 s guard against a 25 s gate and a 118 s wall leaves nothing to
   wait for the lock with. Size the guard to fit the round, or make the change smaller.
2. **Land it in pieces that each fit.** Two rounds that each cost less than one call land; one round that costs more than a call
   never does, however many times it is retried.
3. **Resume it.** A landing that committed and then could not merge prints `--resume <PR>`; that finishes the merge with the guard
   stage intact.
4. **Never `--no-guards` for time.** That flag is for a round with no guards to run. A round that skipped its guards because the call
   was short has landed unguarded, and the next lane reads it as checked.

If none of the first three can finish a round, that is a defect in the landing path and it belongs in a round, not in a habit.

**While you wait, knock or hand back - by what the round costs.** The lock is held for 40 to 90 s by sixteen lanes landing at the ends
of their rounds, so a lane's chance of finding it free is poor and two lanes handed work back rather than take a third attempt. What a
lane should do depends on what one attempt costs: a **cheap** round - a test-only guard, a docs edit, a note - retries several times
with a sleep between attempts, because each attempt costs seconds and the queue moves; an **expensive** round - a bundle relink, a
re-prep, a round whose gate and tests together approach the call's wall - takes one retry and then hands the work back with its numbers,
rather than burning a fire on the queue.

**Read the lock before you start, and do not start behind a holder.** One command, no API and no cost:

    git ls-remote origin refs/locks/land

**A 422 from the release call means "nothing there to delete", not "the lock is stuck".** Measured on a landing that released its
lock: the DELETE answered 422 twice, the read-back found the ref gone, and `git ls-remote` agreed. So a 422 on that delete is not a
held lock, and it should never be read as one - the read-back is what knows. Before 8585 the two cases reached lanes in the same
words, and lanes spent ten minutes on the version that was already fine.

A sha means someone holds it. A lane that reads this before an expensive round starts when the lock is free instead of spending its
gate and then waiting for a queue it could have skipped; that is the only thing that worked for w12 after three aborts, and it is
cheaper than any retry policy. The ref is empty - no line - when nobody holds it, so an empty answer is the good one.

**The lock has a heartbeat now, so a dead holder is visible in seconds.** The holder re-points `refs/locks/land` at a fresh commit
every ten seconds while it works, so the stamp on the lock is the last time its owner was alive rather than when it started. Staleness
is "no heartbeat for 30 s", which means a lane that dies mid-landing is breakable in half a minute instead of at a guessed age, and a
lane that is genuinely slow is never broken under itself however long it takes. The wait is therefore as long as the call allows: the
call's own budget is the limit, not a fixed number of seconds.

## The first run is two overlays, and clicking through them does not stick

The first visit shows the welcome tour (`#tourOverlay`, three steps, Skip and Next), and behind it a language picker with English,
हिंदी and ગુજરાતી. Both cover the page and swallow clicks, and **driving them with clicks does not work**: a probe that clicks Skip and
then Keep English reads them gone and then finds the tour up again on the next interaction. That has now cost three probes here.

Set the flags before the page boots instead. `localStorage['vp-tour.v1']` is what `tourAlreadySeen()` reads, so any value suppresses
the tour, and `localStorage['vp-prefs.v1']` carrying `{"lang":"en"}` keeps the language picker from appearing:

    await p.addInitScript(() => {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });

And whatever the state a probe wants, assert it is up before reading anything - the tour gone, the panel visible, the video loaded -
rather than assuming a click through onboarding worked. Two of tonight's probes measured a veil and called it the app.

## A stray bundle refuses the gate, and the gate blames the wrong commit

A probe run that leaves an `app-1.<hash>.js` behind - untracked, and a name index.html does not point at - makes `check-bundles.sh`
refuse the landing with "in the tree and index.html does not name it", and the refusal blames the last commit that renamed a bundle
rather than the file nobody meant to leave. w9 lost a landing to it. w12's prep already deletes any bundle index.html does not name;
every bundle round should do the same, before the gate rather than after it:

    git ls-files --others --exclude-standard | grep -E '^app-1\.[0-9a-f]+\.js$' | while read f; do grep -q "$f" index.html || rm -f "$f"; done

And the round that wrote this section was refused twice by checks in this family, both worth knowing. First its test was sitting
untracked in the tree, and the static check scans the working tree - so a file a lane means to add and a file it forgot look the same to
the gate, and `git status --short` before the gate is cheaper than reading an offender list after it. Then, once it was a file, ci-static
refused it for its NAME: check 123 wants any test that needs the Playwright harness named `.browser.cjs` so only the Chrome job runs it.
A guard that boots the page belongs in the browser job, and the suffix is how the gate knows.

## A service worker tested with service workers blocked passes for the wrong reason

The ordinary harness launches with `serviceWorkers: 'block'`, so the app's service worker never installs - and any offline sentence a
guard checks there passes because there is no worker to fail, not because the app works offline. w6 built the harness that does work:
a real https origin with a self-signed certificate, a real worker, and a server that refuses every request once the shell is cached. On
that, `faq10` was proved with a 2.8 s cold boot and 221 sections while every request answered 503. Use w6's test as the pattern; do not
claim an offline behaviour from a run that blocked the worker.

## The first-run coachmark covers the page, and it is what a measurement of the veil looks like

The "Welcome to Video Player!" card is shown on first load behind a dimming veil that swallows clicks. A probe that measures before
dismissing it measures the veil: every theme comes back the same dark colour, programmatic clicks on the header's theme button do
nothing, and a focus ring that is drawn and visible reads as missing. Dismiss it with its own `Skip` button first, then check the
thing you meant to measure actually changed state before trusting any per-state row.

## The wall is arithmetic, and the round that dies after the merge is the expensive one

A bundle round of the shape this repo produces needs about 120 s: the prepared-tree gate 21 s, 24 guards about 30 s, the re-applied
gate another 21 s, and the rest is the smoke load, the test file, the commit, the pull request and the merge. A lane's shell allowed
105 s, so w2 lost three attempts to the wall and finished the fourth after raising its own wrapper to 118 s. `scripts/land.py` now
carries `REQUIRED_WALL = 120` and prints one line when the call's budget is under it, naming what gets dropped when the call dies
after the merge: the branch deletion and the cleanup, because those run last.

**The wall is one of three terms, and the line says which one you are short on.** A lane spends work before it can even wait for the
lock, so the number to size a call from is `PREP_FLOOR + REQUIRED_WALL + LOCK_WAIT_TYPICAL`: under the wall, the wall is covered but
the round's own preparation is not, or both are covered and a lock wait is not. w5 lost three attempts to the third case - the gate,
the smoke load and the test had all passed and there was nothing left to wait with. `PREP_FLOOR` is 1 s because it was measured here
(fetch 0.2 s, reset 0.0 s, `mkpatch` 0.0 s for a doc and for index.html); `BUNDLE_PREP` is w5's 105 s for a bundle round's reset, prep,
relink and smoke load, carried as a figure a lane can pass in, and it is not a measurement of this box.

**Two things follow from a killed call.** A merged branch left on origin is a real leftover - the merge is in, the branch ref is not,
and nothing in the round notices. `python3 scripts/resume-tail.py <branch>` finishes that tail, and its rule is the merge rather than
the name: the branch's head has to be `behind` or `identical` to main in a compare before anything is deleted, `ahead` or `diverged`
is refused by name and left alone, a branch that is already gone is nothing to do, and a delete that answers 422 is reported as that
rather than as success. It reads the ref back afterwards, because a delete is not proof. And before re-running anything, prove the
state first: `git cat-file -t <sha>`, then `git merge-base --is-ancestor <sha> origin/main`. A killed landing is not an unlanded one.

**The module must be handed to land.py.** `--patch` is what carries it. A module regenerated after a base move but never passed reads
as no declaration at all, and the refusal is the base-hash one - which looks like a bad patch rather than a missing argument.

**A test written, green and left untracked is a round without a test.** 8603 changed `release_lock` and landed with only its other
test: the release test was written, passed in the run, and never reached `--files`, so main carried the change and none of its proof,
and the next round had to carry it alone. `git status --short` shows the file a lane means to add and the file it forgot with the same
`??`, so the check that works is reading the list back against the files the round actually wrote - not trusting either the memory of
writing it or the fact that it went green.

**When the base moves under a prepared tree, re-apply onto the live file.** A whole-file backup of `index.html` taken before the move
carries the old bundle name, and the gate then refuses it with a bundle check that is not about your change: the page names
`app-1.394ccd1ea7.js` while the tree holds `app-1.6726e29604.js`. Re-apply your block onto the base's own `index.html` and regenerate
the module against the new base, rather than restoring the backup.

## A rule that looks like a floor can outrank the one you set

`.chip` declares `min-height: 46px`, and five form fields wearing that class measured 40 at 390. The winner was an app-wide
`input:not([type=checkbox]):not([type=radio])...select{min-height:40px}`: six `:not()` levels count as six class-level selectors,
which outranks `.chip`'s one, so every text field, date box and select bottomed out at 40 whatever class it carried. The fix is by id -
`#mediaShelfName346,#mediaShelfUrl346,#sheetStart,#hdIn,#sheetSource{min-height:44px}` - the shape round 3382 used for the clip
fields, and it leaves the global floor alone. When a class rule loses, dump the cascade and name the winner before adding a class.

## Two openers, not one: a card inside a section

The 390 tap-floor census counted 23 checkboxes at 24x24 and could not tap a single one. Opening every collapsible section through the
app's own `vpExpandSection` was not enough: `rcAttach261` lives in `<details id="recallCard261">` inside `section#study261`, and a
details element hides its body whatever its ancestors do. Both have to open - the section through the app's expander, the card
through its own summary - and then a tap 36 px into the row, clear of the 24x24 box, flips it. A probe that reports "element is not
visible" for a control it has just counted has found an unopened ancestor, not a missing control.

## A guard's cost is the boot, not the assertions

`tests/round10034-the-phone-states-in-one-session.browser.cjs` (worker 8) runs eight phone scenarios in one browser session: one
boot, one player load, then each scenario changes only the viewport, the font size, the safe-area insets and the root classes. It
measured 14.2 s for all eight against 125 s for the five separate files it consolidates, with the numbers matching theirs exactly -
landscape 520x152, zoom 304x168 and 82x193, notch 448x152 with 60/60 gaps, keyboard reservation 118-138, larger text 398 and 447.
Its own landing's gate then ran the consolidated guard, so the gate proves all eight inside the wall instead of one of the five.

The generalization is the useful part: **when a lane's guards share a boot and a player load, the cost is the boot, and the
assertions are nearly free.** A gate that fits more inside the budget is worth more than a budget that grows to hold it.

Two traps it hit, both of which produce numbers that look plausible and are wrong:

- **Put the dock in its mini state once, before the scenarios start.** Otherwise the first reading is the inline dock and every
  scenario after it inherits the wrong starting shape.
- **Undo a faked keyboard before the later scenarios.** A scenario that leaves a keyboard emulated makes the following reservations
  read the keyboard rule instead of the safe-area one. This one only surfaced because the consolidated numbers disagreed with the
  individual guards - which is the reason to run the originals once after consolidating rather than deleting them on the spot.

## A test built from the same understanding as the code cannot catch a misunderstanding

`scripts/resume-tail.py` deletes branches that are already merged. It decides that by asking GitHub to compare the branch with
main, and it read the direction backwards: `compare/BRANCH...main` answers `ahead` when **main** is ahead - the branch is behind and
therefore merged - and `behind` when main is behind it, which is unmerged work. The script had those swapped, so it would have
refused to clean merged branches and deleted unmerged ones. Its own test encoded the same inversion, so the test passed and the bug
sat inside two green things.

The same script then threw a raw traceback at a branch that shares no history with main, because the compare answers 404 rather than
a status in that case. Neither fault was findable by reading the code against its test, because both had been written from one
understanding.

What found them was a real object, twice:

- a **merged** branch a killed landing left on origin - the script said "is ahead main, so it is not merged" about a branch whose
  commit was already on main, which is obviously wrong out loud;
- a **throwaway unmerged** branch - one commit with no parent - which the script answered with a traceback.

So the rule: **a tool that deletes or refuses needs one real object at least once, on each side of the decision.** Synthetic fixtures
prove the wiring; only a real object proves the understanding. A throwaway branch costs a minute and risks nothing - create it, run
the tool against it, check what it did, delete it by hand, read the ref back as gone.

All three states of that decision have now met one, on the same night: a **merged** branch was deleted and read back as gone, a branch
with **no shared history** was refused by name (after the 404 above), and a **diverged** branch - a common ancestor plus its own commit -
was refused by name and left on origin. The three together are what makes the rule a rule rather than a story about one bug.

Two shapes worth naming because they hide best:

- **direction** - an API that compares two things has a base and a head, and getting them the wrong way round produces a plausible
  status that means the opposite of what the code assumes;
- **the case that has no status at all** - a 404, an empty list, a missing field. Code written against the happy shape treats these as
  "not a match" or crashes; both are wrong when the honest answer is "this object carries work I must not touch".

## A test case that passes under both readings proves nothing

The round-number preflight refuses a landing whose number is already on origin/main. It first searched the whole message, so a round
whose **body** named an earlier round - which is how a lane explains what it is repairing - was refused for reusing a number it was not
using. It now reads the first line only: the number a landing is refused for has to be the number it is taking.

The test case for that fix is worth more than the fix. My first version put the taken number in the subject *and* the body, so the case
passed whether the code read the subject or the whole message - a green assertion that could not fail. The case that discriminates has
**no** number above the mention: a subject with no round number at all, and a body naming a taken one. Put the whole-message search
back and it goes red.

That is the same move as a mutation, applied to a test case instead of to the code: before believing a case guards anything, make the
old behaviour true again and watch it fail. A case that cannot distinguish the two readings is documentation of an intention, not a
guard.

## A rect against a container edge is not a painted ring

The focus census began by comparing rectangles: does this control's box, plus its outline width and offset, fit inside its
overflow-hidden container? It flagged 324 controls across five sections. Two screenshots - `libSearch` at an outline offset of 1 px and
`lpPlayPauseBtn` at -3 px - showed **complete rings on all four sides of both**. The geometry was answering a different question from
the one a person asks, and the layout it measured (three sections expanded at once) was not the layout those controls render in.

Then the census asked the pixel question and got a second wrong answer: does this line of pixels equal the ring colour
`rgb(58,138,119)`? On `libSearch`'s left edge it said no. The 10x zoom showed the ring was there - the pixel is the blended
`rgb(82,189,165)`, 51 away in green, just outside the tolerance. **A colour-equality test is a test of the tolerance.**

## A pixel that differs from the surface is not automatically the ring

The next version compared each edge against the surface behind it, and reported all four edges on every control. It was counting the
control's own border: with the focus ring removed, the vertical edges still reported a line 8 px in. So the sampler needs a per-control
**baseline** - the same control with the ring removed - and an edge is a ring only where the focused capture and the baseline disagree.

## Two mechanisms draw rings here, and removing one is not a baseline

Every control sampled carries **both** an outline and a box-shadow on focus. Which edge comes from which is not uniform: on
`libSearch` the top and bottom edges came from the shadow (removing the outline changed nothing at all), on `lpPlayPauseBtn` the top and
left came from the outline, on `libExport` the left and right did. If a theme change ever removes one mechanism, the other will still
show on some edges and hide the loss.

**And the removal has to be `!important`.** The app's ring rules are declared with it (index.html:254 and :269 do), so an inline
`style.outline = 'none'` loses to the stylesheet and the "baseline" captures the ring it was meant to remove. The first baseline did
exactly that and the sampler reported no ring at all on a control that had one.

Three failures of the instrument in one night - a rectangle, a colour, and a baseline that was not a baseline - and **zero confirmed
defects** so far: 22 controls reached by real Tab presses all carry a solid 3 px teal outline, and the five sampled at the pixel level
show two or three ring edges each once the baseline is taken properly. The census may turn out to be the defect, and that is a result
worth having: a measured "fine" is worth more than an unmeasured suspicion.

## The instrument gives the same answer twice

Three wrong versions of one pixel sampler in a night is not bad luck, it is an instrument with no stability requirement. So the bar a
pixel sampler has to clear before anyone believes it: **run it twice on the same commit, the same viewport and the same control, and it
must give the same answer both times.** The last run of the census's sampler failed exactly here - the same tree, the same control, and
one capture came back without the ring at a 120 ms settle. Two answers from one state means the number belongs to the run, not to the
app.

- **The settle is part of the instrument.** A sample taken 120 ms after focus is measuring a transition, not a state. Whatever delay the
  sampler uses goes in its output next to the answer, because "the ring is missing at 120 ms" and "the ring is missing" are different
  claims.
- **Every answer carries the capture it came from**: the screenshot's path and the commit it was taken on. Two answers that disagree are
  then two pictures, and the disagreement is between them - not between a number and someone's memory of what the page looked like.
- **Show it able to fail before you believe it pass.** Set the ring colour to transparent in a scratch copy (with `!important`, since the
  ring rules are declared that way) and watch the sampler report a missing edge. A sampler that has only ever printed "complete" has not
  been shown able to print anything else.
- **Do not land the guard until this holds.** The round that wrote this page left the sampler's test out on purpose: it had been wrong
  three ways and its answers moved between runs, and a guard that is believed but wrong costs more than the missing guard it replaced.

## A check that cannot tell whose object it is looking at calls someone else's state its own

The landing lock is a ref. When a landing gives it back, the release deletes the ref and then reads it to prove the delete took. My round
8693 printed:

```
land: THE LOCK IS STILL HELD after the release call - every lane will wait on it until it goes stale
```

The lock was gone. The read-back had found **another lane's** lock, taken in the second between my delete and my read: its commit said
`land lock 2026-12-17T03:30:50Z by w5/10264-toast-atomic`, a timestamp inside my own landing. So the check reported a stall that would
have made every lane wait on a lock that was not there - a lie in the direction that costs the most.

- **The id you think you have may be rewritten by a mechanism you also built.** The obvious fix is to compare the ref's sha with the one
  the acquisition returned, and it cannot work: the heartbeat re-points that same ref at a fresh commit every `LOCK_BEAT` seconds while a
  landing is alive. Ask which field survives the mechanism - here the lane name in the lock commit's message did.
- **An unproven answer must not default to the loudest one.** The read-back now has three verdicts: this round's own lane (still held,
  the loud line), another lane (theirs, named, and this round is not called held), and a message that names no lane (unproven, with
  `git ls-remote origin refs/locks/land` to settle it). Only the first is a fault.
- **Prove the new reading can fail.** Put the old behaviour back in a scratch copy - any surviving ref is this round's lock - and three
  of the five cases go red. A case that cannot tell the two readings apart would have kept the false line green.

### Waiting on a lock is measurable, so do not wait for a busy minute to find out

The contended case is the one figure a lane cannot get from a quiet tree: what a landing costs when the lock is held. It is available on
demand. The second process is a short `python3` that imports `scripts/land.py`, creates a lock commit against `main`'s tree and POSTs it to
`refs/locks/land` under a lane name that is **not** the branch being landed (a name equal to it is treated as this lane's own killed
caller and reclaimed at once), sleeps, then deletes the ref. The real landing then prints the two lines that make up the measurement:

```
land: the landing lock is held (refs/locks/land, held N s ago by <probe lane>); waiting up to M s for it rather than re-rolling this round
land: took the landing lock after waiting W s (refs/locks/land)
```

`W` is the wait term in the budget arithmetic, and until it is measured it is a guess sitting inside a number lanes size their calls
from. Keep the probe's hold inside `LOCK_MAX_AGE`, or the landing will break the lock as stale instead of waiting for it - and give the
probe a lane name that says what it is, because the next lane reads it in the wait line.

Measured on 2026-12-17 with that probe as the holder: it took `refs/locks/land` at `2026-12-17T03:35:18Z` and beat it at +9, +19, +28,
+37 and +46 s so the lock never looked stale, then released after 47 s. A docs-only landing started inside that hold printed:

```
land: the landing lock is held (refs/locks/land, held 2 s ago by w4-probe/contended-hold); waiting up to 157 s for it rather than re-rolling this round
land: took the landing lock after waiting 30 s (refs/locks/land)
```

The whole call took 70 s and 30 of them were that wait, so the contended term is measured rather than assumed - and on a docs round it
was 43% of the call. A bundle round adds its prep and its relink on top; w5's 10264 log puts the re-apply inside the lock at 1.7 s with
the round's test at 5.1 s, so a second pass over a moved base is about seven seconds and the gate, not the re-apply, is the expensive part.

## A prep script is a replay of substitutions, not a copy of the old tree

w16 lost two refusals to a prep script that copied a whole `index.html` and a whole bundle from an older base. The copy brought the old
page's bundle names with it, so `app-2` went back to a stale name, and it overwrote translation rows that had landed since - a re-apply
that "succeeded" while reverting other lanes.

The shape that works is a **replay**: a list of substitutions applied to whatever base the lock holds, so the same script on a fresh base
produces the same intent without carrying any bytes from the base it was written on. Two properties make it trustworthy:

- **Idempotent**: run it twice on the same base and the second run changes nothing. A script that cannot say "already applied" will
  double-apply the moment a landing retries.
- **Verified on a fresh `main`**, not only on the tree it was written against - the failure mode is a substitution whose anchor has
  moved, and the tree it was written on is the one place that anchor is guaranteed to be.

A bundle relink is the one thing that must be re-derived rather than replayed: the name comes from the content, so the relink runs after
the substitutions and the page line is written from its output.

## The patch module is checked before the prep that writes it

`land.py` checks the `--patch` path exists before it runs `--prep`, and on a fresh round number that module does not exist yet - the prep
is what writes it. So the first landing of a round needs the prep run once by hand:

```
python3 scripts/prep-<round>.py        # writes scripts/patch-<round>.py
```

Then the landing finds the module it was told to expect. This is not a gate defect: a landing that accepted a missing module would run a
prep nobody asked for and then commit whatever it wrote. It is a first-run cost that every lane pays once per round, and knowing it is the
difference between two minutes and a re-roll.

## The gate stays outside the lock, and a heavy round states its sample size

w18 spent six attempts on a round whose touched file is named by many guards. Measured on this box: that gate costs about 90 s (24
sampled guards, the page smoke, then the round's own 25 s test), the call wall arrives at about 105 s, and the lock, commit, push, pull
request and merge need about 30 s after the gate. 90 + 30 does not fit in 105, and it fails differently each time depending on whether
another lane holds the lock when the gate ends.

**The policy: the gate stays outside the lock.** Moving it inside would serialise the slowest step in the repo - sixteen lanes holding one
ref for 90 s each - and the waits are already real: measured on my own landings tonight, 5 s, 12 s, 30 s, 39 s and 50 s of wait for the
lock, with one call cut at 110 s while waiting. The lock exists to protect the commit and the merge, not the gate, and a lock held for the
gate would make every other lane pay for it. That is a computed cost, not a measured one - if anyone wants to adopt it, measure the queue
first.

**A heavy round may land with a stated sample size, and owes a full sweep against the merged tip.** The shape, as policy rather than as a
lane's improvisation:

- Set `VP_GUARD_SAMPLE` to a stated number when the gate would otherwise not fit, and **say the number and the reason in the landing's
  message**. A reduced sample is a measurement with a denominator, not a quiet skip.
- **0 is not "off": for guards it is the worst case, for browser guards it is none.** Both are caps, so a cap of zero samples
  nothing - but until round 13373 the node sample read 0 as *almost every guard* (a negative rotation room sliced every
  candidate but the last), which is the opposite of what anyone typing it means. The sentence to remember is the one above
  this bullet; the shape that actually fits a 120 s call is `VP_GUARD_SAMPLE=1 VP_BROWSER_SAMPLE=0`.
- **In the same wake, after the merge, run the full sampled sweep against the merged tip** - `scripts/sweep-guards.py` over the guards that
  name the touched file - and report the numbers.
- **If anything is red, fix it or revert in that same wake.** A round that lands on a reduced sample and leaves a red guard behind has
  moved the cost onto every lane, which is the thing the sample was supposed to avoid.

**Not `--no-guards`.** That leaves no trace of what did not run and no obligation afterwards; round 8553's rule is that an escape hatch
which leaves no trace is how a good check gets switched off. A reduced sample with a named number and a mandatory sweep afterwards is the
same trade with the trace intact.

## A browser-test round names a shape test for the landing and its pixel test for the tip

The desk runs a landing's test twice: once before the commit, and again on the merged tip. A browser test that takes 45 s
therefore costs 90 s on top of a 22 s gate, and a call on this box cannot hold it - round 8922 lost five attempts to exactly
that before it landed. The shape that works:

- **The landing names a cheap shape test** (`--test`), one that reads the tree in a second: the rule is present, it comes
  after the rule it overrides, its offsets are negative, and the pixel test ships in the same commit. That test runs twice
  without costing anything.
- **The pixel test ships in the same commit** and is run by hand against the merged tip, where its result is the evidence
  for the round. It is not the test the landing runs, and the landing's message says which is which.

## A prep that applies a substitution must regenerate the module and say so

The patch module declares each touched file's base hash, so a round re-applied onto a moved base needs the module rebuilt
against the base it was just applied to. A prep that applies its edit and stops leaves the gate reading hashes from the old
tree, and the refusal names nothing that points at the module.

The prep prints the contract `land.py` reads - `base`, `files`, `delete`, and `patch` when it regenerated the module:

```
base 403b01a2...
files index.html scripts/prep-8922.py tests/...browser.cjs tests/...test.cjs
delete
patch /tmp/pRing.py
```

Round 8922's prep regenerates with `scripts/mkpatch.py` after applying, and prints the path. Before that line existed the
landing died on "the gate refused the re-prepped tree" with no last lines at all, which is the same defect class as
everything else here: a refusal that does not name its cause.

## A pushed commit with no pull request prints its own recovery

The commit and push happen before the pull request is created, so a failed PR call leaves a pushed commit on a branch with no
pull request. `--resume` only finishes a landing whose PR exists, and re-landing the round would push a second commit for it,
so round 8923 makes `land.py` print what it knows instead of a dead end:

```
land: the commit is pushed and there is no pull request for it. Nothing was lost and nothing is merged.
land:   branch w9-round10142
land:   commit deadbeefcafe
land:   GitHub said: missing_field title
land: create the pull request for that branch, then finish this landing with the number it gets:
land:   gh pr create --head w9-round10142 --fill
land:   python3 scripts/land.py --resume <number>
land: --resume waits out a pending check, merges and proves the merge; it commits and pushes nothing.
```

The line that matters most is the first: "nothing was lost and nothing is merged" is what stops a lane re-landing the same
round and pushing a second commit for it, which is what w10 was deciding between when it asked.

## A guard that names a rule new work can break again is red within the hour, and the repair is the breaker's

Round 9351 forbids a test from reading `index.html` directly: the app's script lives in its own bundle, so a direct read returns a
page with no script in it and a guard measures a page nobody ships. Every source reader has to go through `tests/page-source.cjs`,
which assembles the page the way a browser does.

That rule went red twice in one night, both times because a new round added a reader rather than because the guard was wrong - w3's
source test and w12's one, then my own 8922 shape test an hour later. The guard named the file each time, and each repair belonged to
whoever added the reader.

**"Stale clone" is the explanation that stops anyone looking.** When a guard is reported red on a base where someone else says it is
green, the first question is whether the tip really carries the violation - run it and read the file it names - not whether the
reporter's clone was old. Round 8924's audit found the one real defect (a docstring quoting a budget that had moved), and the 9351 red
was real: my own new test, on main, within the hour.

## A seeded fixture needs the app's own shape, or the app silently drops it

`validItem` requires an eleven-character id, so a seeded id like `arch0` is dropped without an error. w3 lost two findings to it in one
round: an empty shelf after a reload, and a cap that never fired. Both times the page was right and the probe was wrong.

This is the sixth probe fault of the night and the first that was a fixture convention rather than a measurement - which makes it the
cheapest one to avoid: when a probe seeds data, it seeds it the way the app would, and checks the app kept it before measuring anything
about it.

## Reaching a card that needs a real device file: set the files inside the page

Two mechanisms that look like they should work and do not:

- **Stubbing the queue API does not enable the card's build button.** The card decides from the state its own handler left behind.
- **Playwright's `setInputFiles` on the hidden input leaves the queue empty.** The change handler never runs the way the page runs
  it, so the app sees no file.

What works is to set the input's `files` inside the page and dispatch the event the page listens for:

```js
await page.evaluate(async (b64) => {
  const input = document.getElementById('<the input>');
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const file = new File([bytes], 'clip.webm', { type: 'video/webm' });
  const dt = new DataTransfer();
  dt.items.add(file);
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}, BASE64_CLIP);
```

**The clip has to be really decodable** - a couple of kilobytes of a real WebM is enough - because the app refuses one the browser
cannot decode, and a rejected clip looks exactly like a broken card. w17 and w9 each lost a run to this in one night.

## Count what the page loads, not what the working tree holds

A census that walks the working tree over-counts. w17's mixed-direction inventory read 31 sites on a tree holding bundle files that
`index.html` does not name - leftovers from earlier relinks in the same clone - and the clean number was 16.

The rule sits next to the page-source one: a census reads the page the app loads (`tests/page-source.cjs` assembles it), and a count
taken from `app-*.js` files on disk is a count of the clone, not of the app. If a number moves between two lanes, the first question is
which tree it walked.

## The guard sample is not the gate's cost, so do not trim it as if it were

Measured on this box, same tree, same boot-path change (`index.html`), one after the other:

| run | gate |
| --- | --- |
| default sample (24) | 24.2 s |
| `VP_GUARD_SAMPLE=8` | 23.3 s |

And the guard stage on its own: sample 8 -> 1.0 s, sample 30 -> 21.8 s, sample 90 -> 29.0 s. Only **3 of 1,974** guards have
`index.html` in their name, and those always run; the rest is a sha1 sample up to the default of 24.

So the gate's fixed part is about 23 s and the sample moves it by about a second. **A round reported at 80-110 s is not being
made slow by the sample**, and a policy that trims the sample to fix it would trim a second off a minute and hide the minute.
The candidates left are the box (parallel browsers: 251 zombie chrome processes were counted on this box tonight, and six at once
will inflate every guard) and rounds that touch several files at once, which multiply the naming set and the load guards.

The way to settle it is the line the gate already prints - `land: the gate took X s` - quoted with the box load at the time.
Compare a measurement with a measurement; an estimate of "about 90 s" against a measured 24 s has already cost one lane six
attempts and one policy its credibility.

## A zombie browser is already dead: it costs a PID, not a CPU

Counted on this box at 10:09 IST: **0 live chromium processes and 86 zombie ones** (52 `chrome`, 34 `chrome_crashpad`), plus 34 zombie
`cat` processes, every one of them with parent PID 1. The only runnable process on the box was the one doing the counting, and the load
average still read 1.60 - the decay of work that had already finished.

- **A zombie cannot inflate a timing.** It has already exited; the kernel keeps its exit status until a parent collects it. It holds no
  CPU, so it cannot make a guard slower, and trimming the count buys nothing.
- **Nothing in user space can reap it.** Its parent is PID 1, and only a parent can `wait()` on a child. In this container PID 1 does not
  reap, so the pile only grows; a "reaper" in the harness would have nothing to collect.
- **The harness already closes its own browser.** `tests/round538-harness.cjs` closes the browser and the server in a `finally`, so a run
  that exits, passes or fails, leaves nothing behind. The zombies come from runs killed mid-flight, whose parent then died.
- **What does inflate a number is the load average and the runnable count at the time**, so that is what the box line should be read for -
  the zombie count next to it is a symptom of killed runs, not a cause of slow ones.

The practical rule stands from round 8577: a time taken while other work runs is the box, not the guard - re-run every red and every slow
guard alone. The correction here is what to look at: `/proc/loadavg` and how many processes are in state R, not how many are in state Z.

## A bundle round pays the gate twice, and its prep is nearly free

Measured on this box at 10:11-10:12 IST, load 1.63 with two runnable processes, on a real bundle round: one comment line into
`app-2`, relinked by `scripts/vp-relink.cjs` to its new content hash, `index.html` re-pointed, the patch module regenerated.

| step | measured |
| --- | --- |
| edit, relink, patch module (the whole re-apply) | **0.12 s** |
| `node scripts/smoke-load.cjs --root .` | **6.2 s** |
| the gate without `--with-load` | refused at **0.07 s** - `index.html` is on the boot path |
| the gate with `--with-load` | **22.9 s**, 10 OK lines |
| the in-lock second gate on the re-applied tree | **22.9 s** (21.8 s at sample 30, 24.2 s at 24, measured earlier) |
| the commit and the merge, which `LOCK_RESERVE` keeps back | **25 s** |

So a bundle round's preparation is not what it costs - the whole re-apply is a tenth of a second, and the relink is the reason a
bundle round cannot simply be a diff. **What it costs is the gate, and it pays it twice**: once before the lock on the prepared
tree, and once inside the lock on whatever the re-prep or the re-apply produced. A bundle round's gate is the expensive variant
too: the first line of the table is a refusal at 0.07 s, because `index.html` is on the boot path and a change to it needs
`--with-load`, which boots the page inside the gate as well as in the smoke load.

**The figure the desk was missing is the contended one, and it is arithmetic over measured terms.** Pre-lock is the smoke load
plus the gate, 29.2 s. Contended, the round adds the wait, the second gate, and the reserve:

```
29.2 (smoke + gate)  +  W (the wait)  +  22.9 (the second gate)  +  25 (reserve)  =  77.1 + W
```

With the wait measured at 30 s on a held lock, that is **107 s against a 105 s `CALL_BUDGET`** - short by two seconds, and inside
`REQUIRED_WALL` of 120 s only while the wait stays under about 43 s. So a contended bundle round is not impossible inside a call;
it is a coin-flip inside 120 s and out of reach at the 105 s default, which is why the answer is to size the call from the sum and
run detached when the lock is busy rather than to trim the round.

Two things this does not say. **`BUNDLE_PREP_LOW` of 105 s is a loaded-box figure, not a property of a bundle round**: the same
pre-lock path measured 29 s here, because the constant was taken from attempts made while the gate itself was 60 to 90 s. Read it
as the box, not the round. And **the contended gate cap never bites a bundle round**: `gate_share` gives the pre-lock gate 60 s when
the lock is held (`CALL_BUDGET - MIN_WAIT - LOCK_RESERVE`), and a 23 s gate is nowhere near it - the constraint is the sum, not
the cap.

## A merge that answers 405 with a clean mergeable state is a pending check, and `--resume` is the answer

Round 8932's landing committed, opened its pull request, and the merge call came back **405** while the pull request itself read
`mergeable_state: 'clean'`. Nothing was wrong with the round and nothing was wrong with the tree: a required check had not finished
yet. The landing stops there and leaves the pull request open with the command that finishes it, and that command took 5 s:

```
python3 scripts/land.py --resume <pr>
```

Read the mergeable state before reading the code. `dirty` is a conflict, and the answer is a re-apply onto the new base. `clean`
with a 405 is a check to wait out, and the answer is `--resume`, which waits for the check, merges and proves the merge - not a new
round, which would commit the same change a second time against a number that is already taken.

## A probe that holds the lock has to sit in the same call as the landing it contends with

The contended case needs two processes: one holding `refs/locks/land`, one landing behind it. The holder cannot be left running
for the next call - a shell call kills its children when it returns, `nohup` included - so a holder started with `&` and a landing
started later from a different call is not a contended landing, it is a landing against a lock that was already dead.

Both go in one call: the holder in the background of that call, beating the ref every 5 s under a lane name that is not the branch
being landed, and the landing in the foreground of the same call, which then prints its own two lines. Measured that way, the
landing behind a held lock waited 10 s and finished in 41 s - the second sample of the wait term, against the 30 s the first one
gave.

## The landing lock is a queue, and utilisation is what explains the wait

Measured on 2026-12-17: origin/main took **190 merges in the 117.5 minutes before 10:15 IST**, 1.62 landings a minute. The
hold times are measured too - 25 s for the commit and the merge, 48 s if a round also pays the gate inside the lock - and
utilisation is the arrival rate times the hold:

| hold | utilisation | what it means |
| --- | --- | --- |
| 25 s (commit + merge, gate outside the lock) | **0.67** | a lane waits about 25 s on average, and the queue drains |
| 48 s (re-apply + gate + merge, gate inside the lock) | **1.29** | above one: arrivals outrun service and the queue has no steady state |

That is the argument for keeping the gate outside the lock, and it is arithmetic rather than preference. The expected wait at
0.67 is about 25 s, the order of the 10 s and 30 s waits measured on held locks, and the **40-to-90 s waits lanes report are the
busy minutes**: the busiest single minute in that window took 8 merges, 3.3x oversubscribed at today's hold and 6.4x at the hold
the gate would add. So the lever is the arrival rate, not the hold: a stack of two rounds halves arrivals and leaves the hold alone.

## Three habits that each cost a lane an evening

**A landing's output goes to a file, never a pipe.** `python3 scripts/land.py ... | tee /tmp/land.log` loses everything when the call
is killed, and the kill is exactly when the output matters: a pipe's reader dies with the writer, so the file you meant to read ends
up empty and an unlanded call is indistinguishable from a landed one. `> /tmp/land.log` survives the kill, and the landing already
prints the branch and base you need to recover the rest from git.

**When a prep cannot find the string it means to replace, check whether the round already landed before calling it an edit error.**
The anchor is missing for two reasons, and only one of them is a defect: the tree has moved past the change, or the change is already
in it. Read `git log origin/main --grep 'Round <n>'` first - a re-run of a round that landed looks exactly like a prep whose anchor
went stale.

**A page that waits for a person looks like silence to a harness that never answers.** An import that appeared dead in two runs out of
three was a preview dialog waiting for an answer; the third run's "Import cancelled - nothing changed" was that dialog timing out. If a
step is silent in some runs and not others, ask whether something on the page is waiting for a click before asking what is wrong with
the code.

## A positional measurement is taken in the state a person sees

The library section is **collapsed by default**, with its content laid out and clipped: `clientHeight` 516 against
`scrollHeight` 33,321. In that state the queue chips sit at document y 28,210, beyond the document's own scroll height, so a
positional probe measures a clipped box and reports controls that look unreachable. Opening the section the way a person opens it
takes it to `clientHeight` 33,339 and the document from 11,358 to 52,104, and every reading makes sense.

So a document-position reading taken while a section is collapsed is a statement about a clipped box, not about the page. Before
any positional measurement, put the page in the state a person sees: open what they open, scroll where they scroll, and say in the
note which state the number was taken in. A control that looks unreachable is worth checking against the container's
`scrollHeight` before it is reported as a defect - it is usually clipped, and it does have its pointer-rest state.

## The landing lock's arrival rate is the number that moves, and it moved tonight

Two measurements of the same lock, seventy minutes apart: **1.62 merges a minute at 10:15 IST** and **1.98 at 10:35** (2.10 in the
last ten minutes of that window). At a 25 s hold that is utilisation **0.67 then 0.88**; a two-round stack, which halves the
arrivals, would be **0.34 then 0.44**.

0.88 is what a lane sees as "held every time I looked": four consecutive polls can all find the lock busy, and waits of 42 s stop
being surprising. That is the model agreeing with the field rather than contradicting it, and it is why the rate, not the hold, is
the number to quote when a lane asks why the lock feels worse than it did.

## A count from a shallow clone is a floor, and it has to be labelled as one

`git rev-list --count --since=... origin/main` answers only over the commits the clone actually has. The same repository read from a
depth-400 clone and from a full clone gave **918 and 1,033** commits since the same midnight - neither wrong, but the shallow one is
a floor and the full one is the count. Say which clone the number came from, and if the number is going to a person, take it from a
full clone.

The related trap is the one that made this visible: a lane's own round count and the repo's commit count are different claims, and
the commit count moves with the clone's depth while the lane count does not move at all.

## `sweep-guards.py --only` takes a substring, not a file list

`--only` filters guard paths by substring. A lane that passes a list of file names gets a **narrower selection than it asked for** -
the guards whose paths do not contain any of those substrings are silently left out - so a sweep run that way is not the sweep the
lane described. Say which selection was used when the numbers are reported, and use the substring form deliberately: one substring
that matches the set you mean, checked by the count it selects, rather than several that look like a list.

## When the thing a person sees is a list, compare the sequence, not the count

w10's first assertion compared counts, and it would have passed for the three sites whose lie was only in the **order** of the rows -
the same number of rows, in the wrong order, reads as correct to a count. Comparing the sequence instead caught all three.

A count is a quiet way to test the collection instead of what a person reads. The same family as w14's whole-list comparison that
passed because the last line fell back to English: both asked "is this the right size?" when the question was "is this the right
list?". Compare the ordered thing - the rows in order, the labels attached to them - and let the count fall out of it.

## An off-screen element can be measured wrong, not merely unmeasured

The app does work when a control becomes visible. Round 423's select fitter applies `min-width` and `max-width` from an
IntersectionObserver the moment the control enters the viewport, so the same field reads **374 px wide with a 424 px body
scrollWidth while it is off screen, and 260 px wide with 360 px once it is on screen**. A measurement taken off screen is not a
smaller reading of the same thing; it is a reading of a state the app has not finished producing.

That is the same family as every positional trap this page has produced - a 0x0 control in a collapsed section, a chip under a
sticky band, a focus that never landed - with one new member: **the page can be in a state where its own code has not yet done the
thing you are measuring.** So put the element where a person would have it, let the app's own handlers run, and only then read.

The failure mode this creates in a test is worth naming, because w8 withdrew a round to it: a failing-first assertion that is really
a precondition passes on the unpatched tree as soon as the precondition is removed, and the round then proves nothing. If a test
only fails because the page had not finished setting itself up, it is measuring the setup, not the change.

## 40. A fix to the landing path is tested on the path it sits on

Two nights running, a round that made a refusal safer took the landing path down with it. Round 8960 made a stack's
second prep cumulative; round 8962 made every refusal of a stack put the tree back, by setting the restore from a
sorted set of the rounds' files. That line named `rounds`, which is a local of the single-round function, and the
stack's rounds live on `args.rounds` - so every `--stack` landing raised `NameError` before its first prep ran, and
round 8970 fixed it a round later.

Both rounds were proved against the refusal they were written for, and neither test reached the line that broke the
path. Put the plainest way, from main: a restore whose own first line raises is a restore that has never run - the
feature meant to make refusals self-cleaning was the thing that broke the path, and four green checks did not notice
because none of them drove a real stack. So the test is a stack that fails on purpose, with the tree shown clean
afterwards, not a stack that succeeds. The rule is not "test the refusal" - 8962 did that - it is: when the change sits on a path, the test runs that
path end to end, with a real invocation of the command a lane types. A test that calls the new function directly
proves the function; it says nothing about whether the path reaches it.

The second half is what makes the first half expensive to notice. The gate reports a whole-file mismatch as
"introduced by <sha>", naming the commit that moved the file, which reads like an accusation against that commit. When
the same shape came up from a stale copy restored onto a moved base, the line named a lane's bundle rename on main and
the report went to the desk as a repo-wide blocker - fourteen lanes held while w3 checked a clean main. Before
reporting a gate line as someone else's defect, reproduce it from a fresh clone of `origin/main` at its tip.

## 41. Detach-and-poll is a race a lane wins by sleeping longer than the work

A landing that does not fit one shell call can be launched detached with its output in a file and polled. That works,
and it is not a guarantee: the runtime terminates detached children after the bash call returns, and it says so in the
call's own output - "detached child processes were terminated after bash returned; use wait to collect background jobs
before the command exits". A lane that reads "detach and poll" as a way to outlive a call will lose a landing it
believed was running.

Round 8976, from main through my own two claims an hour apart. I reported two landings as having outlived their calls,
because I read the merge out of the log in a later call; both had in fact finished inside the sleep before the call
returned, and the runtime's termination line was in the output I had already read. What a lane can rely on is: sleep
longer than the work, then read the file. If the sleep ends first, the child is gone and the log says where it stopped -
before the commit, in which case nothing landed and the tree holds the round.

## 42. A guard can only catch a lie on a surface that can show it

From w10, and it generalises past its card: a mutation that moved the stored order passed, because the surface sorted
A-Z by name and the storage order was invisible there - the guard was green on a real lie it could not display. Before
writing the assertion, check that the surface a person sees can show the difference at all; if it cannot, the guard has
to run on the surface that can, and say in its own name which order it is reading.

The same round carries the second half: a menu item is clicked inside the row whose own label names the thing, not by
taking the first matching item in the document. Clicking the first "To top" hit another playlist's menu and answered
"already first", which reads exactly like a broken feature. A guard that reaches the wrong element reports the wrong
defect, and the report costs more than the guard saves.

## 43. A fixture can only prove a refusal if it prints the state it built

Round 8980, from main through a guard that took three attempts: to prove that a landing refuses a base already behind
origin/main, the state has to be "the tree is at the base, and origin/main has moved on". Three fixtures were built and
none of them was in that state - a clone whose origin was the worktree itself, so its fetch put origin/main straight
back at the base; a ref pointed at an object the clone did not have; and a reset that did not take, leaving the run to
reach the gate with the base reading origin/main itself. Each attempt cost a clone and a gate run, and each assertion
was written against output from a state nobody had printed.

The habit that ends it is one line before the assertion: print what the fixture built - HEAD, origin/main, the counts -
and check those numbers. A fixture that cannot say what state it is in proves nothing about a refusal, and the failure
looks like the change under test being wrong. When the state is hard to build, make the check a function with its input
injectable and call it with the state written in the test; that is what round 8980 ended up doing, and it needs no
fixture at all.

## 44. A bundle landing greps the named bundle for the tip's marker as well as its own

From main, on the night a stray bundle blocked every lane. A lane relinks `app-1.*.js` from its own copy of the file, so
a lane that relinks from a copy taken before the last merge ships a bundle without the last round's work - and its own
tests all pass, because its tree never had that work to lose. Round 10157 landed while two lanes were preparing against
the previous tip; either of them would have rolled its fix back silently.

Two commands, in this order, before the relink rather than after it:

    git fetch origin && git reset --hard origin/main     # rebase first: land.py refuses a base behind the tip (8980)
    grep -c "<a distinctive string from the round on the tip>" app-1.<the name index.html uses>.js

Your own marker proves you are shipping your change. The tip's marker proves you are not shipping a rollback of someone
else's. A green gate proves neither, which is why this lives in the prep and not in the gate.

The one shape 8980 does not catch is a lane that rebases correctly and then relinks from a stale local copy: the base is
right and the bytes are old. That is the case this rule exists for.

## 45. A deletion-only round needs three things, and none of them is discoverable

A round whose only change is a removed file used to be impossible to land, and each requirement announced itself only
after the previous one was satisfied - three runs to find all three (round 8990):

- `--files` must name the deleted path, even though it is being deleted, or the landing refuses to start.
- The patch module must declare `WHOLEFILE_n = "<path> <base sha256> absent"`, or the gate refuses with "a removed line
  is not authored by any patch script".
- A bundle change still needs `--test`, so a deletion of a bundle needs a test that proves the tree is right without it.

Round 8990 also fixed the fourth: the commit step read the bytes of every path in `--files` and raised `FileNotFoundError`
on the file that had just been deleted, after the gate and the round's test had passed and the PR had been made. A path
in the delete list is a deletion, not an addition.

## 46. An instrument that globs the bundles measures files the page never loads

`app-1.*.js` matched two files while a stray sat in the tree, so w17's row scan reported 31 sites where the page has 16.
The page loads the single file `index.html` names; every scan, grep and count reads that file and no other. Same rule as
the marker check, and the same lesson as the stray itself: a glob is a claim that every match is live.

## 47. `app-1` defines `loadVideo` three times, and only the last runs

A declaration followed by two wrappers that reassign it. w6 patched the first declaration, measured no change, and lost a
run to dead code. A gate cannot catch a shadowed definition, so it belongs here: before patching a named function in the
bundle, count its definitions -

    grep -c "loadVideo" app-1.<the name index.html uses>.js

- and patch the one that runs.

## 48. The byte comparison pins a tree; the tip-marker grep only does when the last round touched the same bundle

Round 9876 changed `app-3`. The next round grepped `app-1` for the tip's marker, found none, and read that as "the tree is
the tip" - but `app-1` had no marker for 9876 to find, so the grep was vacuous. A rule that quietly stops applying is worse
than no rule, because the lane reports it as satisfied.

The load-bearing check is the bytes:

    sha256sum app-1.<the name index.html uses>.js
    git show HEAD:app-1.<the same name>.js | sha256sum

Those two hashes being equal is what says the working bundle is the one on the tip. The marker grep is a bonus that applies
only when the previous round touched the same bundle, and when it does not apply the lane has to say so rather than report a
pass.

## 49. A landing call that dies after the merge line leaves work undone, and the marker line is how you find it

The landing prints the commit and the merge, then deletes the merged branch and reads the Pages check. A call killed between
those leaves the branch on the remote and the Pages watch unread - three times in one night, and the lock line printed on a
later landing is not evidence that the earlier one finished.

So a call that ended without a `LANDED` line is not a call that did nothing. Find it with git:

    git log origin/main --grep 'Round <n> ' --format='%H %s'

If the merge is there, the round is in: delete the branch and read the Pages check by hand. If the commit is there and no
merge is, the branch is ready to finish rather than to redo.

## 50. A doc-plus-test round needs a patch module, because "no bundle" is not "no patch"

A round whose only files are a note and its test removes lines, so the gate refuses it as unauthored removals unless a patch
module declares them. `--no-prep` says how the edit is applied; it does not say what the base hashes are. Generate the module
against the base and pass it:

    python3 scripts/mkpatch.py /tmp/p<round>.py <base sha> docs/guard-discipline.md tests/<the round's test>.cjs

## 51. Load average inside a container describes the host; cpu.pressure describes us, and a timing taken while your own sweep runs is not a measurement

`os.loadavg()` and `/proc/loadavg` are the host's numbers, not the container's. On this box they read 3.1 to 6.4 while
`/proc/loadavg` showed one runnable process, none in uninterruptible wait, and 986 zombies that hold no CPU - so every
timing line that quoted load average described someone else's machine, and made lanes discount real measurements and trust
false ones.

What describes us is the cgroup's own stall time:

    cat /sys/fs/cgroup/cpu.pressure     # some avg10=6.06 avg60=55.66 avg300=78.82
    cat /sys/fs/cgroup/pids.current     # zombies are pid pressure, not load

And the cause is usually us: a sweep at six jobs on one CPU while a browser guard measures puts that guard's time at 79%
stall, which is how two runs on the same tree gave 0.0372 and 0.0720 for the same page. Run the sweep or measure, never
both, and quote cpu.pressure beside any timing you report.

## 52. A clock-emulated wait measures an interval only if the interval gets to tick through it

`page.clock.fastForward(240000)` looks like four minutes and is not: an interval the page set up fires a small, bounded
number of times across one jump, so a guard that waits three minutes of a three-second interval in a single call measures
almost none of the ticks. Round 11253 was built on that mistake - the first version of its guard "proved" that the paused
clock never came up on YouTube, when the real answer was that the interval had barely run.

Two rules follow. Install the clock **before** the page boots when the thing being measured is created at boot: an
interval created before `clock.install()` keeps real time and no amount of fast-forwarding moves it. And step the clock
in units the interval can actually see - four one-minute steps for a three-second interval - with a short wait between
steps so the page can paint. Say in a comment why the steps are there, or the next person will simplify them back into
one jump and believe the result.

## 53. A wait on an English status line hangs on a page with three languages

Two lanes lost several green runs to the same line: a browser guard waited for `Saved: 2.` before it read the page, and on a
Hindi or Gujarati page that sentence never appears, so the wait ran to its timeout and the report read as the app failing to
save. The save had worked.

Wait on state, never on words. The button that appears, the row the save produces, the count that changes, the element that
goes from absent to present - each of those is true in every language the page speaks. A sentence is a fact about one
locale, and this page speaks three.

The same rule covers the reverse: a guard that asserts a status line is asserting the translation, so it goes red when the
wording changes and green when the wording is wrong but present. Assert the state the wording is about.

## 54. A newline inside a replacement string in a generated apply script gets its escape doubled

A generated apply script that carries a replacement containing a newline is a trap: written as `"\\n"` inside the generated
source, the file ends up with a literal backslash-n instead of a line break, so the line the script inserts lands inside the
comment above it. The failure shows up as a ReferenceError from the line below, several steps away from the cause, and it
cost two prep cycles.

Write the replacement without a newline where the shape allows it, or build it with `chr(10)` in the generator so the
escape is decided once, in the code that runs, rather than twice - once by the generator and once by the file it writes.

## 55. A call that stops after the commit and the pull request is finished with `--resume`, not with a fresh landing

A landing can stop short of its merge in more than one place, and the place is not always the merge line. On round 11238 the
call committed, pushed and opened the pull request, then aborted while waiting on the "Cloudflare Pages" check - so there was
a verified commit, an open pull request and no merge. The first move there is `--resume <PR>`, which waits the check out,
merges and proves the merge; a fresh landing would build a second commit for work that is already pushed.

Read the line the call printed before it died. "MERGED" means the merge happened and only the cleanup is owed. A pull
request number in the abort text means the commit is on the branch and `--resume` finishes it. "starting branch" with no
commit means nothing was pushed and the round is re-applied. The marker line names the round, so `git log origin/main
--grep` answers which of those is true when the output is gone.

Since round 11236 the resume path also clears the round's claim, so a resumed landing leaves nothing behind on the remote.

## 56. A guard that needs longer than the sweep's cap reads red forever

Three of w6's guards read red in a batch and passed alone: round8458-panel-floor needs about 52 s, round9391 needs more than
45, and round8739 failed only because the worktree was two commits behind the tip. The first two are the same failure class
as the reds that turned out to be instruments - a guard is not wrong, it is slow - and the sweep is where that class hides,
because a timeout reads exactly like a failure.

The sweep already honours a budget in the guard's own source: `// GUARD-BUDGET: <n> s` at the top, default five seconds. So
a guard that needs longer declares it, with the measurement in the same line ("GUARD-BUDGET: 30 s - measured 18.4 s in a
parallel sweep at jobs 6 on 2026-12-17"), and the sweep gives it that much. A guard that needs more than any cap it declares
is a guard that has to be made faster or split, because a red nobody can clear costs every lane a re-gate.

The third is not a budget at all: a guard that reads the worktree answers a question about whatever is checked out, so a
sweep two commits behind the tip reports a defect that main does not have. Sweep at the tip, and when a red appears, re-run
it alone at the tip before believing it.

## 57. A generated apply script derives its base hashes from origin/main and refuses to run off the base

Two of w12's 10721 attempts were refused by its prep, not by the round: a patch module has to declare the base hash of every
file it touches, and on an already-prepped tree the prep was declaring the hash of the patched file instead of the base one,
so the module described a tree the gate had never seen.

The prep derives every base hash from `origin/main` - `git show origin/main:<path>` - rather than from the worktree, and
refuses to run when the tree is not at that base. That is the right shape for two reasons: the hash is a fact about the base
and not about whatever the last attempt left behind, and a refusal from the prep costs seconds where the same mistake costs
a gate.

If the desk's own apply-script generator can derive the hashes that way by default and refuse off-base, it should: the
generator knows the base it was told to build against, so the correct hash is available to it and a lane should not have to
remember which of two trees a hash describes.

## 58. A scan that knows one quoting of a key reports a missing row that is present

Two guards read red on main for two literal keys the built page would supposedly show in English. The keys were translated:
switching the shipped page to Hindi with the app's own button returned Hindi for exactly those two. The scan was blind - it
searched only the double-quoted spelling of a key, and both keys carry a double quote inside them, so they are written
single-quoted in the source. A row was there and the search could not see it.

A source scan is a second implementation of the thing it checks, and it has to accept every spelling the source is allowed
to use: both quote characters, and the escaped double quote inside a double-quoted string. Otherwise it reports a defect
that does not exist, and a red nobody can clear costs every lane a re-gate.

The same round also shows why `git log -S` is not an attribution: it pointed at the round that renamed the bundle, not the
round that added the keys, because the bundle's path changed and the search followed the path.

## 59. A translated string composed from the app's own words uses their exact code points

A Hindi sentence assembled out of words the app already carries is only the same string if it is the same code points. w14
wrote "फ़" as U+095E plus a separate nukta, which renders as a double nukta and is a different string from the "फ़" the app
uses - U+092B plus U+093C - even though both read the same to a person looking at them.

So a composed string is built from the exact sequences the app already ships, and a bundle should carry no character that is
twice-composed. This is the kind of defect a reader cannot see and a byte comparison can, which makes it a scan's job rather
than a reviewer's: the translation scan that already knows every key can also know every composed sequence, and refuse one
that appears in a spelling the app never uses.

## 60. A browser guard measures pixels at a named viewport, and says which device it was

A computed style is the page's intention, not the page. A rule can be present, correct and invisible: a focus ring drawn 2 px
outside a `.sec-body-in` that clips it, a card that is `display:block` at zero height, a control sitting under a fixed bar. So a
browser guard reads `getBoundingClientRect` and `elementFromPoint`, and it names the width it measured at and whether the
pointer was coarse, because this app has two layouts and a phone is not a small desktop - the same section is 362 px wide at
390 and something else at 1280.

The measurement also states the state it was taken in: the section was folded, the panel was open, the list had three rows. A
number without its state is a number about an unknown page. The failure message carries it: "#playbackHelper is out of the
layout while the section is folded (it sits in help at 112 px)" can be acted on without a re-run.

## 61. Prove the accept case, or the guard passes by hiding the feature

Every guard that proves something is hidden must also prove it comes back. Round 11266's fold guard folds the Help section,
asserts none of its five cards is in the layout, then opens it and asserts all five are back - without that second half, a fix
that set the cards' container to `display:none` for good would pass the first half and ship a section with no content.

The same shape covers the other direction: a guard that proves a control appears must prove it goes away when the condition
stops holding. A one-way assertion is a guard for half the bug.

## 62. The surface is proved mounted before anything is read out of it

A read against a surface that is not there answers a question nobody asked. Before a guard reads a card, a row or a control,
it proves the surface exists in the served document - not built later by a script that may have stopped - and that its
container has a non-zero box. Round 11263's fold defect is the case: the section was mounted, reported itself folded
(`aria-expanded="false"`, body `display:none`), and five cards inside it were not in the fold at all, because the bundle
appends them to the section after the fold body exists. A guard that had asked "is the section folded?" and stopped there
would have called that page correct.

The proof is cheap and it goes first: the element is in the markup the server sent, `getClientRects().length` is not zero, and
the thing the guard is about to read is inside the container the guard believes it is inside. Rule 3 is the same instinct for
the accessibility tree - scroll it in before asking about it - and this is the layout half of it.

## 63. A measurement names the element that owns the behaviour, not the wrapper that draws it

The feature strip is two elements: the glass band that draws the pill (`.feat-nav.feat-band`, 1200 px at 1280) and the nav
inside it (`#featNav.feat-scroll`, 1132 px) which is the scroller. I measured the band, read its box as the strip's, found
nine chips outside it, and told main the strip was broken at 1280 - with a screenshot of a half-cut chip as the proof. It was
not broken: the band does not scroll by design, the nav inside does (scrollWidth 1869, scrollLeft moving, scroll-snap, a
hidden scrollbar), and the cut chip is the `fn-more-r` fade saying there is more that way.

What caught it was applying the fix and watching the same number come back unchanged. So a guard or a probe names the element
it measures, in the code and in its failure message, and it measures that element's own `scrollWidth`, `scrollLeft` or box
rather than a parent's. When two elements carry the same look, the one with the behaviour is the one to query, and the failure
message should say which one it read - "scrollWidth 1198 against clientWidth 1198" on a band that never scrolls is a
measurement of the wrong element, not a defect in the page.

The reachability claim is per destination, not at the end: scrolled to its end, the strip has its first nine chips outside it,
which is what a scroller does. Each link is scrolled to and then read inside the box.

## 64. A wall cut kills the shell, not the child - kill the stray before the next attempt

When a landing call is killed at the shell's wall, the timeout kills the shell and not the python it started. `land.py` is
still alive: it holds the landing lock, it is still gating the tree it was given, and it will still push and merge. A second
attempt started straight after it runs on the same branch name, writes the same log file and reads the same lock - and one
of the two then aborts after the other has already merged, which reads as a failure on a round that landed.

The case came from w12 tonight, whose landing was cut at the wall and whose next attempt ran alongside the child that was
still alive: the retry's log read as a failure while `origin/main` held the round. It is worth writing down because the
opposite mistake is just as easy - a lane that assumes its call's return killed the work, and lands the round twice.

The shape that avoids it: after a wall cut, find the stray before killing anything - `pgrep -f "[s]cripts/land.py"` - and
kill it by pid. The bracket matters: a plain `pkill -f "scripts/land.py"` matches its own command line and kills the shell
that runs it, which cost w2 two calls tonight. Then read the log for `MERGED` and grep `origin/main` for the round's marker
line before deciding whether to retry at all. A round that merged and lost only its cleanup is finished with
`land.py --resume <pr>`, not landed again.

## 65. A guard that pins a sentence goes red the moment the sentence improves

Round 12422 changed one refusal - "Could not save. Device storage may be full." - to name the cure instead of guessing, in
sixty-eight places across three bundles. The round was right and every test it shipped was green. Five guards on main went red
anyway, because each of them asserted that exact English sentence: 11232 on the playlist card, 7425 on the import toast, 9078
on the finder pins, 9081 on the recent-search clear, 9320 on the paste panel. None of them was wrong about the behaviour it
guarded; all of them had pinned a copy string, so a better sentence read to them as a broken app - and every lane that ran
them paid for it, not only the lane that changed the words.

The habit that prevents it is cheap and it belongs before the landing, not after: when a round changes a sentence, grep `tests/`
for the old words and run the files that name them. A guard that quotes a sentence is a guard that breaks when the sentence
improves.

The two ways out, in order of preference:

1. **Assert the shape or the behaviour.** A guard for "a refused write is named as a refusal, not claimed as a save" needs
   `/^Could not save/` and the row that must survive - not the sentence's tail. It then breaks only when the behaviour breaks.
2. **Pin the words deliberately, and say why.** Some guards really are about the words - a translation row, a sentence a person
   reads at a specific moment. Those keep the literal, and their comment says why that one is different, so the next lane knows
   it is a decision and not an accident.

What the five guards do now: each asserts the shape of the refusal (a "Could not save" line, longer than the bare refusal) and
the state that must survive beside it - the chips kept, the row named, the queue unchanged. The one place the old words still
appear is a comment explaining what the guard used to pin.

## Red must mean something: a guard that is red on a clean tree is not a guard

Round 11941 (w2), from three panel guards that read `/tmp/clip.webm` and died with ENOENT before opening a browser,
because nothing in this repository created that file. On a clean machine round12412, round11614 and round11814 were red
with no defect behind them - and a suite where red is normal is a suite where a real regression is waved through.

The rule: **a guard is red only when the thing it names is broken.** A guard that cannot run must say what it needs and
how to make it, in one line, and exit non-zero - never a silent skip, because a skip hides the missing fixture exactly
the way the ENOENT did.

Two ways out, in order of preference:

1. **Make what it needs.** If the guard does not actually use the fixture's content, it can write its own - round12412
   saves a copy, removes it and reads the bytes back, so 64 KB it writes itself proves the same thing.
2. **Say what is missing and how to make it.** round11614 and round11814 play a real clip, so they cannot invent bytes;
   they name `/tmp/clip.webm`, point at `sh scripts/make-clip.sh`, and fail with that line instead of a stack trace.

And the habit that found it: when a guard goes red in a fraction of the time the behaviour takes, that is not a red, it is
a question. 0.4 s was too fast for a browser test that saves and removes a copy; the clean tree was red too.

## Never truncate a search you are about to use as evidence

Two lanes in one day gave a wrong answer because a grep was cut short. Round 11941 (w2) fixed "three guards" that read
a fixture nothing creates - the grep was piped through `head -8`, the list was longer, and two more guards stayed broken
while the round was reported as the whole family. w4 withdrew a staged defect after calling a variable undeclared on a
list cut the same way.

The rule: **count the matches first, then read them all.** A search that decides what to fix, what to report, or what to
leave alone is evidence, and evidence with the tail cut off is a claim about a set nobody has seen. `grep -c` costs one
command; `| head` on a list you are about to reason from costs a wrong answer that reads as a complete one.

When a list is genuinely too long to read, say so and count it - "47 matches, the first 8 are..." - rather than
presenting a slice as the set.

## Press the control you mean to press, and prove it was enabled

Round 12474's guard pressed a lyric chip and then read the note line for fourteen seconds. It passed with the fix removed -
twice - and the reason was not the app: the chip was disabled, and `element.click()` on a disabled button is a silent no-op.
The test had found the element, pressed nothing, and then asserted about a note that could never have been raised.

A passing mutation is not always a weak guard. Sometimes it is a test that never ran, and the cheapest way to tell them apart is
to assert the control before pressing it: exists, not disabled, and the state it needs is in place. The same guard now asserts
`!chip.disabled` before the press, and the mutation fails in the right place.

The habit: when a mutation survives, check that the test's own steps happened before doubting the guard. A guard is only as good
as its precondition, and a precondition nobody asserts is a step that can quietly do nothing.

66. **Read the app's own status line before calling a path silent.** The app's answers go to its own status elements -
    `#lpSessionMsg` in the player, `#libError` in the library, `#plMsg` in the playlist card - not to toasts. Three paths were
    reported silent in one night by a probe watching only the toast, and all three were already handled. And never probe an
    action the UI does not offer: calling `play()` on an emptied video element found a "defect" no person can reach.

67. **A fresh worktree has no identity, and the refusal comes after the lock.** A worktree of a bare clone carries no
    `user.email`, so it commits as `Instinct Agent <agent@instinct.com>`; land.py refuses a commit that is not under the
    owner's address, and it refuses it after taking the landing lock. Set `user.email` and `user.name` in the worktree
    before the landing. Round 12848 (w3-storage) paid for this one: four refusals, three of them not about the change.

68. **A bundle round renames its bundle, so no prep may name one.** The bundle is named after the hash of its own bytes:
    editing it renames it, and so does another lane landing a bundle round while a lane prepares. Discover the bundle by
    the anchor the prep edits, run `scripts/vp-relink.cjs`, take the new name from its output, and declare the old name
    absent in the patch module or the gate will not authorise the rename. Read the old name from the base's own
    `index.html` so the same prep is right on the re-apply inside the lock.

69. **A detached landing is not a way past the wall: it is a shorter wall with no message.** A landing needs more than
    one call's budget, and a process launched detached is killed when the call returns. It may already have committed and opened its pull request - then
    `--resume <pr>` finishes the merge - but the shape that does not gamble is `--gate-only` in one call and `--from-gate`
    in the next.

## 66. A catch in a guard names the error it means to catch, or the guard's own breakage reads as the app's answer

Round 12852 (w3): a block reached for `PK2` inside the recent-files IIFE, where only `HK` exists - the panel's `PK2` is a
different scope - and it threw inside the catch that same round had just introduced. The probe then reported what looked
exactly like a refusal. The importer's `PK2`-free loop had the same shape earlier the same evening.

The rule: a catch standing between a guard and its verdict names the error it expects, and lets everything else out. Not
because naming catches is tidy, but because the guard's whole job is to tell a refusal from a success, and a catch that
swallows a `ReferenceError` deletes that distinction - the harness's own typo becomes indistinguishable from the behaviour
under test, and it fails in the direction that reads as good news. Two forms satisfy it: catch the specific type
(`catch (e) { if (!(e instanceof ExpectedRefusal)) throw e; ... }`), or assert the error's type before acting on it. A
guard whose harness cannot go red on its own breakage is measuring itself.

## 67. A notice that prints one sentence for two outcomes cannot be read

Three instances on 2026-12-19. A runtime notice printed "detached child processes were terminated after bash returned"
whether or not the child had survived, and a lane read it as a failure and reported a completed landing as dead. w19's row
selector printed "0 row(s)" on every healthy run. w8's probe measured `#miniVol` while calling it the seek bar.

The rule: an instrument that reports one sentence for two outcomes has not reported anything, and the reader supplies the
missing distinction from hope. Every such sentence needs the branch it is hiding - survived or was killed, rows written or
nothing to write, the element that was measured or the one it was called. A notice that cannot be wrong is not evidence.

## 68. A guard finds its subject by what the code does, not by the text it sits under

Three instances the same night. 12607's stack guard split `scripts/land.py` at the first `if args.rounds:` and inspected
the block that followed, which a later round had put something above, and reported "the clean check does not run git
status" while the behaviour was intact. The same guard expected `.stdout, root)` exactly, so a later round passing
`rounds=` after the root would have failed it on a healthy tree. 8563 pinned the literal two lines
`acquire_lock(tok, args.branch)` and its `atexit.register`, and went red when that call grew a `root` and a `units`
argument - the order it exists to assert never changed.

The rule: find a block by what it does and a call by its shape. `indexOf('if args.rounds:')` finds the first occurrence of
a phrase, not the block that decides; `acquire_lock(tok, args.branch` plus the nearest anchor around it finds the call
whatever it grows. Rule 65 is the same failure about the app's sentences; this one is about the source that decides, and
it fails the same way - a healthy tree read as a broken one, paid for by every lane that runs the guard.

## 69. A fixture that has to look like a secret is assembled at run time

Three instances in three nights. Round 13341's prep carried the credential it removed, round 13366's guard carried the
credential it fed to mkpatch, and round 13398's first prep carried the block it removes. Each time the code needed a string
the secret scan reads as a credential, and each time that string was written into the file as one - so the scan reported the
guard, and the round that existed to keep the scan green was the one keeping it red.

The rule: a fixture that has to look like a secret gets written as a secret, and the fix is always to assemble it at run
time - `'sk' + '-' + 'live' + '-' + ...`, or `['sk', 'live', ...].join('-')`, never the contiguous value. The scan reads
text, so a value that is never contiguous in the file is never a finding, and the guard still feeds mkpatch, land.py and the
allowlist exactly the string it was written to feed them.

Two things this rule does not excuse. The assembled value must still be the value the round was written against, or the
guard quietly stops testing its own case; and a guard that needs the shape must assert the shape it needs, so the next
reader can see why the fragments are there. Round 13399 is the first round written under it, and
`tests/gitleaks-fixtures-are-assembled-at-run-time.test.cjs` is what holds this file to it.

## 70. Two lists, not one: a declaration and a default answer different questions

Round 13381 split the default a guard runs under when it declares nothing: a guard whose own name ends `.browser.cjs` gets
60 s, everything else keeps 30, `VP_BROWSER_BUDGET` and `VP_NODE_BUDGET` override both, and a declaration in the guard still
wins over every default. The split exists because the census measured five undeclared browser guards at 28.5, 36.1, 36.6, 36.8
and 47.0 s, every one of them passing - a 30 s default was failing four guards in five, and each failure aborts a landing that
sampled the guard.

Before that round the census could keep one list, because "cut at the 30 s default" and "needs a declaration" named the same
guards. They do not any more, and a single list now answers neither question cleanly:

- **Needs a declaration** is a guard that must declare its own budget because some run will give it less than it needs. Since
  13381 that is a browser guard over 60 s, or a node guard over 30 s.
- **Cut at the 30 s default** is a historical statement about what happened before the split. A guard at 43 s is on that list
  and does not need a line to survive a landing any more; it needs one to survive a nightly that measures it at its own budget.

So write both, and say which question each answers. A guard between 30 and 60 s is the case that makes the difference: fine on
a landing, still under-declared for the sweep. A guard over 60 s is on both lists and needs its line before anything samples it
again. The budget writer (`scripts/guard-budget.py`, round 13384) writes the line from a measurement, so the second list is a
list of work for that tool rather than a list of hand edits.

## 71. A green gate proves the test the round named, and nothing else

Round 13379 widened the storage-key allowlist and left main red. The gate was green when it landed, and it was not lying:
the round named one test, the gate ran that test, and the test passed. What the gate never asked was whether anything else
in the tree asserted the behaviour that changed - and `tests/round11951-...:26` did, in the opposite direction, so a full
run was red from the moment of the merge.

The rule: a green gate is evidence for the file the round named and for nothing beyond it. A round that changes a value
somebody else reads owes one more question before it lands - who else asserts this? A round that changes an allowlist, a
constant, a message or a schema is the shape that bites, because its own test passes by construction.

The gate cannot answer that question for a round, because running every test is what the nightly sweep is for. The lane
answers it, in the round's own body, with the sentence "these tests read the thing this changes: X, Y" - or with "none do",
which is worth writing because it is the answer that was wrong here.

## 72. The browser a guard launches is part of what it measures

Round 13416 (w17), from a day lost to it: a guard for the mini player's title never docked the player, and reported "the
dock never docked" for twenty hours. The page was fine. Round 8746's guard docks the same player on the same tree because it
launches `/usr/bin/google-chrome`; the guard in question launched Playwright's bundled headless shell, and the shell never
docks the player. Same steps, same tree, different browser, different page.

So: a guard running under the bundled shell may be measuring a different page than a person gets, and a green under the
shell is a green about the shell. Launch the real browser - `executablePath: '/usr/bin/google-chrome'`, which the shared
harnesses already do - or say in the guard's own words that the shell is what it means to measure. The counts at the time
of writing: 6302 browser guards, 5929 of them through a harness that launches the real browser, 369 launching chromium
directly, 368 of those naming the real one and one - round 13395's - not.

The same guard carried two more of the same mistake, and they are the rule's second half: it read `is-mini` off the title
element, which never carries that class (the dock does), and it compared the text span's `scrollWidth` with its own
`clientWidth` - equal, because the span is not the clipper and the container is. A guard reading a class off the wrong
element, or a width off a clipper that does not clip, describes itself. The instrument has to name the element the property
belongs to, and the box that actually cuts.

## 73. A guard that measures nothing looks green

Round 13815 (w4), from an accessibility pass that measured 1318 visible text nodes: the number is the guard. A scan of the page
that finds no text is not a page with no problem, it is a scan that did not run, and it reports the same green either way. So a guard
over a population asserts the population first - at least a thousand text nodes here - and fails when it measures fewer. The same
applies to any guard whose subject is a list, a tree or a document: state the floor, and let the guard fail for measuring nothing
rather than pass for it.

## 74. A red is not evidence until the tree measured is the tree you meant

Round 13815 (w4), from the same pass: the guard took the tree as its first argument and defaulted to a second checkout when it
was given none. Run without one, it measured the other tree and reported that the fix had not worked. It had. A guard that can be
pointed at a tree must say which tree it measured in its own output, and a lane reading a red must check that line before believing
the red - the same rule as a measured tree that is not the one the landing will commit.

## 75. Before trusting a silence, prove the thing was on screen, focusable and in the accessibility tree

Round 13815 (w4), from three probes that each called a working feature broken, in two shapes. The volume slider's live region
was correct and never fired, because the slider was 0x0 and could not be focused on the page as it loaded - the control existed and
nobody could reach it. The error line was announced by `role="alert"` rather than by an `aria-live` attribute, so a probe that read
only the attribute found nothing. A fourth probe compared one snapshot before a click with one 700 ms after and called a toast that
appears and goes inside that window silent; a transient region needs a timeline, sampled every 100-150 ms, not a pair of snapshots.

The announcement surface of the player is covered, and it is covered by two patterns: `#vpToast` (aria-live polite) for transient
confirmations, and `role="status"` / `role="alert"` for state - `#dlStatus` and `#linkError` are the downloader's and the link
field's, `#volHud` is the volume slider's. A lane that finds a silence should prove the element was reachable and in the tree
before it reports a defect, and should say which of those two patterns the app was expected to use.

## 76. A pin that quotes a line goes stale when the code is refactored; pin the invariant, not the line

Two guards were red on `origin/main` on 2026-12-24, and both were the guard's mistake rather than the app's (round 13988).

`pin-every-playlist-add-path-honours-the-fifty-cap` pinned the whole add-many line, `if (findIn(...) >= 0 || pl.items.length
>= PL_VID_CAP) { skN++; return; }`. Round 13896 split it into two statements so the rows the cap left out could be counted in
the message the person reads. The cap never left the path; the pin quoted a shape that had moved.

`round13799-the-playlist-cuts-read-the-playlist-cap` asserted its four queue cuts "still read 50". A later round gave the
queue its own constant, `var QUEUE_CAP = 50`, and all four cuts read it - the app had got better and the guard was red.

So the rule has two halves, and both are needed:

**Pin the invariant, not the line.** A guard may name a line that carries a rule only while it also says which rule it is
carrying. The stable form is the smallest fragment that cannot change without the rule changing - the comparison against the
named number, the helper the path calls - plus an assertion on the number itself (declared once, and not shared with another
list's number). A guard that quotes a paragraph of code is measuring the paragraph.

**When a guard goes red on main, first ask whether the app got better.** A red guard has two causes, and the second is more
common than it looks: the code moved to a better shape, or the function moved to another bundle (w13 lost three fixes in the
wrong module the same night - the guard stayed red for that reason and not because the fix was wrong). Read the code the
guard names before writing a fix, and read the bundle: the page loads `app-1` through `app-5`, and a function lives in one of
them. A bundle-edit prep asserts the sentence or the function is in the file it is about to edit and refuses otherwise, so a
wrong-module round stops at the prep instead of at a red guard.
## A claim the app makes about a link is made in more than one place

Three rounds on 2026-12-25 closed the same seam one chip at a time. The share card (14185) said the link opened this video at
0:03 and looped 0:03 to 0:05; the WhatsApp chip (14273) built the same sentence from the clock instead; the QR caption
(14314) captioned a code carrying `from=3&to=5` with "QR code for this video at 0:03." Each was written where its own
sentence was easy, and each was true of the clock and false of the link it handed over.

The rule that would have caught all three at once: when a round fixes a sentence that describes a link, a copy or a sheet,
find every other path that builds the same claim before writing the fix - grep the link builder (`shareLink(`) and the
clipboard call, not the chip's label - and measure each path on the same link. One link described by four chips is one
claim made in four places; a round that fixes one leaves three wrong, and the next rounds cost what the first would have.

The same rule holds for what a guard is allowed to believe about the player. Round 14223 found every "opens at 0:05" claim
unmeasurable because the YouTube stub read no address: the app had been putting the moment in the embed (`&start=`), and the
stub answered 0 however the page asked. A guard built on the stub's answer would have reported a defect in the app that did
not exist. Before trusting a harness answer, check the harness was asked the question - the stub reads `start=` now, and
says so in its own header.


## 77. A round that lands as several commits: the plan comes from the landing's own prep run

`--commits <plan file>` builds one commit per entry under one gate, one sample and one merge, and it is only safe when the
plan names exactly what the landing commits. Three traps, each measured on 2026-12-25:

**The plan must be built from the same prep run whose tree is committed.** The landing runs its own prep after it has read the
plan, and a prep that relinks a bundle gives the file a new content hash. Round 14192's first plan named `app-1.1e7f31acd6.js`
while the landing's own prep had just written `app-1.e140...`; the landing refused it - "commit 1 of the plan names
app-1.<hash>.js, which is not in this landing's file list, so the gate never saw it" - and the same round lost four attempts
to that shape before it landed with one prep run by hand, a plan built from that run's output, and `--no-prep`.

**package.json does not belong in the patch of a round that waits on a moving main.** A whole-file copy is a claim that nobody
else changed the file, and on a main where other lanes bump the version every few minutes that claim is false within the same
minute: the landing aborted with "the copy it carries drops a line no patch script accounts for: '  "version": "84.5.0",'" at
84.5.0, then again at 84.6.0 and 84.7.0. The lander declares package.json itself when it writes the version, and the gate then
authorises it; leave the file out of the patch and out of `--files`.

**`--no-prep` skips the version write, so the merge carries its base version and nothing is tagged.** The lander says so
("this landing does not declare package.json, so the merge carries its base version ... a real round should write the
version"). A round that must tag therefore needs the version in the patch with base == prep base and no re-apply; a round that
only has to be right lands without a tag, and the report says which it was.

**The commit subjects are the record.** A plan builder that carries the previous round's sentences puts the wrong history on
a green merge: round 14230 shipped three commits whose subjects describe round 14192's change. Read the subjects back from
`commits/<sha>` before reporting, and take them from a file per round rather than from a template.

**When it conflicts, start over.** With `--no-prep` there is no re-apply, so a main that moved after the gate is a fresh prep
and a fresh plan, not a retry inside the landing. Two landings from one lane stay at least ten minutes apart, and every
landing holds its claim ref from the moment the number is printed.

## 78. A declared budget is at most four times what the guard measured in the pool

A guard that declares `GUARD-BUDGET: 90 s` and finishes in 0.3 s is not slow, it is mispriced, and every landing that
names the file pays that price. land.py keeps the guards that DRIVE a touched file whatever they declare and prices the
sample at the declared number, so ten mispriced guards read as 420 s against a call with 54 s left, and a round that
would have fitted refuses with "this round's own sample does not fit this call". Round 14403 measured the guards a bundle
landing drives - 68 ms to 18 s - and rewrote each declaration to twice the measurement, rounded up to five seconds. The
ratio the record is held to is **four times**, with a five second floor because a node guard pays its own startup before
it has checked anything; tests/round14403 asks it of every guard docs/guard-costs.json has measured.

The escape that used to cover a mispriced sample is not one a lane can count on in either direction. On 2026-12-26 a
detached run on this box printed that its detached child was terminated when the call returned, and then went on to
land round 14269 seven minutes later: the report and the process disagreed, so a lane can rely on neither the death of
a detached run nor its life. A round that does not fit its call fixes the declared budgets, which is what this rule
asks for.
## 79. A sentence built with `+` is not a literal, so a replace proves nothing until a fragment matches

A red proof built by editing the app is only a proof when the edit reaches the code the page runs. On 2026-12-26 a lane
spent three runs on a false conclusion because of one shape: it replaced the rendered sentence
`Watch later is full (50 videos). Remove one first.` in the bundle, the guard stayed green, and the note it wrote said the
harness must be serving another copy. It was not. The harness served the edited file all along - a no-store `fetch` of
every `script[src]` returned the edited bytes - and the sentence the person reads never appears in the code as a literal:
it is concatenated, `T("Watch later is full (" + LATER_CAP + " videos). Remove one first.")`, at four sites, with the 50
arriving from `LATER_CAP` at runtime.

The rule: **before a mutation is allowed to count as a red proof, grep a fragment of the sentence, not the rendered text.**
`Remove one first`, `is full (`, `takes {size}` - the part that cannot come from a variable - and read what the matches
are: a translation row, a template, a different sentence that happens to share the words. A green guard after a
"mutation" means the mutation missed, not that the guard is weak, and the two are told apart by that grep.

Two corollaries, both paid for the same night. A rendered sentence can also be assembled in a place that is dead, so the
mutation has to hit every site the fragment names - four in this case, and the red arrived only when all four changed.
And when a mutation is being ruled out, the evidence that the page received the edit is a `fetch` from inside the page
plus `performance.getEntriesByType('resource')`, not the fact that a file on disk changed: the file changed in the false
run too.

## 80. A guard reads the shape of the code, not a minified line

Three guards were red on main on 2026-12-26 for one reason: each of them pinned a line of the page's source as text, and
the line moved under it. `tests/round13805` pinned
`queue: libMergeList7472(stored7472.queue, libBase7472.queue, lib.queue).slice(0, QUEUE_CAP),` and a round that added a
fourth argument to the merge helper turned it red while the cut still read `QUEUE_CAP`.
`tests/round347-media-resume.test.cjs` pinned the whole minified statement
`if(k==="vp-media-progress347.v1")s[k]=cleanMediaProgress347(s[k])`, and round 14269 wrapped the call in
`mergePos14269(...)`, so the guard failed on a change that made the store safer. `tests/round11790` pinned the number of
literals its premise expected (`>= 6`) and the downloader line legitimately shrank to four.

The rule: **a guard names the shape it needs - the identifier, the call, the count it just measured, the absence of a
wrong literal - and never a whole source line or a minified snippet.** A call is matched by its name and its argument
shape, `[A-Za-z0-9_$]+\(cleanMediaProgress347\(s\[k\]\)\)`, not by the text around it. A count is computed in the
guard from the page and asserted against itself, so a premise cannot drift away from what it describes. When a guard
must pin a number, it says which day it was measured and what it means, and the assertions that follow do the real work.

The cost of the other habit is not the red itself but the read: a lane that finds a red like this cannot tell a broken
promise from a moved line without opening both, and on a busy night that is a round lost. `tests/round14462` holds this
rule: it fails if either guard pins a minified statement again, and it recomputes the downloader premise from the page.

## 81. A save path or a destructive action is measured in three conditions, and read three ways

A store with room, a store at zero headroom (a 16-byte write refused), and a store that refuses every write - what a browser
with storage switched off does. Each press is read three ways: what the store holds, what the screen shows, and what the
sentence says. The conditions are not interchangeable: a removal shrinks the store, so zero headroom never refuses one, and
the blocked store is the only one that can - which is why it is the condition that separates a real revert path from a
sentence that merely apologises. The accept case is measured in the same pass, so a fix that silenced every removal would
fail rather than pass.

Rounds 14375, 14406, 14414 and 14440 paid for this. 14375 was the rating star, which said "Rating saved: 4/5" over a store
that never changed at zero headroom. 14406 and 14414 turned the measurement into guards for the row Remove, the favourite
star and the collections card. 14440's collection Remove had no confirm and no revert: at zero headroom the write shrank and
landed, and only a blocked store showed that the row comes back.

## 82. A destructive chip is pressed twice without moving the pointer, and the second press must take nothing

A removal repaints its list, so the row that slides up puts a different chip under the finger, and a second press a moment
later takes something nobody aimed at. The guard presses the same spot twice at 60-70 ms and again at 400 ms, asserts that
the neighbour and the row after it survive in the list and in the store, and then moves the pointer and presses again to
assert that a deliberate second removal still works - a fix that made every second press inert would fail that half.

Rounds 14416, 14440 and 14450 paid for this. 14416 measured the Recently watched row: three rows, two presses 60 ms apart,
two gone, and one Undo brought back the neighbour rather than the row the person meant to remove. 14440 found the collections
card had the same shape with no confirm at all. 14450 moved the arm into fillList, where every list row is built, so the
queue, favourites, Watch later, the search results and the smart list all take it, and it is taken only when the row really
left - a refused removal arms nothing. The whole-list chips (Clear, Clear watched, Trim old history) were measured the same
way and are no-ops on a second press: the first clears, the second opens no confirm and takes nothing.

## 83. A bundle round's prep makes its own module, and it never renames the bundle

Two rules came out of one night of bundle landings, both paid for with a run.

**The prep writes the module.** A landing's patch module is a statement about a base - the base hash of every file it
writes and the pair that authorises each removal - and on a busy night the base moves between the moment a lane writes
its module and the moment the gate reads it. A module written before the landing then declares hashes the tip no longer
has, and the gate refuses a tree that is correct: "the patch module writes X from a base that is not this tip". A prep
that runs `scripts/mkpatch.py` on the tree it just prepared, with `git rev-parse HEAD` as the base, is re-runnable by the
landing and always describes the tree it is asked about. Round 14466's prep does this and its gate passed on two
different bases in one evening.

**The prep does not rename the bundle.** When the re-prep runs on a moved base it writes a bundle name that differs from
the one in `--files`, and a landing that reads a fixed list then looks for a file that is not there: `FileNotFoundError`
in the commit step, after the gate and the round's own test have both passed. Renaming the bundle inside the prep to keep
the name stable is not a fix either - the gate refuses it with "run `node scripts/vp-relink.cjs` on the bundle you edited,
then commit the renamed file, the deletion of the old one and the `index.html` line together", because a bundle name
changes only through the relink tool. The prep leaves the name to the relink tool, and the landing's file list is taken
from a fresh prep run.

`tests/round14501` holds both halves: it fails if a prep under `scripts/` renames a bundle itself, and if the section above
loses either rule.

## 84. A prep that globs the bundles for a name picks up the one an earlier attempt left behind

The name of a bundle is a fact about the base, and a worktree is not the base. A prep that finds its bundle with a glob -
`app-1.*.js` - finds every bundle of that number the directory holds, and a lane that has already tried to land once has
two: the tracked one and the untracked rename its last attempt wrote before the landing was refused. Round 14915 paid for
this three times in one night. The glob took the stale file, so the prep renamed nothing, and `scripts/mkpatch.py` was
handed the *new* name twice: the module declared `WHOLEFILE` for a file absent from the base and nothing at all for the
bundle the round deletes. The gate then audited that deletion line by line and refused with "unauthored removal in
app-1.<old>.js: });" - the same message as a missing pair, from the opposite cause, which is why three attempts were spent
reading the module for a hash that was never written.

What the prep does instead:

- takes the name from the tree git tracks (`git ls-files 'app-1.*.js'`), not from the directory, and refuses to go on if
  that is not exactly one file;
- deletes an untracked `app-1.*.js` the directory still holds before it starts, because it is the residue of a refused
  attempt and no round means it;
- hashes the bundle it deletes from the base (`git show <base>:app-1.<old>.js | sha256sum`) and hands that path to
  `mkpatch.py`, which declares `"<path> <base sha256> absent"` - a pair the gate authorises wholesale, so no line of a
  12 MB file is audited;
- leaves the rename itself to `node scripts/vp-relink.cjs`, as rule 83 says, so the old name is the base's and not one a
  prep invented.

Rule 46 is the same mistake one step earlier: a glob answers about the directory, and every question here is about the
tree.

## 85. Read the element the app builds, not the id you guessed

A toast that is on screen under `#vpToast` reads as silence to a probe that looks for `#vp-toast`, `#vp-toast-text3391`
or `[id^=vp-toast]`. Round 14974 was claimed on exactly that: with the store refusing `vp-library.v1`, the queue row's
"Add to favourites" looked like a bare catch with nothing said, and the app had in fact said "Could not save: browser
storage is full or blocked..." all along - the probe was reading an empty string from a selector that matches nothing.
The id is set by the code that builds the element (`toastEl.id = "vpToast"`), so read it there before writing the
selector, and require the element to be on screen (display, visibility, opacity, a box with width and height) rather
than trusting that a matched node means a note a person can see. Two rounds died on this shape before it was written
down: a "silent" save path and a "missing" badge, both of them the instrument.

## 86. A colour the page resolves from a var() arrives as color(srgb ...), and a gradient is not a background-color

Two sweeps in round 14974's hour read five teal buttons as white-on-white at 1.03:1 and were wrong twice over. Chrome
resolves `background: var(--teal)` to `color(srgb 0.18 0.43 0.37)`, which a parser that only knows `rgb()` and `rgba()`
returns null for; and a button painted with `linear-gradient` has `background-color: transparent`, so a stack that
composites background-color alone falls through to the page and compares white text against white paper. Read the
computed colour in both forms, and read the pixel where a gradient is in play.

## 87. An ancestor's opacity composites the text too

A contrast sweep that reads `color` and the background behind an element reports a faded row as healthy, because it
never multiplies the element's opacity into the colour it measured. Round 15002's dim-watched defect hid behind exactly
that for two passes: the row sat at `opacity: .48` with its meta line already at `.6` inside, so the words composited to
`.288` and measured 1.85:1 in the light theme and 2.4:1 in the dark one while the sweep read them as fine. Walk the
ancestors and fold every opacity in before computing the ratio.

## 88. A seed written once into localStorage is gone by the harness's second pass

The harness runs a second pass in a fresh context at phone widths, so a library written into `localStorage` before the
first `goto` is not there for the second one - and a sweep over an empty list passes without measuring anything. Round
15002 was claimed on a guard that did exactly this and reported green over zero rows. Put the seed in the URL and plant
it from `addInitScript`, so every navigation in every pass gets it, and assert the population (`rows >= 2`) so an empty
list fails loudly.

## 89. Wait for the element the sweep measures, not for a fixed time

A list that paints after `domcontentloaded` will not be there at 1400ms on a loaded box. Round 15002's guard measured a
watched row that had not been rendered yet and read `null` for its picture; the same guard passed the contrast assertion
in the same run because a sweep over nothing returns no failures. `waitForSelector` on the row itself, then a short
settle, and an assertion that the row count is what the round expects.


## 90. A seed with a short id is a fixture that lies

Every list in this app keys a row by the 11-character YouTube id, and a row whose id is shorter is dropped when the store
is read - silently, with no line anywhere. Measured on 27 December: a playlist seeded with three items, one of them carrying
a 10-character id, painted "Mix 2 videos" and "Videos (2)" over a stored list of three. That looks exactly like the count
family's defect - a card counting something other than the list - and it cost two probes before the seed was suspected.

Seed 11 characters, in every store: history rows, favourites, Watch later, the queue and playlist items. The same rule keeps
`localStorage` seeds for `vp-library.v1`, `vp-playlists.v1` and `vp-bin.v1` honest. A guard that plants a short id proves
nothing about the app; it proves the fixture was wrong.
<!-- round 15362: four instruments that lie -->

## 91. Four instruments that lie about what the app said

Each of these gave a guard the wrong answer on 27-28 December, and each was caught by a person reading the guard, not by
the guard failing.

- **`document.body.textContent`.** It carries the inline `<script>` source as well as the rendered page, so a sentence the
  bundle contains reads as a sentence the app showed. A guard that asserts a chip says something passes on a build where
  the chip says nothing. Read the element that owns the sentence (`#rpMsg`, the row's own line) and poll it.
- **`innerText` on a row that is scrolled out.** Lists here use `content-visibility: auto`, so a row below the fold reports
  an empty `innerText` while it is perfectly drawn. Either `scrollIntoView` the row first, or read `textContent` and check
  the row really has a box (`getBoundingClientRect().width > 0`). A guard that reads the first and skips the second writes
  a defect that does not exist.
- **A row found by `data-vid` alone.** One video can have two rows - a history row and a favourites row - with different
  chips, so `querySelector('li.lib-item[data-vid="..."]')` returns whichever came first and the guard reads the wrong chip.
  Scope to the container (`#histList`, `#favList`, `#queueList`, `#binList`) and match a chip by its `aria-label`.
- **A state the guard set itself.** Round 14118's reset set `hidden = true` on an error line before every case, and the app
  only writes a line's own state - it never re-shows a line somebody else hid. Every case then measured silence, 32 codes
  took 650 s, and the guard died on its budget while the app was fine (the three codes answer in 0.6-1.1 s on a clean
  reset). Reset only what a person does - a reload, a click - and let the app write its own state.
