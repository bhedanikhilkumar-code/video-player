#!/bin/bash
# Round 12935 (w11) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own mkpatch.
#
#   sh scripts/land-12935.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export VP_NODE_PATH=${VP_NODE_PATH:-/tmp/vp-test-tools/node_modules}

node scripts/prep-12935.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
printf '%s\n' 'Round 12935 (w11): the timed-notes finder searches the name it shows' > /tmp/msg12935
cp /tmp/msg12935 /tmp/title12935
cat > /tmp/body12935 <<'BODY'
Round 12935 (w11): the timed-notes finder searches the name it shows.

The twin of round 12934. "Find in all timed notes" searched each note's text and the video's title, while its own rows show
titleFor or "Video <id>" - so for a video the app has no title for, typing the name the row displayed answered "No timed
notes match." Measured on the base: a timed note saved for a video with no title, the row reading "Video zzz111yyy22 - 0:07
bridge line", and that id finding nothing.

Both finders use the label they show now, which is what the global finder has always done - this was never a new convention,
just two places that missed the one the app already had. With 12934 this is two finders repaired and the global finder needed
nothing; if a third surface turns up with the title-only line, that is the point to stop and make one shared label function,
and the lane note says so.

Guard: tests/round12935-the-timed-notes-finder-searches-the-name-it-shows.browser.cjs. Text, title and id all find; a real
miss still misses. Red on the base on the id search, green with the repair. Lane note: docs/lane-notes/w11.md.
BODY
python3 scripts/land.py --lane w11 --branch w11/round-12935 --base "$BASE" \
  --message-file /tmp/msg12935 --title-file /tmp/title12935 --body-file /tmp/body12935 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md \
    scripts/prep-12935.cjs scripts/land-12935.sh scripts/patch-12935.py \
    tests/round12935-the-timed-notes-finder-searches-the-name-it-shows.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12935.py \
  --test tests/round12935-the-timed-notes-finder-searches-the-name-it-shows.browser.cjs \
  --prep "node scripts/prep-12935.cjs '$REPO'" --repo-dir "$REPO" --no-guards --no-watch --with-load 2>&1 | tail -14
