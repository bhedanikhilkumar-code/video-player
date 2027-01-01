#!/bin/bash
# Round 12942 (w11) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own mkpatch.
#
#   sh scripts/land-12942.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export VP_NODE_PATH=${VP_NODE_PATH:-/tmp/vp-test-tools/node_modules}

node scripts/prep-12942.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
printf '%s\n' 'Round 12942 (w11): a note longer than the limit is kept, not silently cut' > /tmp/msg12942
cp /tmp/msg12942 /tmp/title12942
cat > /tmp/body12942 <<'BODY'
Round 12942 (w11): a note longer than the limit is kept, not silently cut.

The note box holds 600 characters (its own maxlength), so a person cannot type past the limit. A note longer than that can
still reach the box: a restored backup, or a note written before the limit existed. The box showed it in full and the counter
said "901 / 600", but every save cut it to 600 - so one more keystroke silently dropped the tail under a "Note saved" line.
Measured on the base: a 900-character note, one character typed, the store holding 600.

The box is the limit now; what it holds is what is saved. The guard drives the long note and an ordinary ten-character note,
so the repair cannot be "save everything always" at the cost of the normal case.

This came out of driving the notes card's controls, which were otherwise clean: the box, Copy, Clear with Undo, the current
time chip (its tag matched the visible clock exactly) and the counter all read what they should, and the Clear Undo put the
note back in both the box and the store.

Guard: tests/round12942-a-note-longer-than-the-limit-is-kept.browser.cjs. Red on the base on the edited long note (600 in the
store where 901 were on screen), green with the repair. Lane note: docs/lane-notes/w11.md, which also carries the line about
12938's three refusals being the script working rather than lost rounds.
BODY
python3 scripts/land.py --lane w11 --branch w11/round-12942 --base "$BASE" \
  --message-file /tmp/msg12942 --title-file /tmp/title12942 --body-file /tmp/body12942 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md \
    scripts/prep-12942.cjs scripts/land-12942.sh scripts/patch-12942.py \
    tests/round12942-a-note-longer-than-the-limit-is-kept.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12942.py \
  --test tests/round12942-a-note-longer-than-the-limit-is-kept.browser.cjs \
  --prep "node scripts/prep-12942.cjs '$REPO'" --repo-dir "$REPO" --no-guards --no-watch --with-load 2>&1 | tail -14
