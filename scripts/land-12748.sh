#!/bin/bash
# Round 12748 (queue lane) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own
# mkpatch (so the gate can attribute the removed lines), then land with --prep so a moved base is re-applied once.
#
#   sh scripts/land-12748.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
#
# Needs, in the sandbox that runs it: a node_modules directory holding playwright and acorn (land.py searches
# /tmp/*/node_modules, or set VP_NODE_PATH), and the repo token at the path land.py reads. The author address is set
# here because the gate refuses a commit that would record anyone but the repository owner.
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=100
export VP_LAND_REEXEC=1
export PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

node scripts/prep-12748.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"

printf '%s\n' 'Round 12748 (queue): the queue keeps its reorder controls after a removal' > /tmp/msg12748
cp /tmp/msg12748 /tmp/title12748
cat > /tmp/body12748 <<'BODY'
Round 12748 (queue lane): removing the playing row took its remaining time off the queue's "ends ~" clock.

The queue's line sums the rows it holds and takes off the part of the playing video already watched - but only while
that video's row is still in the queue. Remove the row and the video plays on while the total stops counting it, so
"ends ~" jumps earlier by exactly the time the video still has to run, while the rows below keep their "starts ~" tags,
which do include it. Measured on the tip, three ten-minute rows, the first playing with a minute left, its row removed:
"2 videos in queue · about 20 min · ends ~12:07 PM" while its own last row was tagged "~11:58 AM" and runs ten minutes.

The repair is one branch in updateQueueTime next to the subtraction it already does: when the playing video's row is not
in the queue, count what is left of it (infoCache first, then the history row's learned length), the same two sources
paintQueueStarts uses for the tags.

Guard: tests/round12748-the-queue-ends-after-its-last-row-starts.browser.cjs. It reads two numbers off the same screen -
the last remaining row's "starts ~" tag and the queue's "ends ~" clock - and requires the end to be at least that row's
start plus its ten minutes, so it cannot drift with the player's reported time. Red on the base on that comparison,
green with the repair; disabling the new branch reddens it again.

No new T() keys, so no Hindi or Gujarati rows are owed. Lane note: docs/lane-notes/queue.md.
BODY

python3 scripts/land.py --lane queue --branch queue/round-12748 --base "$BASE" --with-load --no-watch \
  --message-file /tmp/msg12748 --title-file /tmp/title12748 --body-file /tmp/body12748 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/queue.md \
    scripts/prep-12748.cjs scripts/land-12748.sh scripts/patch-12748.py \
    tests/round12748-the-queue-ends-after-its-last-row-starts.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12748.py \
  --test tests/round12748-the-queue-ends-after-its-last-row-starts.browser.cjs \
  --prep "node scripts/prep-12748.cjs '$REPO'" --repo-dir "$REPO" 2>&1 | tail -12
