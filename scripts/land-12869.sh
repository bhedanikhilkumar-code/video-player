#!/bin/bash
# Round 12869 (queue lane) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own mkpatch.
#
#   sh scripts/land-12869.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

node scripts/prep-12869.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
printf '%s\n' 'Round 12869 (queue): the up-next strip follows Repeat queue when it is switched on' > /tmp/msg12869
cp /tmp/msg12869 /tmp/title12869
cat > /tmp/body12869 <<'BODY'
Round 12869 (queue lane): the up-next strip did not follow Repeat queue when it was switched on at the last row.

The strip ("Plays after this:") rebuilds from a MutationObserver watching childList on the queue list, so it follows every add, remove and reorder. A queue mode is not a node. Round 12773 gave the strip the wrap rule - with Repeat on at the last row the first rows follow - but that rule only ran when the strip rebuilt, and switching Repeat on moves nothing in the list. Same state, two routes, two answers: seeded with Repeat on at load the strip reads One, Two, Three at the last row; switched on live it reads nothing.

Measured on the base: queue of three, last row playing, Repeat off - strip hidden, which is the truth there. Press Repeat queue: vp-queue-modes.v1 reads repeat true and the strip is still hidden. Seeded with Repeat on, the same position reads One, Two, Three.

The repair publishes the strip's own debounced rebuild (window.__vpUpNext3Refresh) and calls it from the queue-mode switch beside renderQueueModeMsg(). Shuffle takes the same call for the same reason; the bag is random, so this half is argued and not guarded. A guard would have to read the app's own shuffle state to say what the strip should show, and this round does not reach for that. Shuffle changes which rows are next without moving a node, so it takes the same call.

Guard: tests/round12869-the-strip-follows-repeat-queue-when-it-is-switched-on.browser.cjs. Three steps: Repeat off at the last row the strip hides, switched on it names One, Two, Three, switched off again it hides. Red on the base on the middle step, green with the repair. Lane note: docs/lane-notes/queue.md.

BODY
python3 scripts/land.py --lane queue --branch queue/round-12869 --base "$BASE" \
  --message-file /tmp/msg12869 --title-file /tmp/title12869 --body-file /tmp/body12869 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/queue.md \
    scripts/prep-12869.cjs scripts/land-12869.sh scripts/patch-12869.py \
    tests/round12869-the-strip-follows-repeat-queue-when-it-is-switched-on.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12869.py \
  --test tests/round12869-the-strip-follows-repeat-queue-when-it-is-switched-on.browser.cjs \
  --prep "node scripts/prep-12869.cjs '$REPO'" --repo-dir "$REPO" 2>&1 | tail -12
