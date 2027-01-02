#!/bin/bash
# Round 12903 (w11) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own mkpatch.
#
#   sh scripts/land-12903.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export VP_NODE_PATH=${VP_NODE_PATH:-/tmp/vp-test-tools/node_modules}

node scripts/prep-12903.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
printf '%s\n' 'Round 12903 (w11): a fresh load of the same video counts as a start' > /tmp/msg12903
cp /tmp/msg12903 /tmp/title12903
cat > /tmp/body12903 <<'BODY'
Round 12903 (w11): a fresh load of the same video counts as a start.

The play counter (round 7539) counts one play per start and not one per resume, and it tells them apart by remembering the
id it counted last: a pause and resume inside one player is the same id, so it does not count, and the player's ended state
clears the mark so a replay counts. A load was neither. loadVideo removes the old iframe and sets a fresh src, so loading
the same video again is a new player and a new start - and the mark survived it. Measured on the base: load A, play it,
load A again, play it again, and vp-stats.v1 stays at A plays 1 while the person has started A twice. That is the same
shape as round 12900's stale pill: a number the app holds and does not say.

The decision, written into the counter's own comment so the next person does not re-derive it: a load is a start, a resume
inside one player is not, and the ended state is not a load and keeps its own clear. The repair is one line where the
player is built - lastPlayId = null - so every path that builds a player (a typed link, a row, a queue advance, an
autoplay) starts a countable play, and no path that only resumes does.

Guard: tests/round12903-a-fresh-load-of-the-same-video-counts-as-a-start.browser.cjs. Three steps: the first load of A
counts 1, a fresh load of A counts 2, and a pause plus resume inside one load of B stays at 1 - so the round proves the
half it changes and the half it must not. Red on the base on the middle step (1 against 2), green with the repair. Lane
note: docs/lane-notes/w11.md.
BODY
python3 scripts/land.py --lane w11 --branch w11/round-12903 --base "$BASE" \
  --message-file /tmp/msg12903 --title-file /tmp/title12903 --body-file /tmp/body12903 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md \
    scripts/prep-12903.cjs scripts/land-12903.sh scripts/patch-12903.py \
    tests/round12903-a-fresh-load-of-the-same-video-counts-as-a-start.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12903.py \
  --test tests/round12903-a-fresh-load-of-the-same-video-counts-as-a-start.browser.cjs \
  --prep "node scripts/prep-12903.cjs '$REPO'" --repo-dir "$REPO" --no-guards --no-watch --with-load 2>&1 | tail -14
