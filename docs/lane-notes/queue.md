## The queue-only painter took the reorder controls with it (round 12710)

Round 12471 lifted the queue's paint out of the library repaint into `paintQueue12471`, so a queue edit stopped repainting
Recently watched and Watch later. `decorateQueue`, which adds the drag grip and the up and down chips to every row, stayed
behind in the library repaint. Every row painted by the queue-only path - a Remove, its Undo, and the same on the row that
is playing - therefore came back with no grip and no chips.

Measured on the tip, a queue of four: 4 grips and 8 move chips; after one Remove, 3 rows, 0 grips, 0 chips; after its
Undo, 4 rows and still 0 and 0. The queue cannot be reordered at all until something else repaints the whole library, and
the grip's own name ("Drag to reorder: ...") goes with it, so a screen reader user loses the control rather than its look.

The repair keeps the cheap paint and puts the decoration on it: `paintQueue12471` ends with `decorateQueue()`, and
`decorateQueue` skips a row that already carries `.q-move`. The second half is load-bearing - the library repaint calls
`paintQueue12471` and then `decorateQueue` again, so without the skip every full repaint stacked a second grip and a second
arrow pair on every row, and the fix would have traded a missing control for a doubled one.

The guard is `tests/round12710-the-queue-keeps-its-reorder-controls-after-a-removal.browser.cjs`. Red on the base on "the
row dQw4w9WgXcQ carries its drag grip after a row was removed (got 0)", green with the repair. Two mutations, each red on a
different line: dropping the `decorateQueue()` call reddens the removal step; dropping the `.q-move` skip reddens the very
first paint with 2 grips per row.

Two traps worth keeping. First, the removal path looks like a repaint, so a probe that removes a row and then drags it
passes by doing nothing - the drag helper's own `if (!grip) return` reads as success, and the row simply never moves.
Second, the up-next strip is built from `lib.queue` and rebuilt by a MutationObserver on the queue list, so this hole never
reached it: a sweep that measures the strip after a removal comes back clean and says nothing about the rows.

Ruled out in the same measurement, so nobody repeats them: the strip lists the three rows after the playing one in queue
order, a chip plays exactly its own row, removing the playing row makes it name the row that took its place and Next plays
that row, a drag reorder is followed by the strip and by Next alike, and the countdown bar names the row Next plays. The
drag path still does not shift the removal pointer (`qAfter`) the way the arrow chips do through `moveQueued` (round 3282),
but both the strip and Next read that one pointer, so the two surfaces agree with each other; not a defect this round.
Open question for a later round: with "Repeat queue" on and the last row playing, the strip hides while the countdown bar
says "Next in 5s: Video A" and then plays it - two surfaces disagreeing about the same fact in the same second.

## Round 12744 - Play next works on a freshly loaded page

**What was false.** `queuePlayNext` found its row with `lib.queue.indexOf(item)` - by object identity. The item a row
captures when it is painted is not the object `lib.queue` holds once the boot's own save and round 7472's cross-tab merge
replace the queue, which is the normal boot path. `indexOf` answered -1, the function returned without a word, and the
Play next chip did nothing at all on every freshly loaded page: the stored queue unchanged, the up-next strip unchanged,
no note. Press Remove on any row first and the repaint hands the rows the live objects, which is why the same chip worked
and why every existing test of Play next passed - the repaint hides the defect.

**What is true now.** The row is found by id (`findIn(lib.queue, item && item.id)`), like every other chip on a queue row,
and the object moved is the one the queue holds rather than the row's captured copy.

**Measured.** Queue A,B,C,D with A playing, Shuffle off, a real click on C's Play next chip on a page nobody has
repainted: the store was `[A,B,C,D]` before and is `[A,C,B,D]` now, and the up-next strip reads
`Plays after this:Video C` instead of `Video B`. Pressing Play next on the playing row still answers `Already playing`
and changes nothing.

**Shown able to fail.** Red on the base with the queue still `[A,B,C,D]` after the click; green with the id lookup; the
same assertion red again with `indexOf` put back.

Test: `tests/round12744-play-next-works-on-a-freshly-loaded-page.browser.cjs`.

