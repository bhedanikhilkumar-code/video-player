#!/bin/bash
# Round 12963 (w11) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own mkpatch.
#
#   sh scripts/land-12963.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export VP_NODE_PATH=${VP_NODE_PATH:-/tmp/vp-test-tools/node_modules}

node scripts/prep-12963.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-5\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-5\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
printf '%s\n' 'Round 12963 (w11): the own subtitle row counts a line whose timing cannot be read' > /tmp/msg12963
cp /tmp/msg12963 /tmp/title12963
cat > /tmp/body12963 <<'BODY'
Round 12963 (w11): the own subtitle row counts a line whose timing cannot be read.

The question left open was whether the two lines were dropped or absorbed as caption text. They are dropped, and worse than
silently: not counted at all. The parser splits the file into blocks; a block with no "-->" is counted (no timing, or a
broken single arrow since 9683); a block whose arrow line carries a time tsec cannot read has a "-->" so the no-timing
branch steps over it, and the line then returned without recording anything. The block goes whole, text included, so
nothing was absorbed into a neighbouring cue either. Round 5901's rule does not reach this case - that rule is about a line
with no arrow being caption text, and these lines have an arrow with an unreadable time, which is a lost caption.

Measured on the base: a five-line .srt with two such lines read "Subtitles loaded: bad.srt (3 lines)" and said nothing
about the two. The <track> row has named the same file since round 12950. The count goes into the counter that already
exists here for the single-arrow case, so the sentence, its plural form and both translations are ones this row already
had - nothing new is translated, and the two rows now say the same thing about the same file. A clean file earns no such
sentence, which the guard also asserts.

Guard: tests/round12963-the-own-subtitle-row-counts-a-timing-it-cannot-read.browser.cjs. Lane note: docs/lane-notes/w11.md.
BODY
python3 scripts/land.py --lane w11 --branch w11/round-12963 --base "$BASE" \
  --message-file /tmp/msg12963 --title-file /tmp/title12963 --body-file /tmp/body12963 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md \
    scripts/prep-12963.cjs scripts/land-12963.sh scripts/patch-12963.py \
    tests/round12963-the-own-subtitle-row-counts-a-timing-it-cannot-read.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12963.py \
  --test tests/round12963-the-own-subtitle-row-counts-a-timing-it-cannot-read.browser.cjs \
  --prep "node scripts/prep-12963.cjs '$REPO'" --repo-dir "$REPO" --no-guards --no-watch --with-load "$@" 2>&1 | tail -8
