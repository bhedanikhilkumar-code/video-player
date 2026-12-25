#!/bin/bash
# Round 12938 (w11) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own mkpatch.
#
#   sh scripts/land-12938.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export VP_NODE_PATH=${VP_NODE_PATH:-/tmp/vp-test-tools/node_modules}

node scripts/prep-12938.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
printf '%s\n' 'Round 12938 (w11): one label for every finder, so each searches the name it shows' > /tmp/msg12938
cp /tmp/msg12938 /tmp/title12938
cat > /tmp/body12938 <<'BODY'
Round 12938 (w11): one label for every finder, so each searches the name it shows.

Four find cards each search one store and show every hit as "name - time text". The name is the video title, or "Video <id>"
when the app has no title for it. Three of the cards matched against something else: the moments finder and the timed-notes
finder against the title alone (repaired one at a time in 12934 and 12935), and the notes finder against the note text alone -
so neither the title nor the id its rows display could find a row. Measured on the base: "chorus" found the note, "Known"
(the title its own row showed) answered "No notes match.", and the video id answered the same.

That is the third place, which is why this is a mechanism rather than another one-line repair. The label and its folded form
live in one helper beside __vpFoldHi now, and all three cards match against it. The global finder (round 388) already
searched this label and is deliberately untouched: a round that touches a working surface to make it consistent is the kind
of tidying that breaks things.

The proof is one guard for the three cards rather than three: each card is asked the words it holds, the title a row shows,
and the id a row shows when the title is unknown. A fourth card added later inherits the rule or fails this test.

Guard: tests/round12938-one-label-for-every-finder.browser.cjs. Red on the base on the notes card's title search, green with
the mechanism. Lane note: docs/lane-notes/w11.md.
BODY
python3 scripts/land.py --lane w11 --branch w11/round-12938 --base "$BASE" \
  --message-file /tmp/msg12938 --title-file /tmp/title12938 --body-file /tmp/body12938 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md \
    scripts/prep-12938.cjs scripts/land-12938.sh scripts/patch-12938.py \
    tests/round12938-one-label-for-every-finder.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12938.py \
  --test tests/round12938-one-label-for-every-finder.browser.cjs \
  --prep "node scripts/prep-12938.cjs '$REPO'" --repo-dir "$REPO" --no-guards --no-watch --with-load 2>&1 | tail -14
