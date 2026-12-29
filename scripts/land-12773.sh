#!/bin/bash
# Round 12773 (queue lane) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own
# mkpatch (so the gate can attribute the removed lines), then land with --prep so a moved base is re-applied once.
#
#   sh scripts/land-12773.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
#
# Needs, in the sandbox that runs it: a node_modules directory holding playwright and acorn (land.py searches
# /tmp/*/node_modules, or set VP_NODE_PATH), and the repo token at the path land.py reads. The author address is set
# here because the gate refuses a commit that would record anyone but the repository owner.
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

node scripts/prep-12773.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"

printf '%s\n' 'Round 12773 (queue): the strip wraps when Repeat queue is on' > /tmp/msg12773
cp /tmp/msg12773 /tmp/title12773
cat > /tmp/body12773 <<'BODY'
Round 12773 (queue lane): with Repeat queue on, the up-next strip said nothing followed while the up-next countdown
bar on the same screen named the first row and then played it.

The strip ("Plays after this:") slices the queue from the row after the playing one and hides itself when the slice is
empty. The bar names the row the queue will actually play, through upnextPeek(), which wraps to the first row when
Repeat is on - the same rule playNext applies. Measured on the tip, queue of four, last row playing, Repeat on: strip
hidden, bar "Next in 4s: Video A", then Video A playing and the strip back to B, C, D. With Repeat off both are hidden
and the page says the queue finished, which is true; with one row queued and Repeat on the bar names that same video,
which is what comes back.

The repair gives the strip the same wrap: when the slice would be empty and Repeat queue is on, take the first three
rows from the top. Shuffle and Repeat off are untouched.

Guard: tests/round12773-the-strip-wraps-when-repeat-queue-is-on.browser.cjs. Red on the base on "so the strip is not
empty: the strip names nothing while the bar says 'Next in 4s: Video A'", green with the repair; its last two cases hold
the states the repair must not change. Mutation: dropping the wrap branch reddens the first case.

No new T() keys, so no Hindi or Gujarati rows are owed. Lane note: docs/lane-notes/queue.md.
BODY

python3 scripts/land.py --branch queue/round-12773 --base "$BASE" \
  --message-file /tmp/msg12773 --title-file /tmp/title12773 --body-file /tmp/body12773 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/queue.md \
    scripts/prep-12773.cjs scripts/land-12773.sh scripts/patch-12773.py \
    tests/round12773-the-strip-wraps-when-repeat-queue-is-on.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12773.py \
  --test tests/round12773-the-strip-wraps-when-repeat-queue-is-on.browser.cjs \
  --prep "node scripts/prep-12773.cjs '$REPO'" --repo-dir "$REPO" 2>&1 | tail -12
