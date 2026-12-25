#!/bin/sh
# Round 12785 (w3-storage): the last two sentences of the 12533/12600 debt are pinned. The prep re-applies the round
# onto the base the tree's own HEAD holds, appends the lane note and the ledger row, and prints the plan land.py reads.
# It does NOT fetch.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-pin-debt-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
BASE="${1:-$(git rev-parse HEAD)}"
git reset --hard "$BASE" >/dev/null
python3 "scripts/round-$N-pin-debt-apply.py" || exit $?
NOTE="docs/lane-notes/w3.md"
if ! grep -q "^## Round $N (w3-storage)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w3-storage): the debt from 12533 is paid off, two sentences it called unpinnable

Round 12600 closed most of the 12533 debt and named two sentences it could not pin: "Extra copies removed:" and
"Favourites removed:" were built from the count at the call, so no toast line carried the sentence and there was nothing
to name. That was true then. Round 11616 gave each of them its own guard on the same line as the sentence, and nothing
in the tree noticed that the reason they were left out had stopped being true - the debt was still written as open while
being closable.

A note that lists work as outstanding is a claim like any other, and it needs the same treatment when the work lands:
round 11616 fixed the sites and nobody struck them off, so for a day this file described a state that had ended. The
lesson is not "keep notes tidy" - it is that the debt list is read by the next lane as current fact, and a stale one costs
exactly what a stale sentence in the app costs.

Both are pinned now. Two things this round paid for, and they are the same lesson from two sides:
- a claim can sit on more than one line, and the panel's copy comes first. The favourites line holds the panel's message
  and the toast in one minified statement, so a pin that takes the first occurrence of the sentence reads the panel's
  copy and calls the toast unguarded. The pin reads the occurrence after the toast opens.
- a pin is not the same guard as the walk. Removing the favourites guard turns the ratchet red through its own walk
  ("new unguarded library toast"), not through the new pin - the pin's job is that a rename or a rewrite of the sentence
  moves a row in this file instead of quietly lowering a total, which is the 12600 rule. Both are worth having and they
  fail for different reasons, which is why the mutation check above is written down rather than assumed.
LANENOTE
fi
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w3-storage): the last two sentences of the toast debt are pinned" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w3-storage): the last two sentences of the toast debt are pinned" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
Round 12600 closed most of the debt round 12533 left in tests/round7433-library-toast-ratchet.test.cjs and named two
sentences it could not pin: "Extra copies removed:" and "Favourites removed:" were built from the count at the call, so no
toast line carried the sentence and there was nothing to name. That was true then. Round 11616 then gave each of them its
own guard on the same line as the sentence, and nothing in the tree noticed that the reason they were left out had stopped
being true - the debt was still written as open while being closable.

Both are pinned now, keyed on the sentence, so a rename or a rewrite moves a row in this file instead of quietly lowering a
total. A claim can sit on more than one line and the panel's copy comes first: the favourites line holds the panel's
message and the toast in one minified statement, so a pin that took the first occurrence of the sentence would read the
panel's copy and call the toast unguarded. The pin reads the occurrence after the toast opens.

Checked rather than assumed: removing the favourites toast's guard turns the ratchet red through its own walk ("new
unguarded library toast(s): 45613"), which is the site check; the new pin is the sentence check and fails when the words
move. They fail for different reasons and both are wanted.

Test-only: no bundle change, no relink, no page load.
BODY
fi
NUMROW="| $N | w3-storage | $(date +%Y-%m-%d) | Round $N (w3-storage): the last two sentences of the toast debt are pinned |"
grep -qF "| $N | w3-storage |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
python3 scripts/mkpatch.py "/tmp/module-$N-pin.py" "$BASE" tests/round7433-library-toast-ratchet.test.cjs "scripts/round-$N-pin-debt-apply.py" "scripts/round-$N-pin-debt-prep.sh" docs/lane-notes/w3.md rounds/NUMBERS.md >/dev/null
echo "base $BASE"
echo "files tests/round7433-library-toast-ratchet.test.cjs scripts/round-$N-pin-debt-apply.py scripts/round-$N-pin-debt-prep.sh docs/lane-notes/w3.md rounds/NUMBERS.md"
echo "patch /tmp/module-$N-pin.py"
