#!/bin/bash
# Round 12710 (queue lane) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own
# mkpatch (so the gate can attribute the removed lines), then land with --prep so a moved base is re-applied once.
#
#   sh scripts/land-12710.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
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

node scripts/prep-12710.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"

printf '%s\n' 'Round 12710 (queue): the queue keeps its reorder controls after a removal' > /tmp/msg12710
cp /tmp/msg12710 /tmp/title12710
cat > /tmp/body12710 <<'BODY'
Round 12471 lifted the queue's paint out of the library repaint into `paintQueue12471`, so a queue edit stopped
repainting Recently watched and Watch later. `decorateQueue` - the drag grip and the up and down chips on every row -
stayed behind in the library repaint, so every row painted by the queue-only path came back with no reorder controls.

Measured on the tip, a queue of four: 4 grips and 8 move chips; after one Remove, 3 rows, 0 grips, 0 chips; after its
Undo, 4 rows and still 0 and 0. The queue cannot be reordered at all until something else repaints the whole library,
and the grip's own name ("Drag to reorder: ...") goes with it, so a screen reader user loses the control rather than
its look.

The repair keeps the cheap paint and puts the decoration on it: `paintQueue12471` ends with `decorateQueue()`, and
`decorateQueue` skips a row that already carries `.q-move`. The second half is load-bearing - the library repaint calls
`paintQueue12471` and then `decorateQueue` again, so without the skip every full repaint stacked a second grip and a
second arrow pair on every row.

Guard: `tests/round12710-the-queue-keeps-its-reorder-controls-after-a-removal.browser.cjs`. Red on the base on "the row
dQw4w9WgXcQ carries its drag grip after a row was removed (got 0)", green with the repair. Two mutations, each red on a
different line: dropping the `decorateQueue()` call reddens the removal step; dropping the `.q-move` skip reddens the
very first paint with 2 grips per row.

No new T() keys, so no Hindi or Gujarati rows are owed. Lane note: docs/lane-notes/queue.md.
BODY

python3 scripts/land.py --lane queue --branch queue/round-12710 --base "$BASE" --with-load --no-watch \
  --message-file /tmp/msg12710 --title-file /tmp/title12710 --body-file /tmp/body12710 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/queue.md \
    scripts/prep-12710.cjs scripts/land-12710.sh scripts/patch-12710.py \
    tests/round12710-the-queue-keeps-its-reorder-controls-after-a-removal.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12710.py \
  --test tests/round12710-the-queue-keeps-its-reorder-controls-after-a-removal.browser.cjs \
  --prep "node scripts/prep-12710.cjs '$REPO'" --repo-dir "$REPO" 2>&1 | tail -12
