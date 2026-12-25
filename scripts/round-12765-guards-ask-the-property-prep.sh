#!/bin/sh
# Round 12765 (w3-storage): two guards that pinned a shape and a slice now ask the property they were really asking.
# The prep re-applies the round onto the base the tree's own HEAD holds, writes the message files if they are not
# there, appends the lane note and the ledger row, and prints the plan land.py reads. It does NOT fetch.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-guards-ask-the-property-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
BASE="${1:-$(git rev-parse HEAD)}"
git reset --hard "$BASE" >/dev/null
python3 "scripts/round-$N-guards-ask-the-property-apply.py" || exit $?
NOTE="docs/lane-notes/w3.md"
if ! grep -q "^## Round $N (w3-storage)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w3-storage): two guards that could only be right once

Both were red on main and neither was a lost guard. Round7428 counted \`if (ok !== false) toast(T("Moment saved")\` and
wanted exactly three; the player chip's moment writer had since been rewritten to the early-return shape (pop the row it
pushed, return before the toast), which guards the sentence more strongly than the counted shape ever did - so the count
read two and the guard announced a loss that was an improvement. Round9839 evals a slice of the page to drive the real
channel-captions store; round 11005 moved the kept-row check into \`chKept11005\`, which lives outside that slice, so the
slice threw \`ReferenceError\` before asserting anything and had been dead since - dead reads exactly like red, and it is
worse, because a red at least runs.

Both ask their question now: every "Moment saved" toast is checked for a verdict on the write, inline or behind an early
return, so a fourth writer that forgets one still fails and a writer that guards it better does not; and the captions
slice loads the real kept-row helper, brace matched, the way it already loaded the real merge helper - a stub there would
pass whatever the app did.

One measurement worth keeping, because it cost a wrong edit first: a stray \`app-1\` bundle left in this worktree by an
earlier landing made every bundle-scanning count read double, and three guards looked red - round12438 among them, which
passes on main untouched. The lesson is the one this lane already has in another form: before calling a red the round's,
run it on a clean tree. A worktree with a stray bundle is not main.
LANENOTE
fi
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w3-storage): two guards that counted a shape and missed a helper now ask the property" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w3-storage): two guards that counted a shape and missed a helper now ask the property" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
Two guards were red on main in this lane's area, and neither was a lost guard - each could only ever be right once.

tests/round7428-loop-to-moment-refused-save counted the shape if (ok !== false) toast(T("Moment saved") and wanted exactly
three of them. The player chip's moment writer has since been rewritten to the early-return shape a later round preferred:
it pops the row it pushed, returns before the toast, and says nothing over a refused write. That guards the sentence more
strongly than the counted shape did, and it made the count read two - so the guard reported a loss that was an improvement,
and the next real loss would have hidden behind it.

tests/round9839-a-full-channel-store-names-what-it-dropped evals a slice of the page to drive the real channel-captions
store. Round 11005 moved the kept-row check into chKept11005, which lives outside that slice, so the slice threw
ReferenceError: chKept11005 is not defined before it asserted anything. It has been dead since then, which reads exactly
like red and is worse: a red at least runs.

Both ask their question now. Every "Moment saved" toast is checked for a verdict on the write - inline, or behind an early
return in the same handler - so a fourth writer that forgets one still fails and a writer that guards it better does not.
The captions slice loads the real kept-row helper, brace matched, the same way it already loads the real merge helper; a
stub there would pass whatever the app did.

Measured on a clean tree at origin/main before the change: round7428 red on the count (2 where it wanted 3), round9839 red
with the ReferenceError. Both pass on the tree this round produces.

One thing this round did not fix, and says so rather than quietly leaving it: round12438 read red in this worktree too, and
it is not this round's. A stray app-1 bundle left by an earlier landing made every bundle-scanning count read double; with
the stray removed that guard passes on main untouched, so it was left alone.

Test-only: no bundle change, no relink, no page load.
BODY
fi
NUMROW="| $N | w3-storage | $(date +%Y-%m-%d) | Round $N (w3-storage): two guards that counted a shape and missed a helper now ask the property |"
grep -qF "| $N | w3-storage |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
python3 scripts/mkpatch.py "/tmp/module-$N-property.py" "$BASE" tests/round7428-loop-to-moment-refused-save.test.cjs tests/round9839-a-full-channel-store-names-what-it-dropped.test.cjs "scripts/round-$N-guards-ask-the-property-apply.py" "scripts/round-$N-guards-ask-the-property-prep.sh" docs/lane-notes/w3.md rounds/NUMBERS.md >/dev/null
echo "base $BASE"
echo "files tests/round7428-loop-to-moment-refused-save.test.cjs tests/round9839-a-full-channel-store-names-what-it-dropped.test.cjs scripts/round-$N-guards-ask-the-property-apply.py scripts/round-$N-guards-ask-the-property-prep.sh docs/lane-notes/w3.md rounds/NUMBERS.md"
echo "patch /tmp/module-$N-property.py"
