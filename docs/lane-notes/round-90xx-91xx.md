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
