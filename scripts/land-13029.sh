#!/bin/bash
# Round 13029 (w2) landing: the queue's Remove duplicates names the pinned copy. Re-apply onto the tree the lock holds, land,
# then read the lock back so a killed call names its own branch. Output to a file, never through tee (a piped landing keeps the
# call alive past land.py's death and leaves the lock). 105 s covers lock, gate, commit and merge on a 115-120 s shell.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=105 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

# The page-load guard and the --test file need playwright. land.py looks in the repo, ~/node_modules, /tmp/pw, /tmp/* and
# NODE_PATH, but a box that keeps it somewhere else aborts in seconds with "playwright is not loadable" and the window is gone.
if [ -z "${VP_NODE_PATH:-}" ]; then
  for d in "$REPO/node_modules" "$HOME/node_modules" /tmp/pw/node_modules /downloads/pw/node_modules /tmp/*/node_modules; do
    if [ -d "$d/playwright" ]; then export VP_NODE_PATH="$d"; break; fi
  done
fi
echo "node modules: ${VP_NODE_PATH:-none found, land.py will search its own list}"

node scripts/prep-13029.cjs "$REPO" > /tmp/prep13029.log 2>&1 || { tail -20 /tmp/prep13029.log; exit 1; }
NEW1=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD1=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE app-1 $OLD1 -> $NEW1"

# Desk rule (17:17): the plan's delete target must be the bundle the base this call actually landed on names, read from HEAD
# rather than trusted from the file the prep was written against. Two rounds tonight renamed the same base bundle, and a plan
# that deletes a name HEAD does not carry is a stale prep - it stops here, before the lock, the gate and the commit.
PLANDEL=$(grep -m1 '^delete ' /tmp/prep13029.log 2>/dev/null | awk '{print $2}')
BASEDEL=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
if [ -n "$PLANDEL" ] && [ "$PLANDEL" != "$BASEDEL" ]; then
  echo "refusing: the prep plans to delete $PLANDEL but HEAD names $BASEDEL"
  exit 1
fi
echo "plan delete: ${PLANDEL:-none} (base names ${BASEDEL:-none})"

printf '%s\n' "Round 13029 (w2): the queue's Remove duplicates names the pinned copy" > /tmp/msg13029
cp /tmp/msg13029 /tmp/title13029
cat > /tmp/body13029 <<'BODY'
The queue's Remove duplicates keeps a pinned copy of a video (round 297's rule: a pinned row survives every clean-up chip) and
counts only the unpinned copies it takes. With two pinned copies of one video in the queue it took nothing, counted 0, and
answered "No duplicates in the queue." - over the two copies sitting on screen.

Measured on the base (5e40c24b), queue of three with the first two rows the same video and both pinned: the chip printed
{"line":"No duplicates in the queue.","notes":[]} and the queue came back unchanged. Nothing was lost; the sentence is the one
thing this card's clean-up chips may not say over rows the person can see.

The repair counts the pinned copies as the chip walks the queue and, when it removed nothing and pinned copies were what it
skipped, says "The only duplicates are pinned - unpin one first." - the sentence this card's other chips already use for a pin
that is the only thing in the way. With no duplicate at all it keeps saying "No duplicates in the queue." The removal, the
qAfter bookkeeping, the toast and the queue write are untouched; the new sentence sits with the dictionary beside the chip, with
its Hindi and Gujarati rows, so it answers cold.

Guard: tests/round13029-the-queue-dedupe-names-the-pinned-copy.browser.cjs. Red on the base at the pinned pair, with the empty
sentence quoted above; green with the repair. Control 1, and the one that matters: a pinned copy and an unpinned copy of one
video still lose the unpinned one, the chip still says "1 duplicate removed", and the pinned copy is the one left - round 297's
rule still holds. Control 2: a queue with no duplicate at all still says "No duplicates in the queue."

One bundle changes (app-1), relinked; index.html and scripts/bundles.manifest follow. Lane note: docs/lane-notes/w2.md.
BODY

python3 scripts/land.py --lane w2 --branch w2/round-13029 --base "$BASE" --with-load --no-watch --contends \
  --message-file /tmp/msg13029 --title-file /tmp/title13029 --body-file /tmp/body13029 \
  --files index.html "$NEW1" scripts/bundles.manifest docs/lane-notes/w2.md \
    scripts/prep-13029.cjs scripts/land-13029.sh scripts/patch-13029.py \
    tests/round13029-the-queue-dedupe-names-the-pinned-copy.browser.cjs \
  --delete "$OLD1" --patch scripts/patch-13029.py \
  --test tests/round13029-the-queue-dedupe-names-the-pinned-copy.browser.cjs \
  --prep "node scripts/prep-13029.cjs '$REPO'" --repo-dir "$REPO" > /tmp/land13029.log 2>&1
STATUS=$?
tail -16 /tmp/land13029.log
echo "land.py exit: $STATUS"
LOCK=$(git ls-remote origin refs/locks/land 2>/dev/null | cut -f1)
if [ -n "${LOCK:-}" ]; then
  echo "lock still held: $LOCK"
  git fetch -q origin "$LOCK" 2>/dev/null && git cat-file -p "$LOCK" 2>/dev/null | head -5
else
  echo "no landing lock held"
fi
exit $STATUS
