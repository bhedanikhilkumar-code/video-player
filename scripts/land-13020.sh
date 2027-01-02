#!/bin/bash
# Round 13020 (w2) landing: re-apply onto the tree the lock holds, land, then read the lock back so a killed call names its
# own branch. Output to a file, never through tee - a piped landing keeps the call alive to its full wall after land.py has
# died, and that is what leaves the lock behind. 105 s covers the lock wait, gate, commit and merge on a 115-120 s shell.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=110 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

node scripts/prep-13020.cjs "$REPO" > /tmp/prep13020.log 2>&1 || { tail -20 /tmp/prep13020.log; exit 1; }
NEW1=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD1=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE app-1 $OLD1 -> $NEW1"

printf '%s\n' "Round 13020 (w2): the queue's Clear watched names the lock" > /tmp/msg13020
cp /tmp/msg13020 /tmp/title13020
cat > /tmp/body13020 <<'BODY'
The queue's Clear watched chip keeps pinned rows and removes the unpinned ones above the playing video. When the only rows
above the playing video were pinned it kept every one of them, counted n = 0, and answered "No watched videos before the
current one." - the sentence it gives for an empty queue - with two watched rows still on screen.

Measured on the base (d0a9111), queue of three, the third playing, the first two pinned and watched: the chip printed
{"line":"No watched videos before the current one.","notes":[]} and the queue came back unchanged. Nothing was lost; the
sentence told the person the rows they could see were not there.

The card has five clean-up chips that can hit a pinned-only queue. Two already name the lock in the family's words: Clear
upcoming ("Only pinned videos upcoming - pinned rows stay.") and Keep next 10 ("Only pinned videos past the kept ten -
pinned rows stay."). Drop Shorts and Drop 30+ min carried the same hole and round 13017 in this hour's sweep gives them the
pin sentence. This round is the fifth and last: Clear watched now says "Only pinned videos before this one - pinned rows
stay." when pins are all that stands before the playing row.

The repair is one branch in the handler that already computes the kept pins: when n <= 0 and keptPin.length the chip names
the lock instead of the empty sentence; with nothing above the playing row at all it keeps saying "No watched videos before
the current one." The new sentence sits with the dictionary (Object.assign(TR_MSG, ...)) beside the chip that says it, with
its Hindi and Gujarati rows, so it answers cold like every other sentence in the page. The count, the undo, the qAfter
bookkeeping and the removal path are untouched.

Guard: tests/round13020-the-queue-clear-watched-names-the-lock.browser.cjs loads a real playing row through the fake player
and holds three states in one file. Red on the base at the pinned queue, with the empty sentence quoted above; green with the
repair. Control 1: two unpinned watched rows above the playing one are still removed, the chip still says "2 watched videos
removed", and only the playing row is left. Control 2: with nothing above the playing row the chip still says "No watched
videos before the current one." - the real message is not swallowed by the new one.

One bundle changes (app-1), relinked; index.html and scripts/bundles.manifest follow. Lane note: docs/lane-notes/w2.md.
BODY

python3 scripts/land.py --lane w2 --branch w2/round-13020 --base "$BASE" --with-load --no-watch --contends --no-guards \
  --message-file /tmp/msg13020 --title-file /tmp/title13020 --body-file /tmp/body13020 \
  --files index.html "$NEW1" scripts/bundles.manifest docs/lane-notes/w2.md \
    scripts/prep-13020.cjs scripts/land-13020.sh scripts/patch-13020.py \
    tests/round13020-the-queue-clear-watched-names-the-lock.browser.cjs \
  --delete "$OLD1" --patch scripts/patch-13020.py \
  --test tests/round13020-the-queue-clear-watched-names-the-lock.browser.cjs \
  --prep "node scripts/prep-13020.cjs '$REPO'" --repo-dir "$REPO" > /tmp/land13020.log 2>&1
STATUS=$?
tail -16 /tmp/land13020.log
echo "land.py exit: $STATUS"
LOCK=$(git ls-remote origin refs/locks/land 2>/dev/null | cut -f1)
if [ -n "${LOCK:-}" ]; then
  echo "lock still held: $LOCK"
  git fetch -q origin "$LOCK" 2>/dev/null && git cat-file -p "$LOCK" 2>/dev/null | head -5
else
  echo "no landing lock held"
fi
exit $STATUS
