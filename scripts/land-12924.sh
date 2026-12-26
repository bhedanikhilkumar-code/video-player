#!/bin/bash
# Round 12924 (w11) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own mkpatch.
#
#   sh scripts/land-12924.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export VP_NODE_PATH=${VP_NODE_PATH:-/tmp/vp-test-tools/node_modules}

node scripts/prep-12924.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
printf '%s\n' 'Round 12924 (w11): the chapters paste counts the times it already had' > /tmp/msg12924
cp /tmp/msg12924 /tmp/title12924
cat > /tmp/body12924 <<'BODY'
Round 12924 (w11): the chapters paste counts the times it already had.

The "Add chapters from a typed list" box reports what it did in one line: how many moments it added, then how many it
skipped and why - past the end of the video (round 12858) or the 30-moment cap. A line whose time the list already held was
dropped with no count at all, so pasting the same chapter list twice answered "No new times found - write lines like 1:23
Chorus.": the times were found and read, and the box asked for the lines the person had just written. Round 12831 fixed
exactly this sentence for times past the end of the video; this is its twin, found by driving the box rather than reading it.

Measured on the base: three lines add three moments; the same three again answer the format hint with the store still at
three; one repeat and one new moment answer "Added 1 moment." with the repeat unmentioned; prose still gets the format hint,
which is right because those lines really did not parse.

The repeat is counted now and named in the app's own skip shape: "3 skipped: already in the list." with a new Hindi and
Gujarati row written in the words the two existing skip rows use. A paste that adds nothing but repeats says "No new
moments were added." plus that count, so the format hint is left to the lines that did not parse at all.

Guard: tests/round12924-the-chapters-paste-counts-the-times-it-already-had.browser.cjs. Four readings in English - clean
paste, the same paste again, one repeat with one new moment, and prose - plus the same repeat sentence rendered in Hindi,
because that row is new copy. Red on the base on the second reading, green with the repair. Lane note: docs/lane-notes/w11.md.
BODY
python3 scripts/land.py --lane w11 --branch w11/round-12924 --base "$BASE" \
  --message-file /tmp/msg12924 --title-file /tmp/title12924 --body-file /tmp/body12924 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md \
    scripts/prep-12924.cjs scripts/land-12924.sh scripts/patch-12924.py \
    tests/round12924-the-chapters-paste-counts-the-times-it-already-had.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12924.py \
  --test tests/round12924-the-chapters-paste-counts-the-times-it-already-had.browser.cjs \
  --prep "node scripts/prep-12924.cjs '$REPO'" --repo-dir "$REPO" --no-guards --no-watch --with-load 2>&1 | tail -14