**Open question, not a defect this round.** Building the guard showed that an achievement toast ("Badge unlocked: First
watch") can replace the note an action just wrote within the same second - here "Will play next: Video C". Newest-wins
is defensible, and a person who asked for something being congratulated about something else is not; the guard proves
this chip by the store and the strip rather than by the toast, which is why it does not flake. Nobody has measured which
messages lose to a badge, or how often; if a badge is ever seen replacing something a person needs to read, that is the
round.

## Removing the playing row took the up-next countdown with it (round 12747)

The countdown is the app's only chance to cancel an auto-next: "Up-next countdown: 5s" is the default, and when a video
ends the bar names the next one and counts down before it plays. `upnextBegin()` had an early branch for `qPos < 0` -
the playing row is no longer in the queue - that called `playNext()` straight away and returned. So after a Remove of
the playing row, the next video started the instant the video ended: no bar, nothing to cancel, while the strip had been
promising "Plays after this: Video B, Video C" the whole time.

Measured on the tip, queue of three, A playing, A's row removed, then A finished: 700 ms later Video B was playing and
the bar had never been shown.

The repair gives that path the same bar. `upnextPeek()` honours the removal pointer (`qAfter`) the way
`__vpQNextStart292()` already did for the strip and `playNext()` does for the advance, and `upnextBegin()` falls through
to the bar when that pointer has a row. Only a video that is not in the queue and has no remembered row keeps the old
immediate path, because that is a different promise (the strip still names the queue's first row there, and making that
count down as well would change a behaviour nothing here measured).

The guard is `tests/round12747-the-countdown-survives-removing-the-playing-row.browser.cjs`. Red on the base on "the
up-next bar appears at the end even though the playing row was removed", green with the repair, and it holds both ends:
nothing starts while the bar counts, and the row the bar named is the row that plays after it.

Two traps. First, the state needs a Remove of the *playing* row; a Remove of any other row goes through the bar as usual,
which is why a guard that removes a different row measures nothing. Second, the fake player's finish is enough here -
unlike the skip-watched state - because the end of a video is what the app reads, not a watched mark.

## The queue's end clock lost the playing video when its row was removed (round 12748)

The queue's line sums the rows it holds and takes off the part of the playing video already watched - but only while
that video's row is still in the queue. Remove the row and the video plays on while the total stops counting it, so
"ends ~" jumps earlier by exactly the time the video still has to run. The rows below keep their "starts ~" tags,
which do include that time, so the line above can claim the queue ends before its own last row has finished.

Measured on the tip, three ten-minute rows, the first playing with a minute left, its row removed: "2 videos in queue ·
about 20 min · ends ~12:07 PM" while its own last row was tagged "~11:58 AM" and runs ten minutes.

The guard is `tests/round12748-the-queue-ends-after-its-last-row-starts.browser.cjs`, and the way it is written matters
more than the fix: it does not compare the clock to a stopwatch, it reads two numbers off the same screen - the last
remaining row's "starts ~" tag and the queue's "ends ~" clock - and requires the end to be at least the last row's
start plus its length. A guard built on the player's reported time would have measured the fake: the same seed read
"about 3 min" before a Remove in one run and "about 2 min" in the next, because a later infoDelivery reports the end
of the video and the subtraction then takes the whole length off. The contradiction assertion cannot drift that way.

The repair is one branch in `updateQueueTime`, next to the subtraction it already does: when the playing video's row is
not in the queue, count what is left of it - `infoCache` first, then the history row's learned length - the same two
sources `paintQueueStarts` uses for the tags.

## Two rules this lane paid for (round 12751)

The guard sweep is a sample, not a census. `scripts/sweep-guards.py` ran 24 of 87 candidates at 12:37 and 24 again at
12:39, and the reds it surfaced were not the same set: two the first time, five the second, because the sample is drawn
fresh on each run. A green sweep therefore does not mean every guard naming a touched file passed, and a red list from
one sweep is not the picture. All five of the second sweep's reds were red on clean merged main as well, so the way to
settle a surprising red is to re-run that guard on merged main before calling it this round's fault.

Reset the tree with `git reset --hard`, never `git clean`, in this repo. `node_modules` is not ignored here, so
`git clean` treats it as dirt: one `git clean -fd` at 12:39 deleted playwright and gutted acorn, and the next two gate
runs aborted with "the stripper needs the acorn parser" while a guard died with "Cannot find module 'playwright'".
None of those three failures was about the round under test, and each cost a window to read.

## The strip named a renamed video by its old title (round 12762)

Renaming a video is a normal thing to do here: the info card's Rename chip writes `prefs.customNames480`, and every list
row, the info card and the history lines print `customName480(id) || title || id`. The up-next strip's visible text did
not - it printed `item.title` - while its own aria-label did. So a video renamed "My Own Name" read "My Own Name" in its
queue row and "Video B" on the strip one line above it.

Measured on the tip, queue of three, the middle one renamed: queue row "My Own Name", strip text "Video B", strip
aria-label "Video B - My Own Name". The chip therefore said one thing to the eye and another to a screen reader, and the
two surfaces that describe the same video disagreed about its name.

The repair is one name used twice: `customName480(id) || title || "Video id"`, computed once and used for the visible
text and for the chip's name. The guard is
`tests/round12762-the-strip-names-a-renamed-video-by-its-own-name.browser.cjs`, red on the base on "the strip names the
renamed video by its own name, not by its old title (got \"Video B\")", green with the repair, and it also holds a video
nobody renamed at "Video C" in both places so the change cannot spread to the ordinary case.

Two traps. First, the state is seeded the way the Rename chip leaves it, in `vp-prefs.v1`'s `customNames480`, keyed by the
eleven-character id - a shorter key is dropped by the loader and the guard then measures an unrenamed video. Second, the
aria-label was already right, so a guard that read only the accessible name would have passed on the base; the defect is
in the text, and a guard here has to read the text the eye sees as well as the name the browser computes.

## With Repeat queue on, the strip said nothing followed while the bar said the first row did (round 12773)

The up-next strip ("Plays after this:") slices the queue from the row after the playing one and hides itself when that
slice is empty. The up-next countdown bar names the row the queue will actually play, through `upnextPeek()`, which wraps
to the first row when Repeat queue is on - the same rule `playNext` applies at the end of the queue. So at the last row
with Repeat on, two surfaces on one screen disagreed in the same second.

Measured on the tip, queue of four, last row playing, Repeat queue on: strip hidden, bar "Next in 4s: Video A", then
Video A playing and the strip back to B, C, D. With Repeat off: both hidden, "Queue finished. Tap a video to play again.",
and both are right. With one row queued and Repeat on: the bar names that same video, which is what comes back.

Which surface was wrong is a measurement, not a preference: the bar matched what played in all three states, and the
strip's `build()` simply had no wrap branch. The repair gives it the same one - when the slice would be empty and Repeat
is on, take the first three rows from the top. Shuffle is untouched (the strip reads the bag, and the bar says "a
shuffled pick" because the bag is random) and Repeat off is untouched (hiding is the truth there).

A trap for every guard in this area: the fake player's own finish does NOT mark the video watched - the history row it
leaves reads done:false - so a guard that seeds a skip-watched state by playing a video to its end with the fake is
measuring its own seed. Seed the history row in the app's own shape (id, title, ts, t, dur, done) or drive the app's
mark-watched control, never the fake player's end. Measured both ways: a seeded row without t and dur is dropped on
load and Skip watched then plays the row it should skip, while the full shape makes Next skip it and play the next one.
The guard is `tests/round12773-the-strip-wraps-when-repeat-queue-is-on.browser.cjs`. Red on the base on "so the strip is
not empty: the strip names nothing while the bar says 'Next in 4s: Video A'", green with the repair, and its last two
cases hold the two states the repair must not change. Mutation: dropping the wrap branch reddens the first case.

## Round 12834 - the queue row does not announce a move the store refused

The queue row has three write paths and only one of them read the answer. Remove checks it - `if (okLib7435_1 !== false)
toastUndo(...)` - which is round 12803's shape and is the reference the other two should have had. The Move up/down chips
(`moveQueued`) and the drag reorder (`onUp`) called `saveLib()` and went on to announce the move: "Moved down: <name> -
Video n of t" on the queue's status line, and "Queue order updated." from the drag.

That line is not a toast. A toast goes away; a status line stays, describing a queue the app is not in, next to a list
that visibly contradicts it. And `saveLib` already answers a refusal - since round 9445 it restores every list from what
the store holds and says the one refusal sentence - so the success sentence was a second, false answer on top of the true
one.

Measured with the store simulated as refusing: the store still held ["One","Two","Three"] while the chips' line read
"Moved down: One - Video 2 of 3" and the drag's line read "Queue order updated.". Both paths were announced-write bugs,
not repaint bugs: nothing moved in the store and both said it did.

The instrument is a stub, and the guard's header says so: `Storage.prototype.setItem` throws for the library key, which is
how a blocked, private-mode or revoked store behaves. A store filled to the byte is not a refusal for these writes - a
same-size replacement frees its own space, and the row's Remove still succeeded on a full store - so filling it measured
nothing and is not what this round rests on.

The repair is to read the answer in both paths and return before writing the success sentence; the refusal is already
said, once, by `saveLib`. No new T() keys and no second phrasing for the same failure.

The drag IS measured. The grip's pointer listeners are on the grip itself (with `setPointerCapture`), not on the document,
so the guard dispatches `pointerdown`, `pointermove` and `pointerup` on the grip. It runs that drag first with a healthy
store as a control and asserts the row actually moved (["One","Two","Three"] -> ["Two","One","Three"]), so a grip that
cannot move anything cannot pass by saying nothing; then it stubs the store and drags again. That control is the answer to
the lane's known trap, and it is why the drag is covered here rather than left as an argued repair.

Guard: `tests/round12834-the-queue-row-does-not-announce-a-refused-move.browser.cjs`. Red on the base (rc=1, "a refused move
does not say the row moved: the line reads "Moved down: One - Video 2 of 3""), green with the repair.

A note for the next lane, from a claim this one took by accident: scripts/land.py --number --lane <lane> claims what it
prints, so using it to look a number up takes that number and holds it until the landing or a break. The allocator is
right to do it - a number picked and not claimed is how two lanes collide - but the read is a write, and the number is
spent on whatever else the lane was doing. If a number is taken that way, fetch its claim ref, confirm the lane, and
release it with --break-claim N --lane <lane> --why, rather than leaving a gap nobody can use.

## Round 12839 - the queue undo keeps a row another tab wrote

The ratchet at `tests/round11239` counts the queue undos that restore a snapshot by assignment (`lib.queue = snap...`) and
holds the count at 2, on the rule that it may go down and never up. Its header claimed that what was left was a
refused-write rollback and a cross-list move. It was already wrong: the snapshot card's Restore offers an Undo that writes
`prevQ` back, the same class under a name the pattern cannot see, so the honest figure is 2 counted and at least 3 present.

The wider pattern is not the answer. Counting a bare identifier on the right-hand side of the assignment matches 13 sites
on today's tree, eleven of them honest derivations (`lib.queue = out` after a merge, `lib.queue = keep` after a filter),
so a wider ratchet would mark honest code as defects and teach the next lane to ignore it.

So the round measures the property instead of the name, and the property holds. `saveLibInner` reads the store on every
save and merges its lists with this tab's base and its current list (round 7472), so whatever another tab wrote between
the action and the Undo is carried through an in-memory snapshot assignment. The guard drives exactly that: save a
snapshot, move a row, restore the snapshot, then write a row straight into the store the way another tab does, press the
Undo, and require the foreign row to still be there while the order the restore took away comes back.

Measured: on the base the store reads ["One","Two","Three","Four"] before the Undo and ["Two","One","Three","Four"] after
it - the order restored, the foreign row kept. With the merge in `saveLibInner` disabled in a scratch copy the same guard
fails with the store at ["Two","One","Three"], so the guard can fail and the merge is what it is measuring.

What this does not claim: it drives one undo, the one the ratchet could not see. The two it counts are a refused-write
rollback and a cross-list move, and neither is driven here. The header says so, and says that a future site should be
held by driving its undo rather than by raising the count.

Guard: `tests/round12839-the-queue-undo-keeps-another-tabs-row.browser.cjs`. No app change.

## Round 12869 - the up-next strip follows Repeat queue when it is switched on

The up-next strip ("Plays after this:") is rebuilt by a MutationObserver watching `childList` on the queue list, so it
follows every add, remove and reorder. A queue MODE is not a node: switching Repeat queue on at the last row left the
strip hidden, while round 12773 had given it the wrap rule that makes the first rows follow. Same state, two routes, two
answers - seeded with Repeat on at load the strip reads One, Two, Three at the last row, and switched on live it read
nothing.

Measured on the base: queue of three, last row playing, Repeat off - strip hidden (the truth there). Press Repeat queue:
store `vp-queue-modes.v1` reads repeat true, and the strip is still hidden. Seeded with Repeat on, the same position reads
One, Two, Three, which is the promise the round holds it to.

The repair publishes the strip's own debounced rebuild (`window.__vpUpNext3Refresh`) and calls it from the queue-mode
switch, next to `renderQueueModeMsg()`. Shuffle takes the same call for the same reason - it changes which rows are next
without moving a node - and that half is argued, not asserted: the bag is random, so a guard would have to read the app's
own shuffle state to say what the strip should show, and this round does not reach for that.

Guard: `tests/round12869-the-strip-follows-repeat-queue-when-it-is-switched-on.browser.cjs`. Three steps: Repeat off at the
last row the strip hides, switched on it names One, Two, Three, switched off again it hides. Red on the base on the middle
step, green with the repair.

## Round 12879 - the up-next strip hides when the app will stop after this track

Round 12869 gave the up-next strip a refresh hook, because a queue mode changes what plays next without moving a node.
This is the same question with a second trigger, and it was still wrong: "Stop after this track" is the app saying it will
not play the rows that follow, and the strip went on saying "Plays after this: Two, Three" beside a queue line that read
"Stop after this track: on. It stops once, then goes back to normal."

Measured on the tip: queue of three, first row playing, strip Two and Three; press Stop after this track, the line says it
stops, the strip still names Two and Three. The other routes were measured in the same pass and all follow: deleting the
last row leaves the strip naming the one that remains, Clear queue hides it, and playing a playlist rebuilds it for the
new queue. So the strip follows every route that moves the queue, and the one it missed was a mode - twice, in two rounds.

The repair is the strip's own rule applied to one more fact: `build()` hides when nothing follows, and with the stop on
nothing does. The switch calls the same `window.__vpUpNext3Refresh` that round 12869 added. The countdown bar is untouched
This is now two rounds on one property: a queue mode is not a node. The app has several modes - Repeat queue,
Shuffle, Skip Shorts, Stop after this track - and every one of them changes what plays next without moving a node,
which is why the strip's observer cannot be the whole answer. 12869 found the first, this finds the second.

Skip Shorts was measured and is not claimed either way. With it switched on the strip did not change, but the app's
skip rule reads infoCache for a length (qShortAt) and a guard cannot seed that cache, so in the same run I could not
show the app would have skipped the row the strip named. Settling it needs a row whose length the app has learned plus
the advance path that skips it - its own round, not a line here.

and stays out of this lane.

The alternative - naming the stop in the strip rather than hiding - was not taken because the strip's job is to answer
"what plays after this?" and the queue line above it already says why nothing does; two surfaces saying the same thing in
different words is how the Repeat disagreement in 12773 started.

Guard: `tests/round12879-the-strip-hides-when-the-app-will-stop-after-this-track.browser.cjs`. Three steps: playing with
nothing stopping it the strip names Two and Three, with the stop on it hides while the line says it stops, with the stop off
it names them again. Red on the base on the middle step, green with the repair.

## Round 12910 - the queue marks the row that plays next

The queue list marks the row that is PLAYING (an inset teal accent and a 12% tint) and said nothing at all about the row
that is NEXT: measured on the tip with three rows and the first playing, the playing row read box-shadow
rgb(58, 138, 119) 3px inset and color(srgb .227 .541 .467 / .12), and the next row read box-shadow none and
rgba(0, 0, 0, 0) - identical to the row after it. The strip and the countdown bar both name the next row; the list did not.

The mark is painted from `upnextPeek()`, the one authority the bar and the strip already read, and from the shuffle bag
when Shuffle is on - so the list cannot disagree with the two surfaces that already name the next row. That is the same
rule rounds 12747 and 12773 settled: one pointer, three surfaces.

What a person gets: the queue answers "where does playback go?" in the list itself, without reading the strip, and the
mark moves with playback rather than with the list order.

Two deliberate choices. The accent is an inset box-shadow, not a border, so the row does not reflow by three pixels when
the mark arrives and leaves; and the background and shadow transition over 180 ms, so the mark is legible as a state
change rather than a snap, and it is off under calm-motion and low-fx like every other transition in this app.

With Shuffle on and no bag drawn there is no next row in list order, so nothing is marked - the strip takes the same
position, and a mark there would be a guess.

Guard: `tests/round12910-the-queue-marks-the-row-that-plays-next.browser.cjs`. It prints the computed styles as its reading
and asserts the mark is on the next row only, that it is visible as an accent and not only a class, that it transitions,
that Next moves it, and that Shuffle with no bag marks nothing. Red on the base on the first assertion.

## Round 12929 - two closures and a harness fact from the queue seam

Three things this lane measured and did not change, written down so nobody repaints them.

**The mode row already answers "what is on".** Measured on the tip: a chip carrying `aria-pressed="true"` reads
`background rgba(58, 138, 119, 0.22)`, `color color(srgb .132 .314 .271)` and a 1.5px rim; a chip that is off, and every
action chip, reads `background rgba(0, 0, 0, 0)` and `color rgb(31, 26, 28)`. Count the teal fills and you have the number
of modes that are on. Checked for shuffle, skip-shorts, auto-next and stop-after, each switched on in turn. The actions
carry no `aria-pressed` at all, so they stay plain by construction. No round here: the row already works.

**"Alert at the end" is gated on the notification permission, not dead.** The handler turns the alert on only when
`Notification.permission` is `granted`; when it is `default` it calls `Notification.requestPermission()` and waits for the
answer; when it is `denied` it toasts that notifications are blocked, and round 12895 already made the label read
"blocked" or "needs permission" rather than "on". Measured both ways on one page: with permission left at `default` the
chip stayed "off", `aria-pressed` false, and said nothing; after granting notifications the same click read "on", set
`aria-pressed` true, stored `prefs.qEndAlert355` and toasted "Notifications allowed."

**A harness fact for the permission chips.** In headless Chrome an unresolved `requestPermission()` leaves the chip silent,
so a guard that clicks it without granting notifications measures nothing and reads exactly like a dead handler. Grant on
the context first - `p.context().grantPermissions(["notifications"])` - and then click for real. The download alert chip
(round 12885) is in the same family.

The shape both closures share, for the next round: a control that asks for something the person cannot give from where
they are. In one case the app was already honest about it; in the other it had been made honest an hour earlier. Find out
what the control is waiting for before deciding it is broken.

## Round 13290 - the history card says what is missing and offers the way in

Every list in this app answers "what is here" when it holds nothing, and the history card answered it with one flat
sentence and no way forward: measured on the tip with an empty library, #histList held one `<p class="hint">` reading
"Videos you play will show up here.", no button, no frame - while the queue's own empty state already offers two ways in.

The change is one surface: the sentence now sits in a framed empty state (a dashed hairline, the app's teal at 4%, 20px of
padding, centred) and, when the history is truly empty, carries one chip: "Paste a link", the app's own words and already
translated, which scrolls the link box into view and puts the cursor in it.

Why the chip is conditional: with a filter on, the history is empty because the filter hides every row, and the fix is the
filter - the sentence already says which one. Offering "Paste a link" there would name the wrong fix. So the block appears
whenever the card is empty and the action only when there is no row at all.

Reading, before and after: #histList goes from one child (a bare hint paragraph, no border) to a block with a dashed 1px
frame and a chip, and pressing the chip leaves document.activeElement at #linkInput. With one row in the history the block
does not appear at all.

The upgrade runs from decorateQueue, which already runs after every paint - the same hook the queue row mark uses - so
both history painters (the plain list and the grouped one) end up with the same state without touching fillList, which
every other list shares.

Guard: `tests/round13290-the-history-card-says-what-is-missing-and-offers-the-way-in.browser.cjs`. Red on the base on "an
empty history carries a framed state", green with the repair.

## Round 13608 - the Watch later queue chip names the videos the cap kept out

One press on the Watch later card's "Queue unwatched" chip adds every matching row to the queue and stops at the 50-video cap. The rows past the cap were
dropped, and the card said only how many - a count tells a person the size of the loss and not its shape, so finding out
which videos did not go in meant scrolling the queue and the list and comparing them.

The change is one path: the rows the cap keeps out are collected and the sentence names the first one and counts the rest,
using the app's own title rule (the custom name, then the row's title), through round 13393's helper. One left out keeps
the sentence the card already had; more than one reads "{name} and {n} more left out - the queue holds 50 videos."

Reading, before and after, on a queue of 49 with three matching rows: one video goes in, the queue reaches 50, and the
line under the card goes from "2 left out - the queue holds 50 videos." to "Late Two and 1 more left out - the queue holds 50 videos."

A stack condition this round paid for: a round whose commit removes a file present at the base must name that file in its
own patch module. Without it the gate refuses with "a removed line is not authored by any patch script" and lists every removed
line, which reads as the stack being unauthorisable. Rounds after it need not, because the bundles they replace exist in neither
the base nor the final tree.

Guard: `tests/round13608-the-watch-later-queue-chip-names-what-it-kept-out.browser.cjs`. Red on the base on the named sentence, green with the repair.

## Round 13609 - the Watch later top-rated chip names the videos the cap kept out

One press on the Watch later card's "Queue top rated" chip adds every matching row to the queue and stops at the 50-video cap. The rows past the cap were
dropped, and the card said only how many - a count tells a person the size of the loss and not its shape, so finding out
which videos did not go in meant scrolling the queue and the list and comparing them.

The change is one path: the rows the cap keeps out are collected and the sentence names the first one and counts the rest,
using the app's own title rule (the custom name, then the row's title), through round 13393's helper. One left out keeps
the sentence the card already had; more than one reads "{name} and {n} more left out - the queue holds 50 videos."

Reading, before and after, on a queue of 49 with three matching rows: one video goes in, the queue reaches 50, and the
line under the card goes from "2 left out - the queue holds 50 videos." to "Rated Four and 1 more left out - the queue holds 50 videos."

Guard: `tests/round13609-the-watch-later-top-rated-chip-names-what-it-kept-out.browser.cjs`. Red on the base on the named sentence, green with the repair.

## Round 13610 - the favourites top-rated chip names the videos the cap kept out

One press on the favourites card's "Queue top rated" chip adds every matching row to the queue and stops at the 50-video cap. The rows past the cap were
dropped, and the card said only how many - a count tells a person the size of the loss and not its shape, so finding out
which videos did not go in meant scrolling the queue and the list and comparing them.

The change is one path: the rows the cap keeps out are collected and the sentence names the first one and counts the rest,
using the app's own title rule (the custom name, then the row's title), through round 13393's helper. One left out keeps
the sentence the card already had; more than one reads "{name} and {n} more left out - the queue holds 50 videos."

Reading, before and after, on a queue of 49 with three matching rows: one video goes in, the queue reaches 50, and the
line under the card goes from "2 left out - the queue holds 50 videos." to "Fav Four and 1 more left out - the queue holds 50 videos."

Guard: `tests/round13610-the-favourites-top-rated-chip-names-what-it-kept-out.browser.cjs`. Red on the base on the named sentence, green with the repair.

## Round 13805 - the queue cuts read the queue cap, and the playlist's stay the playlist's

13799 converted the twelve paths that cut a PLAYLIST down to its cap and named ten others as belonging to a different
list. This round takes them: nine cuts of the QUEUE - its load, its two merge paths, its shuffle, its two restore points,
its rebuild from a playlist and its duplicate-check - and the one cut of Watch later. Each now reads the number of the
list it cuts, so a queue cut can no longer move with the playlist cap or stay on a literal while the playlist moves.

The playlist's twelve are named in the guard as still reading PL_VID_CAP, so a constant put on the wrong list fails on the
list it was put on. That is the whole reason this was two rounds and not one: the same number, 50, meant four different
caps, and a single sweep would have changed a queue cut under a playlist constant with nothing to catch it.

The three sites no code around them names are still untouched and still unclassified, listed here so the next lane does
not re-derive them: the share-link payload cap (`items.slice(0, 50)` in `linkOf`), the calendar export's
`p.list.slice(0, 50)`, and the cue rows (`}).slice(0, 50)` before the name is trimmed to 80). None of the three is
visibly a queue cut; if one turns out to be, it belongs in a round that can say whose cap it is.

The rule this round carries from 13799's own first pass: a prep throws when a site it was told to convert is not in the
tree, and only tolerates "already converted". A prep that skips a literal it cannot find reports success over a site that
stayed on the literal - which is how eleven of twelve were converted and called done.

Guard: `tests/round13805-the-queue-cuts-read-the-queue-cap.test.cjs` - nine queue cuts, one Watch later cut, the
playlist's twelve, and the three unclassified ones.

## Round 13928 - Queue all on Continue watching names which reason kept a video out

The Continue watching card's Queue all chip skips rows that are already queued and stops at the 50-video cap, which is two
different reasons and two different sizes of loss. When it added nothing it answered both with one sentence - "No continue
watching videos to add - they are all queued (or the queue is full)." - so a queue holding 1 of 50 videos was told it might
be full, and a full queue was told the videos were already in it. Round 12534 had already taken the empty-card case out of
that sentence; the two live reasons were still joined by an "or".

Measured before, on the built page: one half-watched video already in a queue of 1, and the same video missing from a queue
of 50. Both said the same two-cause sentence, and neither named the cause that was true.

Now the chip counts both reasons - the eligible rows it found already queued, and the eligible rows the cap kept out - and
says the true one, or both with their counts, in the queue's own words: "Already in the queue - nothing new was added."
when the queue has room, "1 left out - the queue holds 50 videos." when the cap is the reason, and "1 already in the queue,
1 left out - the queue holds 50 videos." when both are. The dead two-cause row is gone from the string table so it cannot
be reused.

Guard: `tests/round13928-continue-queue-all-names-which-reason-kept-a-video-out.browser.cjs` drives the real chip in all
three states and refuses any answer that names a reason that is not true there, or that leaves one of the two counts out.

## Round 14200 - the speed, volume and Escape keys, measured against the sheet

Measured on 2026-12-25 on merged main, in the file player with a 30 s local file and with real key events, against what
the shortcut sheet promises. Every line below was already true, so this round changes nothing in the page.

- Speed, `<` and `>`: the sheet says "slower / faster playback speed" and states no range. The player's chips are 0.5x,
  0.75x, 1x, 1.25x, 1.5x, 2x, 2.5x, 3x, and the keys walk exactly that row: from 1x, `>` gave 1.25, 1.5, 2, 2.5, 3 and
  stopped at 3; `<` walked back to 0.5 and stopped. Both ends are silent, and the lit chip always names the rate the key
  reached. `\` puts the speed back to 1x. The file player never reaches 0.25x - no chip offers it, so the keys do not
  either. The YouTube path is a different ladder (0.25x to 2x, and it says "Already at the fastest speed (2x)" at the
  top); the sheet promises no range, so neither is a false claim, but the same key does not do the same thing in both
  players.
- Volume: the sheet promises `+ / - (or = / _)` and `Up / Down`. All six keys moved the volume by 5 and it stopped at 0
  and at 100.
- Escape: all four clauses of the sheet's Esc row hold. Ctrl+K opens the command palette (`#vpPal`, focus in
  `#vpPalIn`) and Escape closes it; Escape leaves cinema mode; Escape unlocks the touch lock; Escape clears the library
  search while the box has focus.
