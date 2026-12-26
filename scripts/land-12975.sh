#!/bin/bash
# Round 12975 (w11) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own mkpatch.
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export VP_NODE_PATH=${VP_NODE_PATH:-/tmp/vp-test-tools/node_modules}
node scripts/prep-12975.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
printf '%s\n' 'Round 12975 (w11): the folder card offers the language-suffixed file it counts' > /tmp/msg12975
cp /tmp/msg12975 /tmp/title12975
cat > /tmp/body12975 <<'BODY'
Round 12975 (w11): the folder card offers the language-suffixed file it counts.

Measured on the base with film.mp4 open and both film.srt and film.en.srt picked: "Subtitle files in this session: 2",
status "Matched subtitle film.srt", and one chip - film.srt, the file that had just loaded by itself. The second file was
counted and never offered, so the count and the offer described different sets, and the card's own hint ("Language-suffixed
versions are offered, not guessed") was false for exactly the case it names.

The exact match still loads itself; the suffixed files for the same video are offered beside it as chips, so the two
statements about the batch agree. A video with only a suffixed file is unchanged - it is the offer.

Guard: tests/round12975-the-folder-card-offers-the-file-it-counts.browser.cjs. Lane note: docs/lane-notes/w11.md.
BODY
python3 scripts/land.py --lane w11 --branch w11/round-12975 --base "$BASE" \
  --message-file /tmp/msg12975 --title-file /tmp/title12975 --body-file /tmp/body12975 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md \
    scripts/prep-12975.cjs scripts/land-12975.sh scripts/patch-12975.py \
    tests/round12975-the-folder-card-offers-the-file-it-counts.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12975.py \
  --test tests/round12975-the-folder-card-offers-the-file-it-counts.browser.cjs \
  --prep "node scripts/prep-12975.cjs '$REPO'" --repo-dir "$REPO" --no-guards --no-watch --with-load 2>&1 | tail -8
