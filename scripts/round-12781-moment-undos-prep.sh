#!/bin/sh
# Round 12781 (w3-storage): the three moment undos ask the write before they claim a restore, and the eye-rest
# watching counter is classified as this-device-only. The prep re-applies the round onto the base the tree's own
# HEAD holds, relinks the bundle, writes the message files if they are not there, appends the lane note and the
# ledger row, and prints the plan land.py reads. It does NOT fetch.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-moment-undos-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
BASE="${1:-$(git rev-parse HEAD)}"
git reset --hard "$BASE" >/dev/null
for f in app-1.*.js; do git cat-file -e "$BASE:$f" 2>/dev/null || { echo "prep: removing stray bundle $f" >&2; rm -f "$f"; }; done
OLDB=$(git ls-tree --name-only "$BASE" | grep '^app-1\.' | head -1)
[ -n "$OLDB" ] || { echo "prep: the base carries no app-1 bundle" >&2; exit 3; }
python3 "scripts/round-$N-moment-undos-apply.py" || exit $?
node scripts/vp-relink.cjs "$OLDB" >/dev/null
NEWB=$(ls app-1.*.js)
TEST="tests/round$N-moment-undos-ask-the-write.test.cjs"
[ -f "$TEST" ] || { echo "prep: the round's test is not in the tree: $TEST" >&2; exit 4; }
NOTE="docs/lane-notes/w3.md"
if ! grep -q "^## Round $N (w3-storage)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w3-storage): three moment undos ask the write

marksSave() has answered since round 7424, and the Undo helper withholds its done message only when
\`libWriteRefused8851\` says the write was refused. Three moment undos called it and threw the answer away: the X on a
moment ("Moment restored"), the moments card's own restore ("Moments restored") and the undo of a timestamp shift
("Moments back in place"). On a full device the moment went back in memory, the device kept the old collection, and the
undo said it was restored.

Round7429 found the third site and stopped at "no result kept" - it was the only one with a toast in the same statement.
The other two were invisible to it because their sentence is the undo helper's done message rather than a \`toast(\` call,
which is the general shape worth remembering: a guard that looks for a sentence looks for the one the app prints itself,
and misses every sentence the app hands to a helper.

Two shapes guard a sentence, and the inline one is not the stronger: an early \`if (ok === false) { flag; return; }\` also
stops the handler before it paints a state the device refused. Round7429 accepts both now, so a site fixed the better way
stops reading as a site that was never fixed.

The same round names \`vp-eyewatch.v1\` in round9487's device-only list: the eye-rest reminder's watching counter is the
break reminder's shape exactly ({sec, at}, dropped after ten minutes away), so it means nothing on another device.
LANENOTE
fi
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w3-storage): the three moment undos ask the write before they claim a restore" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w3-storage): the three moment undos ask the write before they claim a restore" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
marksSave() has answered true or false since round 7424, and the Undo helper withholds its done message only when
libWriteRefused8851 says the write was refused. Three moment undos called it and threw the answer away:

  "Moment restored"        the X on a moment
  "Moments restored"       the moments card's own restore
  "Moments back in place"  the undo of a timestamp shift

On a full device the moment went back in memory, the device kept the old collection, and the undo said it was restored -
the next open showed it where it was.

Round7429 found the third site and stopped at "no result kept": it was the only one with a toast in the same statement. The
other two were invisible to it because their sentence is the undo helper's done message rather than a toast( call, which is
the general shape worth writing down - a guard that looks for a sentence finds the one the app prints itself and misses
every sentence it hands to a helper.

All three keep the write's answer now and set the refused flag when it was refused, so the undo says nothing over a write
the device threw away. round7429 accepts the early-return shape as well as the inline one, because the early return is the
stronger of the two and a site fixed that way should not read as a site nobody fixed.

The same round classifies vp-eyewatch.v1, the eye-rest reminder's watching counter, as this-device-only in round9487: it is
the break reminder's shape exactly ({sec, at}, dropped after ten minutes away), so it means nothing on another device.

Measured on a clean tree at origin/main before the change: round7429 red at "32427: no result kept", round9487 red on
vp-eyewatch.v1, and the round's own test red at "the undo keeps what the write answered: T(\"Moment restored\")". All three
pass on the tree this round produces.

User-facing: pressing Undo on a moment no longer says it was restored when the device refused to store it.
BODY
fi
NUMROW="| $N | w3-storage | $(date +%Y-%m-%d) | Round $N (w3-storage): the three moment undos ask the write before they claim a restore |"
grep -qF "| $N | w3-storage |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
python3 scripts/mkpatch.py "/tmp/module-$N-moment.py" "$BASE" index.html "$OLDB" "$NEWB" scripts/bundles.manifest "$TEST" "scripts/round-$N-moment-undos-apply.py" "scripts/round-$N-moment-undos-prep.sh" tests/round7429-moment-writers-guarded.test.cjs tests/round9487-stores-classified.test.cjs docs/lane-notes/w3.md rounds/NUMBERS.md >/dev/null
echo "base $BASE"
echo "files index.html $NEWB scripts/bundles.manifest $TEST scripts/round-$N-moment-undos-apply.py scripts/round-$N-moment-undos-prep.sh tests/round7429-moment-writers-guarded.test.cjs tests/round9487-stores-classified.test.cjs docs/lane-notes/w3.md rounds/NUMBERS.md"
echo "delete $OLDB"
echo "patch /tmp/module-$N-moment.py"