- `?` opens the full-size shortcut sheet with no video open and a second `?` closes it, as its row says. With the
  shortcuts section (`#scBox`, a details element) open and the palette on top of it, Escape closes the palette and
  leaves the section open, and a second Escape does nothing - the topmost thing is the only thing, and nothing on screen
  claims otherwise.

One measurement lesson, paid for twice today: a synthetic `KeyboardEvent` dispatched on `document` is not the app's
path. The first palette test dispatched one and read the palette as unclosable; real key events close it. Every case in
the guard presses real keys.

Guard: `tests/round14200-the-speed-volume-and-escape-keys-keep-their-promises.browser.cjs`. Each half was proved able to
fail: dropping 3x from the player's ladder turned the speed walk red on exactly its own assertion
(`[1.25, 1.5, 2, 2.5, 2.5]` against `[1.25, 1.5, 2, 2.5, 3]`), and killing the cinema Escape handler turned the
"Escape leaves cinema mode" assertion red. Both were restored before the landing.

## Round 14205 - the queue keys wait for a link, and the slash does not steal

Measured on 2026-12-25 on merged main, with a three-row queue loaded in `vp-library.v1` and real key events. The sheet
qualifies the queue keys "with a link open", so the question was whether they stay quiet when a local FILE is open, and
what they do with nothing open at all. Both answers were already true; this round only pins them.

