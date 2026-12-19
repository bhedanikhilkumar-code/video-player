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
