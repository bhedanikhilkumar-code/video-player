## Remove takes the row out of the queue (round w30, sixth round)

Three links queued, the middle row's "Remove: <title>" chip pressed: the row did not go. Measured on main: the list
stayed at three rows with that video moved to the **end**, and the note still said "Removed from queue". Pressing the
first row's Remove changed nothing at all. The queue kept a video the person had asked to drop, and the app told them
it was gone - the one shape of wrong this lane exists to catch.

The cause was not the row handler. Instrumented in the bundle: the handler spliced the right row
(`lib.queue` went `a,z,m` -> `a,m`) and the very next paint already held `a,m,z` again. `saveLib` merges this tab's
lists with the stored copy, and a row this tab **wrote moments ago** is protected by the "written fresh" set (round
7472): a fresh row is kept even when this tab no longer holds it, which is right for a row another tab lost and wrong
for a row this tab just took back. The app already has the helper for exactly this - `libWroteDrop7472(ids)`, used by
the shelf's "Restore picked" undo - and the queue's Remove never called it.

The repair is one line in the queue row's Remove handler, before the save: `libWroteDrop7472([item.id])`.

The guard (`tests/round-<N>-remove-from-the-queue-really-removes-it.browser.cjs`) holds the three things together: one
row fewer, the removed video nowhere in the list, and the "Removed from queue" note only when both hold. It drives a
link row and a device-file row, so a repair for one cannot break the other. Measured ~29 s on this box, budget 90 s.
It is red on the base (three rows after Remove, the video at the end) and green after the repair.

Not covered here: the same merge protects any list, so a row removed from Favourites, Watch later or History seconds
after it was added can come back the same way. That is a separate measurement, not claimed by this guard.