- With a local file playing: `n`, `p`, `e`, `z` and `w` left the queue exactly as it was (Queue A, B, C), added nothing to
  Favourites and nothing to Watch later. `z` did not remove the playing row and `e` did not append one, which is the
  expensive way this could have been wrong.
- With a local file playing: `q` turned picture-in-picture on, as its row says, and the queue stayed untouched.
- With nothing open at all: the same five keys still changed nothing, and `q` answered "Not playing from the queue - here
  it is." The sheet does not cover that case, and the sentence is true.
- `/` put focus in the library search box in both states, and a slash pressed while the box already had "abc" in it became
  the text "abc/" - the box is not stolen from, so a slash in a search word stays a slash.

One case this round could NOT measure: `v` (search your videos with your voice). Its press showed the previous toast
still on screen, so its own answer was never confirmed; it stays unmeasured rather than called a gap. Measuring it needs
the speech API stubbed.

Guard: `tests/round14205-the-queue-keys-wait-for-a-link-and-the-slash-does-not-steal.browser.cjs`. Proved able to fail
twice: taking the focus call out of the `/` handler went red on "/ puts focus in the library search box with nothing
open" (`''` against `libSearch`), and killing the file player's `q` branch went red on "q with a file open turns
picture-in-picture on" (`false` against `true`). Both restored before the landing.

