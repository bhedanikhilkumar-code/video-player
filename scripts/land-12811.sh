#!/bin/bash
# Round 12811 (playlists lane) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own
# mkpatch, then land with --prep so a moved base is re-applied once.
#
#   sh scripts/land-12811.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

node scripts/prep-12811.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"

printf '%s\n' 'Round 12811 (playlists): the circuit loop picker keeps the loop it names' > /tmp/msg12811
cp /tmp/msg12811 /tmp/title12811
cat > /tmp/body12811 <<'BODY'
Round 12811 (playlists lane): the Practice circuit's loop picker named one loop and would add another.

The picker carried each loop's position in the video's saved-loop list: the options were String(i), the previous choice was restored as that index, and Add loop resolved it with (practiceLoops[curId] || [])[Number(picker.value)]. The list is persisted under vp-practice-loops.v1 and another tab's save replaces it, so it can change under the open card.

Measured on the tip: two loops - First (0:01-0:05) and Second (0:10-0:20). Open the Practice circuit card, pick Second, and another tab saves the same two in the reverse order. The card repaints and the picker names First: a press on Add loop would put the wrong range in the circuit.

The repair keys the option to the loop itself - its name and its range - rather than its position or its name alone. A loop is a range, so a name is only as stable as whatever wrote it and two loops can share one; the range makes the identity. A loop that no longer exists leaves the picker on its placeholder instead of pointing at whatever took its place. No new T() keys.

This is the fourth and last site of the positional-selection shape in this lane; the note carries the count and says which look-alikes were left out and why.

Guard: tests/round12811-the-circuit-loop-picker-keeps-the-loop-it-names.browser.cjs. Red on the base on "the picker still names the loop that was chosen: it names First", green with the repair. Lane note: docs/lane-notes/playlists.md.

BODY

python3 scripts/land.py --lane playlists --branch playlists-round12811 --base "$BASE" \
  --message-file /tmp/msg12811 --title-file /tmp/title12811 --body-file /tmp/body12811 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/playlists.md \
    scripts/prep-12811.cjs scripts/land-12811.sh scripts/patch-12811.py \
    tests/round12811-the-circuit-loop-picker-keeps-the-loop-it-names.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12811.py \
  --test tests/round12811-the-circuit-loop-picker-keeps-the-loop-it-names.browser.cjs \
  --prep "node scripts/prep-12811.cjs '$REPO'" --repo-dir "$REPO" 2>&1 | tail -12
