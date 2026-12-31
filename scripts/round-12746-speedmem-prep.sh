#!/bin/sh
# Round 12746 (core lane): re-apply the Remembered videos speed-memory round onto the base the lock holds, relink, write the
# round's message files if they are not there, and print the plan land.py reads.
#
# The number is the one in this file's own name; every file of the round carries it. A bundle round rewrites index.html and
# renames app-1, so a merge that lands while the lane prepares touches the same two files - this is how the round re-applies
# itself onto whatever base the lock holds.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-speedmem-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard "$BASE" >/dev/null
for f in app-1.*.js; do git cat-file -e "$BASE:$f" 2>/dev/null || { echo "prep: removing stray bundle $f" >&2; rm -f "$f"; }; done
rm -f tests/probe-core-a.browser.cjs tests/probe-core-b.browser.cjs tests/probe-core-c.browser.cjs tests/probe-core-d.browser.cjs
OLDB=$(git ls-tree --name-only "$BASE" | grep '^app-1\.' | head -1)
[ -n "$OLDB" ] || { echo "prep: the base carries no app-1 bundle" >&2; exit 3; }
python3 "scripts/round-$N-speedmem-apply.py" || exit $?
node scripts/vp-relink.cjs "$OLDB" >/dev/null
NEWB=$(ls app-1.*.js)
TEST="tests/round$N-the-remembered-videos-list-holds-the-speed-memory.browser.cjs"
[ -f "$TEST" ] || { echo "prep: the round's test is not in the tree: $TEST" >&2; exit 4; }
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (core lane): the Remembered videos list holds the speed memory, and forgets it" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (core lane): the Remembered videos list holds the speed memory, and forgets it" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
The Remembered videos card says "Every video the app remembers something for - its speed, volume, rotation, picture look,
A-B loop, intro or outro skips - in one list. Play one again, or forget it here." The "Remember this speed" chip keeps a
per-video store of its own, vp-speedmem.v1, and that store was in neither the card's list nor its clear.

Measured on the tip, with vp-speedmem.v1 holding one video and nothing else on the device: the video opened at 1.75x
(setPlaybackRate [1.75] reached the player) and the chip read "Remember this speed: on", while the card held 0 rows, showed
"Nothing remembered yet" and hid "Forget everything". So the card said nothing was remembered while a video still opened at
its saved speed, and no control anywhere forgot that memory.

The store is in the card's KEYS now and its row says "speed" once even when the per-video settings store holds one too. The
card forgets through the module that owns the memory (the shape the lyric times already use), so the running page forgets
with the store - without it the closure keeps its copy, the chip goes on saying "on", and the next speed change writes the
memory back - and an Undo restores it into the page as well as into the store.

Proved by driving it: tests/round$N-the-remembered-videos-list-holds-the-speed-memory.browser.cjs seeds that one store,
loads the video, and asserts the card holds the row that names speed, that Forget everything clears the store and the chip,
and that a reload does not bring the memory back. On the tree before this round it fails by name with the card's rows listed
as [] and "nothing remembered yet" shown.

User-facing: a video you remembered a speed for now appears in Remembered videos, and Forget everything really forgets it -
before, it kept opening at that speed under a card that said nothing was remembered.
BODY
fi
python3 scripts/mkpatch.py "/tmp/module-$N-speedmem.py" "$BASE" index.html "$OLDB" "$NEWB" scripts/bundles.manifest "$TEST" "scripts/round-$N-speedmem-apply.py" "scripts/round-$N-speedmem-prep.sh" docs/lane-notes/core.md docs/lane-notes.md rounds/NUMBERS.md >/dev/null
echo "base $BASE"
echo "files index.html $NEWB scripts/bundles.manifest $TEST scripts/round-$N-speedmem-apply.py scripts/round-$N-speedmem-prep.sh docs/lane-notes/core.md docs/lane-notes.md rounds/NUMBERS.md"
echo "delete $OLDB"
echo "patch /tmp/module-$N-speedmem.py"