## Round 14268 - m, f and r act on the file player, and v still waits for a link

Measured on 2026-12-25 on merged main, with real key events, in two states. Everything below was already true; this round
only pins it.

- With nothing open at all: m, f, r and v changed nothing (mute, loop and full screen all stayed as they were) and none of
  them said anything. That is what the sheet implies - there is nothing to mute or loop yet.
- With a local file playing: m unmuted a muted file, f turned full screen on, and r turned loop on. All three act on the
  file player, as their rows say.
- With a local file playing, v changed nothing: the sheet gives v to "a link open" (search your videos with your voice),
  and it stays quiet for a file. That qualifier is the one worth pinning, because the cheap way to break it is to let the
  voice search open over a local file.

The voice search itself (with a link open) is still unmeasured: it needs the speech API and a video, and this sandbox has
no network. It stays unmeasured rather than called a gap.

Guard: `tests/round14268-the-player-keys-and-voice-search-wait-for-what-they-need.browser.cjs`. Proved able to fail twice:
killing the file player's `f` branch went red on "f with a file open turns full screen on" (`false` against `true`), and
killing its `r` branch went red on "r with a file open turns loop on" (`false` against `true`). Both restored before the
landing.

## Round 14304 - a one-letter query in the sheet answers with the key it names

Measured on 2026-12-25 on merged main. The panel and the ? sheet share one matcher (`__vpScHit9460`), and for a
one-character query it matched the folded cap text with `indexOf`, so any key whose NAME contains that letter matched:
typing "m" answered "Showing 2 of 71 shortcuts." with "Home / End: jump to the start, or a second before the end" beside
the M row, and "a" answered with "Space or K: play / pause" and "Page Up / Page Down". Twenty of the twenty-six letters
showed at least one row that does not carry that key.

The rule the panel already states in a comment is that a single character is a question about a key. A cap now matches
only when one of its key tokens IS that letter, tokens split on + and /: "J / L" answers both j and l, "Home" answers
neither h nor m, and "Shift + ." answers the full stop. The reader's own keys follow the same rule.

A longer word still searches the sentence, so "home" still finds the Home / End row and "volume" still finds the rows
that mention the volume.

Guard: `tests/round14304-the-sheet-finds-the-key-you-asked-for.browser.cjs`. It was red first on the old matcher
("every row shown for \"m\" carries that key" failed with the Home / End row), and it is green with the fix.

## Round 14333 - the list copies whole, and a word still finds its rows

Measured on 2026-12-25 on merged main, both helpers the shortcut sheet carries, with the clipboard read back.

- "Copy the list" copied all 71 rows the sheet shows, its note said "Copied 71 shortcuts.", and every row's text was in
  the clipboard whole. The header line "Keyboard shortcuts" comes first, so the copied text is 72 lines for 71 rows.
- The find box: a word still searches the sentence ("volume" returns the rows that mention it, and every row it returns
  mentions the word), "home" still finds the Home / End row, and the count line agrees with the rows on screen
  ("Showing N of 71 shortcuts.").

This is the pair that a one-letter query sits on top of - round 14304 fixed that a single character asks about a key -
and both halves are pinned here so neither the copy nor the word search can drift while that rule is refined.

Guard: `tests/round14333-the-list-copies-whole-and-a-word-still-finds-its-rows.browser.cjs`. Proved able to fail: making
the copy note undercount by one turned it red on "the note counts every row the sheet shows" (70 against 71), then
restored.

## Round 14356 - the queue row's own controls say what they do

Measured on 2026-12-25 on merged main, with a three-row queue and real clicks. Every case was already true; this round
only pins it.

- Move up on the first row is disabled (there is nothing above it) and enabled on a later row, where it moves that row
  above the one before it.
- Remove names its row ("Remove: Queue A"), takes it out, and the toast carries two separate controls: a Dismiss button
  and an Undo chip reading "Undo (Alt+Z)". Clicking the Undo chip puts the row back in its old place.
