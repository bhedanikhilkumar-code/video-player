# Lane notes: the Search-everything finder, its filter, sorting and rows

## Round 9121: a row's off state follows the control, and a replay that proved nothing

Round 9118 read each control's disabled state once, when the palette opened, and the rows kept that reading. A control
that went off - or came back - while the box was open still said what it said at open: the same shape as a card whose
paint only runs at load, one layer up. Measured in the file-open state: "Full screen button (local file)" carried no
state line, `#lpFullBtn` was turned off with the box still open, and the row still carried none.

The fix drops the cache when any control's disabled state changes and repaints the rows once per frame at most. Clearing
the cache was not enough on its own: the rows built at open carry a prefilled copy of the reading, so the first version
of the fix still showed the stale line, and the copy has to go with the cache. The test drives both directions - a
control that goes off gains the line, one that comes back loses it - and was proved red by removing the observer.

The part worth keeping is not the fix. The commit that carried this round to the remote, the first time, contained only
the new test file: index.html was untouched, so the branch was red rather than green. The patch script's replay check
had passed anyway, because it compared the replayed file with the working-tree file and both sides were the unmodified
file. A comparison between two sides is only evidence when the sides differ.

The verifier now asserts three things about a round, and each one was seen to fail on purpose:

1. Every file the round names differs from the base in the commit. Negative control: name `docs/GUIDE.md`, which the
   patch does not write, and it fails with "docs/GUIDE.md named but not changed from the base in ad069462; a replay of an
   unchanged file is not evidence". Run against the commit as it was first pushed, with the round naming both files, it
   fails with "index.html named but not changed from the base in 73309ef1" - the round's actual mistake, named.
2. The commit changes nothing the round does not name. This is the half that catches a file going missing from a commit:
   assertion 1 only sees the files it is told about.
3. The replay at the base is byte-identical to the commit's own blob, not to the working tree, which can be dirty in a
   way the commit is not.

Same discipline as an unpatched run that does not fail: a check that passes for a reason unrelated to the thing it
claims is worse than no check, because it is counted.

## Round 9133: the toast ratchet's caps had decayed into comments

A ratchet over `saveLib()` sites caps how many toasts still speak without waiting for the write's result. Each round
that fixed a batch lowered the cap by the number it fixed: 156, then 148, 137, 120, 108, 94, 83, 71, 54, 34, 26, 17,
12. Every one of those numbers was true the day it was written, and not one was re-measured afterwards. Measured on
the page tonight, with both guard forms counted (an inline `if (x !== false) toast(...)`, and an early return above
the toast, which round 9321 introduced for the bin's restore and which the check did not know):

- 379 `saveLib()` sites
- 165 guarded
- 7 unguarded

So the file still allowed 156 where the page does 7, and a round that added a hundred unguarded toasts would have
passed. A cap with headroom is not a ratchet; it is a comment that reads like a check.

All thirteen caps are 7 now, the number the page does today, and there is a floor under the other half: `guarded >=
165`. Without the floor a guarded site can lose its toast entirely, taking its own guard with it, and no cap moves -
the ratchet would count the disappearance as an improvement.

Both halves were seen failing on purpose. Dropping one guard from a site no claim names fails the cap ("new unguarded
library toast(s): 7457: toast(T(\"Will play next\")); ..."). Deleting a guarded site outright fails the floor ("a
guarded library toast disappeared: 164 guarded, 165 when the caps were set").

The rule this leaves: when a cap is written from a measurement, the next round that touches it re-measures, and the
number goes to what the page does, not to what the round hopes the next round will do. Headroom is how 156 happened.
