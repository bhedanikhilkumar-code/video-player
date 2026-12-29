#!/bin/bash
# Round 12834 (playlists lane) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own
# mkpatch, then land with --prep so a moved base is re-applied once.
#
#   sh scripts/land-12834.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

node scripts/prep-12834.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"

printf '%s\n' 'Round 12834 (playlists): the queue row does not announce a move the store refused' > /tmp/msg12834
cp /tmp/msg12834 /tmp/title12834
cat > /tmp/body12834 <<'BODY'
Round 12834 (queue lane): two of the queue row's three write paths announced a move the store had refused.

The row's own Remove chip checks saveLib()'s answer and withholds its toast when the write is refused (round 12803) - that is the shape the other two should have had. The Move up/down chips (moveQueued) and the drag reorder (onUp) called saveLib() and went on to announce the move: "Moved down: <name> - Video n of t" on the queue's status line, and "Queue order updated." from the drag.

The status line is not a toast: a toast goes away, a status line stays, describing a queue the app is not in, next to a list that visibly contradicts it. And saveLib already answers a refusal - since round 9445 it restores every list from what the store holds and says the one refusal sentence - so the success sentence was a second, false answer on top of the true one.

Measured on the tip, with the store simulated as refusing: the store still held [One, Two, Three] while the chips' line read "Moved down: One - Video 2 of 3" and the drag's line read "Queue order updated." - two false announcements over a store that never changed. Both paths were the announced-write bug, not a repaint bug: nothing moved in the store and both said it did.

The instrument is a stub, and the guard's header says so: it makes Storage.prototype.setItem throw for the library key, which is how a blocked, private-mode or revoked store behaves. A store filled to the byte is not a refusal for these writes - a same-size replacement frees its own space, and the row's Remove still succeeded on a full store - so filling it measured nothing.

The drag is measured this time. The grip's pointer listeners are on the grip itself (with setPointerCapture), so the guard dispatches pointerdown, pointermove and pointerup on the grip. It runs that drag first with a healthy store as a control and asserts the row actually moved ([One, Two, Three] -> [Two, One, Three]), so a grip that cannot move anything cannot pass by saying nothing; then it stubs the store and drags again.

The repair reads saveLib()'s answer in both paths and returns before the success sentence; the refusal is already said once by saveLib. No new T() keys and no second phrasing for the same failure.

Guard: tests/round12834-the-queue-row-does-not-announce-a-refused-move.browser.cjs. Red on the base (rc=1, "a refused move does not say the row moved: the line reads \"Moved down: One - Video 2 of 3\""), green with the repair. Lane note: docs/lane-notes/queue.md.

BODY

python3 scripts/land.py --lane queue --branch queue/round-12834 --base "$BASE" \
  --message-file /tmp/msg12834 --title-file /tmp/title12834 --body-file /tmp/body12834 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/queue.md \
    scripts/prep-12834.cjs scripts/land-12834.sh scripts/patch-12834.py \
    tests/round12834-the-queue-row-does-not-announce-a-refused-move.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12834.py \
  --test tests/round12834-the-queue-row-does-not-announce-a-refused-move.browser.cjs \
  --prep "node scripts/prep-12834.cjs '$REPO'" --repo-dir "$REPO" 2>&1 | tail -12