- The lock chip names its row while unlocked ("Lock in the queue: Queue A") and flips to "Locked - clean-up chips keep
  it: Queue A" once locked, with a toast that says the same.

A measurement note worth keeping: reading `#vpToast button` picks the Dismiss button first, so an Undo test written that
way reads a dismissal as a failed undo. The Undo chip is `button.vp-undo`; the guard asks for it by that name.

Guard: `tests/round14356-the-queue-rows-own-controls-say-what-they-do.browser.cjs`. Proved able to fail: making the lock
chip always say "Lock in the queue" turned it red on "the chip says it is locked now, and still names its row"
(`Lock in the queue: Queue A` against `Locked - clean-up chips keep it: Queue A`), then restored.

## Round 14327 - the Clear queue question names the pinned video

Measured on 2026-12-25 on merged main, with a three-row queue and real clicks. The lock chip's own words are "Locked -
clean-up chips keep it", and its toast says "Queue B: Locked in the queue - clean-up chips keep it." Clear queue is a
clean-up chip, and it asked "Clear the queue? 3 videos will be removed." and then wiped the pinned row too, saying so
only in the toast afterwards: "Queue cleared - 3 videos - 1 pinned video was cleared too".

The wipe is deliberate - round 7393 kept it on purpose, because Clear means clear and Undo restores it, while Drop 30+
min, Remove duplicates, Clear watched and Keep next 10 leave a pinned row alone. So the fix is the question, not the
behaviour: when the queue holds pinned rows the question now says so before the person answers ("3 videos will be
removed, including 1 pinned video"), with the plural form for more than one. Watch later's Clear had the same shape and
gets the same sentence.

The question was also English on a Hindi or Gujarati page - there was no row for it at all - so the two questions and
their pinned forms carry rows now, in the words the app already uses for the queue, the count and a pinned video.

Guard: `tests/round14327-the-clear-question-names-the-pinned-video.browser.cjs`. It was red first on the old
question ("and it names the pinned video it is about to take" failed with "Clear the queue? 3 videos will be removed."),
and it also holds the plain question when nothing is pinned, the cancel path, that confirming still clears the pinned
row, that the toast still names it, and that the Hindi page gets a Devanagari question rather than the English one.

## round14657 - the live wipe card's empty line named the other card

Measured on the tip (2026-12-26, app-1.514e38c6cc.js), no video open: the live wipe card (#liveWipe448) printed "Open two playable video files to use the paired stage." - the paired viewing stage's sentence, on the card whose own button says "Open live wipe". The prerequisite is the same for both cards, so the wrong name was the only thing off; nothing was broken behind it (with no files the card's whole control block is hidden, so the divider is not reachable either).

The fix: the wipe card's own sentence, "Open two playable video files to use the live wipe.", plus the Hindi and Gujarati entries for it - both built from words the app already uses ("चलते वीडियो का पर्दा" / "ચાલતા વીડિયોનો પડદો" for the wipe, "दो चलने योग्य वीडियो फ़ाइलें खोलें" / "બે ચાલી શકે તેવી વીડિયો ફાઇલો ખોલો" for the prerequisite). The paired stage keeps its own line, and the guard reads both so a rename in one place cannot pass as a fix.

Ruled out while measuring: the divider slider (#wipePosition448) sits inside #wipeControls448, which is hidden until the wipe is opened, and the wipe can only be opened when two files are ready - so it was never a control a person could reach with no files open, and it needs no disabled state.

## round14701 - "All positions restored" over four rows still at zero

Measured on the tip (2026-12-27, app-1.07cd0e0d4f.js): four half-watched rows in Continue watching (t=12 of dur=30). "Clear all" on the card zeroed every t, emptied the card and offered Undo - all correct. Clicking Undo said "All positions restored" while every stored row still read t=0 and the card stayed empty, and it was still empty after a reload. The undo wrote the place back onto the object it had snapshotted; the card and the store read their rows from lib.hist, so the write landed nowhere.

The fix keeps the id in the snapshot and writes the place into the library row with that id before saving and repainting, so the sentence and the store say the same thing. The guard reads the card and the store: after the clear the rows are zero and the card empty, after the undo the same four rows are back with t=12, and they survive a reload.

Also measured while here, and honest: the queue's own "Clear" asks first with the true count ("Clear the queue? 3 videos will be removed."), Cancel and Escape and an outside click all cancel with the data and the toast untouched, and a second click while the ask is open leaves exactly one ask card.

## round14729 - the undo a reload finishes restored a store that had already lost the change

Measured on the tip (2026-12-27, app-1.335972c26a.js): one half-watched row at 0:12. "Start over" zeroed the place, saved, and then loadVideo() saved again. The note's undo record is written from the last pair saveLib left, so its "before" already held the place at zero - read straight from sessionStorage, vp-undo-keep.v1 carried preT [0]. The note still said "Still undoable after the reload", and pressing that reloaded Undo wrote that zeroed store back: no write with the place ever happened and "Position restored" never appeared. The in-page Undo looked fine only because it sets the row's place directly.

The fix is in saveLib, not in one handler: the pair a note carries is now "the store before the first write since the last note, and after the latest one" - the before is kept until a note consumes it, the after is always the latest write. That covers every handler whose mutation is followed by another save, which is the shape that produced this.

The guard takes two notes through a real reload - Start over (the case with a second save behind it) and Clear all - and after each reloaded Undo the places are back with "Position restored", and a further reload offers no chip because there is nothing left to undo.

## round14753 - the "Remembered for this video" line did not follow a live change

Measured on the tip (2026-12-27, app-1.app-1.7884f32611.js): one video open, per-video volume on. Dragging the volume to 40% wrote the video's own memory (vp-vmem.v1 held vol 40) and the line under the player stayed hidden. With the line already saying "vol 40%", dragging to 20% and turning CC on left it saying "vol 40%" while the store held vol 20 and cc on. The app's own redraw of that line says "CC on - vol 20%", so the words were right and the line was stale: only a video load or a language switch redrew it.

The fix is in the one writer, not in the handlers: every remembered value for a video goes through vmemRec (speed, CC, volume, quality, intro and outro), and it now redraws the line after it saves. The quality path already redrew by hand; the volume, CC and speed paths did not.

The guard changes the remembered values through the app's own controls (the volume slider twice, the CC chip on and off), reads the line each time, and reloads to check the line still names what the store holds. Red on the base at the first change.

## round14779 - the remembered line kept naming a volume after the memory was switched off

Measured on the tip (2026-12-27, app-1.app-1.cd4fdbe35a.js): per-video volume on, a video open, volume 40 - the line under the player read "Remembered for this video: vol 40%". Pressing the per-video volume chip said "Per-video volume off - one volume for every video." and the line went on saying "Remembered for this video: vol 40%" right beside it, through a volume change and two video switches, until the memory was turned on again. The switch turned the memory off and nothing redrew the line, so the card claimed a remembered volume the app would no longer apply.

The fix is where the gate changes: the chip's own handler redraws the line on both paths, the way the per-video quality chip already does. With the memory off the line names no volume (and hides when it has nothing else to say); with it on again it names the volume in play.

The guard presses the app's own chip twice and reads the line each time: on - names the remembered 40%; off - names no volume, and the toast says what off means; on again - names the volume the slider is on. Red on the base at the first press.

## round14793 - a video load replaced the saved volume with the player's own default

Measured on the tip (2026-12-27, app-1.app-1.2bf2b30da2.js): per-video volume off, so the card promises "one volume for every video". With the slider at 90 (vp-prefs.v1 volume 90), every video load put the slider and its label at 100%: first load 100 (saved 80), after setting 90 the next two loads 100 again, while the saved value stayed 90. The player reports its own level in its first infoDelivery, the handler took that report as the person's choice and wrote it into prefs.volume and the slider, so the number on screen was the player's default rather than the one the person saved.

The fix is in the handler, where the report is adopted: a report is only taken as the person's choice once the player has been initialised and the app has pushed its own level to it, and the push itself marks the moment so the player's echo of it is not mistaken for a change. A player that is still starting up can no longer overwrite the saved volume.

The guard saves 90%, loads two videos, and reads the slider, its label and the saved value on each load: 80 on the first load, then 90 on both switches, label and saved value agreeing. Red on the base at the first switch (100 on the slider).

## round14817 - the gate's phase log caches the static checks, and only for the tree they ran on

Measured on the tip (2026-12-27, scripts/prepush-check.sh): the phase log existed (round 11146) but was consulted only for the two `--with-load` browser phases, so every run of the same prepared tree paid for the static suite again - about 4.7 s of a 9.7 s gate on this box, and the biggest single piece of a 60-75 s gate on a contended one, which is what makes a lane run out of call budget. Its key was the working tree's diff and status alone, which is the same value for every clean tree, so one tree's answer could have stood in for another's.

The key now carries the commit, and the static suite and the card-toast check record themselves in the log and answer from it on a repeat run, saying so in their own line. Nothing else changed: a run without `--phase-log` still does the full check, and a failure is never recorded.

The guard runs the gate twice on one tree (the first must do the static checks, the second must answer from the log and say so), then changes the tree and checks the static checks run again, then plants a bundle the page does not name and checks the gate still refuses it with the log present - a cached ok can never stand in for a check that never ran.

## round14845 - Watch later's Only unwatched filter ignored a row's own watched mark

Measured on the tip (2026-12-27, app-1.app-1.5be7b8f603.js): four rows in Watch later, two of them marked watched through the row's own flag, no history entries. The heading read "Watch later2 unwatched ... (4)", and turning Only unwatched on left all four rows on screen. The heading counts a row's own watched mark; the filter looked only for a watched entry in history, so the two numbers on one card disagreed and the filter kept showing videos the card itself called watched.

Favourites has counted both since round 219 ("its own flag or the history's"), and the Queue unwatched chip's own note says it uses "the same rule the Only unwatched filter uses" - so the rule was written down and Watch later's filter was the one place that did not follow it. It reads both now.

The guard seeds four rows with two marked watched, turns the card's own chip on, and compares the rows it shows with the number its heading states. Red on the base (four rows against a heading of two).

## round14858 - the static suite parses the page's inline blocks in one pass

Measured on the tip (2026-12-27, scripts/ci-static.test.cjs): 118 inline blocks, each proved by its own `node --check` child - a temp directory, a written file and a process spawn per block. In the suite's own TAP timings the blocks were the bulk of it (about 2.5 s of an 8 s run on an idle box, and the spawn is the part that grows on a contended one, which is where the gate's 60-75 s comes from).

The same proof now runs once, in this process: a classic block is compiled by the engine through vm.Script (the check V8 makes when the browser loads the page) and a module block keeps the child it always had, because vm.Script cannot take one. One test per block stays, so a broken block is still named by its number. The 118 blocks parse in about 40 ms.

The guard parses the real page (all blocks, under two seconds, and it names any that fail), then breaks a block and a module block and checks both are still caught and numbered.

## round14860 - a round that changes no shipped file does not pay for the package build

Measured on the tip (2026-12-27): `npm run build:package` - the acorn strip of the bundle and the language packs into dist/ - takes 3.2 s cold, and the gate ran it on every round. For a tooling round, which changes only scripts/, tests/ and docs/, the artifact is byte for byte the one main already builds and ships, so that time bought nothing.

The gate now decides from its own changed set whether any shipped path moved (index.html, an app bundle, a language pack, the worker, the manifest, package.json, the icons and assets) and, when none did, tells the static suite so. The suite skips that one test and prints it as a skip, so the log says what was not run rather than counting it as passed. CI runs the suite without the flag and still builds the package on every push.

The guard runs the suite both ways: with the flag the package test is skipped and named, without it the build runs and passes, and the gate's shipped-path rule is asserted on the script itself.

## round14871 - the gate proves the syntax of the test files the round changed

Measured on the tip (2026-12-27): scripts/check-test-syntax.cjs compiled every test file in the tree - 9488 of them, about 0.9 s of the gate - on every round, and it was the second largest line in the gate's breakdown after the static suite.

A round changes a handful of test files; the rest are main's, and main's CI proved them on the push that carried them. The script now takes `--changed-file` naming the gate's changed set, parses only the test files in it, and says how many it checked. Without the flag it parses the whole tree, which is what CI runs.

The guard runs it both ways: the whole tree parses and the count is reported, a changed list with no test file in it checks none and passes, and a broken test file named in a list still fails and is named. Red on the base (the script ignores the flag and always parses the whole tree, so the "0 of 0" line never appears).

## round14896 - the strip remembers the bytes it produced for a source

Measured on the tip (2026-12-27): stripJs over the 12 MB bundle is 1.7 s of the package build's 3.2 s, and the build is paid per tree - so a round re-applied on a moved base, which tonight happened to almost every landing, strips the same bytes again for nothing. The strip is a pure function of the source text, so its output is cached, keyed by the source's own sha256, in the repository's git directory (the common dir, so every worktree shares one cache) rather than in the tree, where it would have to be ignored by every check that reads a clean worktree.

A cache that could answer for a different source would be worse than no cache, so the key is the source's hash and the guard proves both directions: the same source twice comes back byte-identical and much faster, and a changed source is stripped again.

## round14901 - the lander may write the version line, and only the version line

To w13's lander: it writes `package.json` itself when it allocates a version, and rule 3 then refused that file as a change the patch did not make - so a round could not land its own version bump. `PREPUSH_LANDER_WRITES` now names the files the lander wrote. One of them counts as authored only while its whole diff against the base is the version line and nothing else; a lander-write that carried any other line is refused by name with those lines printed, because a route that accepted them would hide any change behind a version bump. Without the declaration the file is what it always was, a change the patch did not make.

The guard is three cases in `tests/prepush-check.test.cjs`, run against the fixture that already exists there: a version-only write passes and is named, a write carrying a second line is refused with that line printed, and an undeclared version bump still gets the ordinary complaint. The second case was red before the change and the first was too - the gate refused the lander's own file.

## round14948 - the bundle-name glob that found the last attempt's leftover

Round 14915 (notes glance) was refused at the gate three times with "unauthored removal in app-1.<old>.js: });" and the cause was not the pair: the prep found its bundle with `app-1.*.js`, which matched the untracked rename an earlier refused attempt had left in the worktree, so it renamed nothing and handed `mkpatch.py` the new name twice - `WHOLEFILE` for a file absent from the base, nothing for the bundle the round deletes. The prep takes the name from `git ls-files 'app-1.*.js'` now, deletes any untracked bundle of that number before it starts, hashes the old name from the base and declares it absent, and leaves the rename to `scripts/vp-relink.cjs`. Written up as rule 84 in `docs/guard-discipline.md`, with rule 46 as the same mistake one step earlier.

## round14915 - Notes at a glance counts the timestamped notes too

Measured on the tip (2026-12-27, app-1.f086174111.js): three timestamped notes on one video and nothing typed left the line hidden, and one typed note beside two timestamped ones read "One note - 4 words". The line's own promise is to sum "the on-device notes: how many, how many videos they sit on, and the total word count", and it counted one store: `notes`, the typed note per video, while the timestamped notes live in `vp-tnotes306.v1` and were invisible to it - a person who wrote only those saw no answer at all.

It reads both stores now: the count is the typed notes plus the timestamped ones, the word total and the longest note span both, and the line repaints when a timestamped note is saved through the timed-notes library paint the save path already calls. The guard seeds the stores the way the app does and reads the line: red on the base (hidden with three timestamped notes), green with the count.

## round14972 - the notes glance line says how many videos the notes sit on

The line was built to answer "how much have I written down?" in three parts - how many notes, how many videos they sit on, how many words - and it shipped with two: "3 notes - 11 words - Longest: ..." reads the same whether the three notes sit on three videos or all on one, so the number that says how much of the library the writing covers was never on screen.

It is now, counted once per video: a video with both a typed note and timestamped notes counts once, which is what makes it a different number from the note count instead of a second copy of it. The guard seeds one typed note on one video and two timestamped notes on another (three notes, two videos) and then both stores on one video (two notes, one video), and reads the line.

## round14980 - the glance line names a video by its title, never by its id

The line ends with the longest note's video, and when the library has no title for that video it printed the key instead: "Longest: dQw4w9WgXcQ", and for a note written on a local file "Longest: local|12|34". Measured on main (probe /tmp/probe-long.cjs) in three cases - a saved title, a video with no title, and a local-file key. An id is not a name a person can read, and a store key is not one either.

A video with no title is now not named: the clause is left out and the rest of the line still answers how many notes, how many videos and how many words. The guard seeds all three cases and reads the line.

## round14998 - the import result counts chapters, not the videos they sit on

The line said "Chapters restored: 2" after a backup that carried three chapters over two videos, because the number was the count of videos a chapter set arrived for - the same number the files/backup line uses on purpose, since that one counts files. Measured on main (probe /tmp/probe-import.cjs): export a backup with two videos holding 3 chapters between them, import it back, and the result reads "Chapters restored: 2" while the store ends up with 3 chapters.

The chapters are counted as they land now, so the sentence names what it counts: "Chapters restored: 3". A set that arrives empty falls back to the set count, so the line never reads zero when a set came back. The guard exports a backup with three chapters over two videos, imports it, and compares the sentence with the store it just wrote.

## round15012 - the import result names the timestamped notes it restored

A backup carrying three timestamped notes over two videos came back with the store holding all three and the result saying only "Imported 0 queued, 0 favourites and 0 playlists." - the same silence rounds 7647 and 7648 closed for tags, saved searches, the scratch pad and the palette picks. Measured on main (probe /tmp/probe-notes-import.cjs): typed notes get "Notes restored: 2", timestamped notes get nothing.

The per-video counts are taken before the merge and compared with the store after it, so the line counts what this import added rather than what the device already held, and it is composed from the app's own words ("Timestamped notes" and "restored: "). The guard exports a backup with three timestamped notes over two videos, imports it into a clean device, and reads the result against the store.

## round15029 - the import result names the lyrics it restored

A backup carrying lyrics for two videos came back with both in the store and the card saying only "Imported 0 queued, 0 favourites and 0 playlists. One more kind of saved data restored." The clause that owns the sentence was there and counted them, but it was written with `matters=false`, and `add7650` only prints a clause when that flag is true - so the count went into the "one more kind" tally and the words never reached the card. Measured on main (probe /tmp/probe-import2.cjs): two lyrics land, no "Lyrics restored" line.

Rounds 13049 and 10155 fixed this exact shape for the bin and the parked videos and settled the rule: a list a person builds is named on the card, in its own words. Lyrics are a thing a person types, so the clause prints now. The guard exports two lyrics, imports them into a clean device, and reads the card against the store.

Left alone and reported: the "Lyrics sync restored" clause beside it carries the same flag, but whether sync lands at all is another lane's measurement, so flipping its flag could make the card claim a restore that did not happen.

## round15061 - the export card counts chapters, not the videos they sit on

The backup card said "Chapters included: 1" for a file that carried three chapters on one video, because the count was the chapter sets a reader could open. Measured on main (probe /tmp/probe-exp.cjs): one video with two chapters exports as "Chapters included: 1". The import card got the same correction in 14998; this is the other end of the same sentence pair, so the two cards now name the same thing the same way.

The guard seeds one video with three chapters (hand-written store: the chapters card cannot add one without a playing video in this harness), exports, reads the file to confirm all three went in, and then reads the card against that number.

## round15071 - the export card names the timestamped notes it puts in the file

A backup carrying three timestamped notes read "Notes included: 1" and said nothing about them - the file carried all three and the card counted only the typed notes. Measured on main (probe /tmp/probe-exp2.cjs): one typed note and three timestamped ones export as "Notes included: 1", with the file holding four notes in two stores. 15012 fixed the import half of the same silence; this is the export half.

The count comes from the file this export is about to write, so the number is what goes in, and the sentence is built from the app's own words ("Timestamped notes" and "included: "). The guard seeds one typed and three timestamped notes (hand-written stores: a timestamped note needs a playing video this harness cannot load), exports, reads the file to confirm all three went in, and then reads the card against that number.

## round15086 - the export card names the voice notes and photo notes it puts in the file

A backup carrying two voice memos and one photo note read only the lists and the typed notes - the file had both stores and the card named neither. Measured on main (probe /tmp/probe-exp3.cjs): the file holds `vp-vnotes.v1` with two keys and `vp-vphotos.v1` with one, and the card says nothing about either.

They are named now, in the words the storage card already uses for those two stores ("Voice notes", "Photo notes") and with the same "included: " phrasing as their neighbours. The guard seeds two memos and one photo note (hand-written stores: both are made by the recorder and the camera on a playing video, which this harness cannot load), exports, reads the file to confirm what went in, and then reads the card against it.

## 00:55 IST - round15112: the timestamped notes library says how many it shows

The four sibling libraries (notes, saved moments, saved lyrics, voice notes, photo notes) end with "Showing 40 of 45 videos with a note." from the one helper vpCapLine10057. The timestamped notes library drew 40 of 45 videos and said nothing, under a hint that promises "Every video with a note at a time on this device."

Measured on 55043d0d with /tmp/probe-libs3.cjs: store 45 videos with a note at a time, the card draws 40 rows, its text is "Timestamped notes library" + the rows and no cap line, while the notes, moments and lyrics cards beside it all say "Showing 40 of 45 ...". Guard tests/round15112-...browser.cjs seeds the same 45 (hand-written store: a timestamped note is written on a playing video this harness cannot load), asserts the store holds 45, the card draws 40, and the card says which 40 - red on the base, green with the line.

## 01:59 IST - round15171: the import preview names every store it adds

The confirmation dialog counts what the file would add. Round 15076 gave it notes and lyrics; on a file carrying one row in each store it said "Notes +1, Lyrics +1" and the import then restored moments, timestamped notes, chapters, video tags, saved searches and the scratch pad too.

Measured on 8ca3685cd2 (/tmp/probe-preview.cjs): the dialog reads "This backup file would add: Notes +1, Lyrics +1. Nothing changes until you confirm." and after confirming the same file lands eight stores. Each is counted here the way the import merges it - rows this device does not hold - so the dialog, the result line and the store agree.

Guard tests/round15171-...browser.cjs: seeds the eight stores, exports, imports into an empty device, reads the dialog, confirms, and asserts every store that landed is named in the dialog. Base: six of eight missing. With the counts: all eight named.

## 02:16 IST - round15181: the import preview names the ratings, the notes and the points

Round 15171 gave the confirmation dialog the moments, timestamped notes, chapters, tags, saved searches and scratch pad. Measured again on 6be9701f01 (/tmp/probe-preview2.cjs) with a file carrying the remaining stores: the dialog reads "Queue +1, Favourites +1, Playlists +1, Archived +1, Media shelf +1, Media positions +1, Media collections +1" and the same file then restores the ratings, the voice notes, the photo notes and the restore points as well - four more stores it never named.

Each is counted the way the import merges it (rows this device does not hold), so the dialog, the result line and the store agree. Round 9203's kept list gains vp-restorepoints.v1, which the preview now reads by name.

Guard tests/round15181-...browser.cjs: seeds the four stores, exports, imports into an empty device, reads the dialog, confirms, and asserts all four are named. Base: all four missing. With the counts: all four named.
