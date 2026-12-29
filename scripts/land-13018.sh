#!/bin/bash
# Round 13018 (w2) landing: the history Clear watched names the pin, not an empty list.
# Re-apply onto the tree the lock holds, land, then read the lock back so a killed call names its own branch.
# Output to a file, never through tee (a piped landing keeps the call alive past land.py's death and leaves the lock).
# VP_CALL_BUDGET=105 covers the lock wait, gate, commit and merge on a shell that caps one call at 115-120 s.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=105 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

node scripts/prep-13018.cjs "$REPO" > /tmp/prep13018.log 2>&1 || { tail -20 /tmp/prep13018.log; exit 1; }
NEW1=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD1=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE app-1 $OLD1 -> $NEW1"

printf '%s\n' 'Round 13018 (w2): the history Clear watched names the pin, not an empty list' > /tmp/msg13018
cp /tmp/msg13018 /tmp/title13018
cat > /tmp/body13018 <<'BODY'
Every tidy-up chip in Recently watched that skips a kept (pinned) row already says so when the pin is the only thing in the
way: Clear history answers "Every row in history is pinned - unpin one first.", Remove older "Every old row is pinned - unpin
one first.", Clear this day "That day only has kept rows - unpin them first.", Remove quick opens "The quick opens are all
pinned - unpin them first." Clear watched was the one that did not. It keeps the pinned finished rows, counts only the unpinned
ones, and on a count of zero said "No finished videos in history." while two finished rows sat in the list, both kept.

Measured on the tree before this round, 390x844, a history of two finished rows both kept: the chip answered "No finished
videos in history." and both rows were still there. With one unkept finished row and one kept one it still says "1 finished
video removed from history" and leaves the kept row, which the repair must not change.

The repair counts the kept finished rows before it answers and says the sentence its siblings say: "Every finished row is
pinned - unpin one first.", with its Hindi and Gujarati rows beside the old key in the wording the siblings use.

Guard: tests/round13018-the-history-clear-names-the-pin.browser.cjs. Red on the base on "the chip does not say there is no
finished video while two finished rows sit in the list", green with the repair. Controls: the real removal still says "1
finished video removed from history" and leaves only the kept row; a history with nothing finished still says "No finished
videos in history.".

One new T() key with both language rows. Only app-1 changes. Lane note: docs/lane-notes/w2.md.
BODY

python3 scripts/land.py --lane w2 --branch w2/round-13018 --base "$BASE" --no-watch --contends \
  --message-file /tmp/msg13018 --title-file /tmp/title13018 --body-file /tmp/body13018 \
  --files index.html "$NEW1" scripts/bundles.manifest docs/lane-notes/w2.md \
    scripts/prep-13018.cjs scripts/land-13018.sh scripts/patch-13018.py \
    tests/round13018-the-history-clear-names-the-pin.browser.cjs \
  --delete "$OLD1" --patch scripts/patch-13018.py \
  --test tests/round13018-the-history-clear-names-the-pin.browser.cjs \
  --prep "node scripts/prep-13018.cjs '$REPO'" --repo-dir "$REPO" > /tmp/land13018.log 2>&1
STATUS=$?
tail -16 /tmp/land13018.log
echo "land.py exit: $STATUS"
LOCK=$(git ls-remote origin refs/locks/land 2>/dev/null | cut -f1)
if [ -n "${LOCK:-}" ]; then
  echo "lock still held: $LOCK"
  git fetch -q origin "$LOCK" 2>/dev/null && git cat-file -p "$LOCK" 2>/dev/null | head -5
else
  echo "no landing lock held"
fi
exit $STATUS
