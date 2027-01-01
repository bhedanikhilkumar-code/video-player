## The undo puts the queue row back where it was (round w30, seventh round)

Three links queued a,z,m; the middle row removed; Undo pressed. The row came back **last** (a,m,z) and the note said
"Queue restored". In a queue the order is the play order, so a restore that moves the video to the end is not a restore -
the next two videos play in the wrong order and nothing on screen says so.

The undo itself was right: instrumented in the bundle, it worked out the row's old index and produced a,z,m. The save
that follows merges this tab's list against the store, and the store's positions were compacted by the removal, so m
took the place z was asking for and z landed at the end. The repair asks for the order once more when it did not survive
the save: after that save this tab's baseline is the store it just wrote, and the merge keeps a row this tab moved at
this tab's own place.

The guard (`tests/round-<N>-the-undo-puts-the-row-back-where-it-was.browser.cjs`) removes a row from the middle and then
one from the top, and requires the order after Undo to be the order before the removal, both times, with the "Queue
restored" note only when that holds. Measured ~25 s on this box, budget 90 s. Red on the base (a,m,z against a,z,m),
green after the repair.

Not covered: the same merge orders every other list the undo can restore into (favourites, Watch later, history). Their
rows are not a play order, so the place matters less there - not measured, not claimed.
