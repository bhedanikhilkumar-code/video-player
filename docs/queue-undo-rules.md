# Queue undo rules: which shape, which helper

Written for the lanes working the queue undo ratchet (`tests/round11239-the-queue-undo-ratchet.test.cjs`). That ratchet
counts the undos that still write a queue snapshot back. It does not tell you what to write instead, and the wrong answer
is worse than the snapshot because it still prints "Queue restored".

## What the snapshot undo loses

Every undo that does `lib.queue = snapQ; qPos = snapP; qAfter = sa;` puts back the queue as it was when the action ran. If
another tab queued or removed a row in between, that row is gone - or comes back from the dead - and the note says the
queue was restored. Rounds 9910-9980, 11105, 11210, 11212, 11245, 11293 and 11333 are the ones that closed this hole one
site at a time.

## The three shapes

The shape follows what the action did to the queue, not what the chip is called:

| the action | what the undo does | the helper |
| --- | --- | --- |
| adds rows (Queue as next, Add to queue, Playing a list) | keep only what the action added, drop the rest | filter for an add |
| removes rows (Remove, Keep only picked, Clear queue, Clear watched, trims) | bring the snapshot's rows back and keep rows queued since | `vpOrderedUndoQueueKept11333(snapshot, sp, sa)` |
| reorders rows, none leave (Mix, Reverse, Sort, Move to top, Move to end, Play next) | lay the snapshot's order onto the queue as the store has it | `vpOrderedUndoQueue11228(snapshot, sp, sa)` |

## Why the two helpers are not interchangeable

`vpOrderedUndoQueue11228` keeps the queue as the store has it and reorders it to the snapshot. Every row it can restore is
a row that is still in the store. At a removal site the rows the action removed are not in the store, so the helper cannot
put them back: round 11333 measured it at the Keep only picked site and got `[A, B, D]` with `C`, the row the clean
removed, gone - and "Queue restored" printed over it. Swapping 11228's helper into a removal undo trades one dropped row
for another.

`vpOrderedUndoQueueKept11333` does both halves: it restores the snapshot in its own order, then re-inserts each row queued
since right after the nearest live row above it, skipping the rows the action removed that sat after that anchor. A row
queued since therefore lands behind the restored rows, which is the order round 11245 established (`[A, B, F]` from a
cleared `[A, B]`).

## How to prove a fix at a site

Two tabs, seeded through `localStorage` before the page loads: tab one does the action, tab two queues a favourite, tab one
presses Undo. The guard must fail by name on the base with the row queued since missing, and pass with it in the right
place. Then lower the ratchet by one in the same commit - a ratchet that only ever gets raised is a comment.

## Where the remaining sites are

The ratchet's message prints the count broken down by snapshot variable (`lib.queue = snap`, `snapQ`, `snap415`, ...). A
site that assigns a bare `lib.queue.filter(...)` or empties the queue is a removal; a site that concats or splices is a
reorder. Pick a site the Pick many bar can drive, since round 11250 made those chips ask by id and they work after a merge.
