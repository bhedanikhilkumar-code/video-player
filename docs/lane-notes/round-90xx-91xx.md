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

## Round 9134: the toast ratchet counts claims, not neighbours

The ratchet found candidates by looking within two lines of a `saveLib()` call. That is a way to find candidates, not a
definition of what it is counting: a toast that reports a limit, a refusal or a state change is not claiming the write
happened - it is the reason the person needs exactly when the write did not happen, so guarding it would hide the only
explanation they get. Sitting near a save is a heuristic; the claim is the thing.

So the seven sites the old scan called unguarded were classified by reading each toast and the save beside it:

| site | text | verdict |
| --- | --- | --- |
| 17655 | "1 video added to queue" / "videos added to queue" | a claim, and already guarded - `if (okDay7454 === false) return;` is a one-line early return, which the check did not know |
| 17993 | "Picked videos play next." / "Nothing playing from the queue - picked videos moved to the top." | a claim, genuinely unguarded - now waits for the write |
| 18022 | `toast(msgPL7409)` | a reason: the branch is `else if (!added)`, so what reaches it is "Already in Watch later." or "Watch later is full (50 videos). Remove one first." |
| 56875 | "Queue loop: starting again from the first video." | a state change: the loop restarted in memory, nothing was saved |
| 57949, 58547, 58699 | "The queue is full at 50 videos." / "Already in the queue, or the queue is full at 50." | a limit and a refusal, shown when nothing was added |

Two changes follow. The guard test knows the one-line early return (`if (x === false) return;`) as well as the braced
form, which is why 17655 was on the list at all. And the scan now counts claims: the five reasons are named in a list
with their quotes and the reason each is one, the cap is 0 unguarded claims, and the count of reasons is asserted at 5
so the exclusion list cannot grow quietly. The floor stays, at the measured 167 guarded.

Three halves were seen failing on purpose: dropping a guard from a claim fails the cap with the site named ("7457:
toast(T(\"Will play next\"))"), adding a new unguarded claim beside a save fails it the same way ("57947:
toast(T(\"Saved the picked order.\"))"), and deleting a guarded site fails the floor ("166 guarded, 167 when the caps
were set").

The rule this leaves: a detector that finds candidates by proximity is a search, not a definition. Name the ones you
have read, quote them, and make the list's length an assertion.

## Round 9138: the Save-link warning follows the check that disproves it

The row warns "Save link may have expired. Check Save to try it." fifteen minutes after its task was created. Driving
the boundary from both sides, with the fake API answering 200 for the file, the countdown itself was honest:

| point | the row said |
| --- | --- |
| TTL-2s | `Save` |
| TTL-1ms, TTL exactly, TTL+1ms | `Save Save link may have expired. Check Save to try it.` |
| armed at TTL-2s, then 2.6 s of real time with no focus or visibility event | the warning appeared by itself |
| TTL+60s, Save tapped, HEAD 200, `test.mp4` downloaded | still `Save Save link may have expired. Check Save to try it.` |

So the easy half - the expired state - was already right, and the defect was on the other side of the same edge: the
row kept a claim the check it asked for had just disproved, permanently. Nothing cleared it, because a successful check
set `saveState8878` back to `""` and the paint only ever asked whether the countdown had run out. Any clock running
early reaches it: the local start is stamped just before the POST, and a phone a minute ahead is enough for a person to
get a Save that works and a warning that stays.

The countdown now runs from the last moment the file was known to be there (`saveOk8878`, set on an ok check) and falls
back to the task's creation time, so a check that found the file ends the warning and another full fifteen minutes of
silence brings it back. Re-based, not muted: muting it would leave a row that was saved once silent about a file ageing
out later, and a second tap would fail with nothing having warned. A new task for the row (Retry, Download again)
clears the proof of life with the start time it replaces.

The test drives four moments: silent two seconds before the boundary, warned by the armed countdown alone, warned a
minute past it, then the Save that works and the warning gone, then the warning back a full TTL after that confirmation.
Proved red first on the third: "a check that found the file ends the warning it disproved", the row reading `Save Save
link may have expired. Check Save to try it.` after a HEAD 200 and a real download.

The rule this leaves: a warning a row earns from the clock is still a claim about the file, so the evidence the row
gathers later has to be able to retire it. Measure the boundary in both directions - the expired state alone cannot
show a claim that outlives its own check.
