#!/bin/bash
# Round 12769 (playlists lane) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own
# mkpatch, then land with --prep so a moved base is re-applied once.
#
#   sh scripts/land-12769.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

node scripts/prep-12769.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"

printf '%s\n' 'Round 12769 (playlists): the time left says how many lengths it counted' > /tmp/msg12769
cp /tmp/msg12769 /tmp/title12769
cat > /tmp/body12769 <<'BODY'
Round 12769 (playlists lane): the playlist card's time-left figure promised a remaining time it had not counted.

The card's length line ends with a figure about the unwatched videos - "2 unwatched · ~ 10 min left" - and that figure sums only the unwatched videos whose length the app has learned. The total at the front of the same line qualifies itself with "2/3 lengths known", but that denominator is the whole playlist, watched videos included, so it does not say what the left figure counted: a playlist whose missing length belongs to a watched video prints the qualifier while the left figure is complete, and one whose missing length belongs to an unwatched video prints the same qualifier while the left figure is short.

Measured on the tip, three videos - the first watched at 1 hr, the second unwatched at 10 min, the third unwatched with no learned length: "~ 1 hr 10 min · 2/3 lengths known · 2 unwatched · ~ 10 min left". The rest of that playlist is at least ten minutes and can be hours.

The repair adds the count of what the figure counted, in the words the total already uses, so no Hindi or Gujarati rows are owed: "~ 1 hr 10 min · 2/3 lengths known · 2 unwatched · ~ 10 min left · 1/2 lengths known". When every unwatched length is known the qualifier is not printed, so a fully learned playlist reads exactly as before.

Guard: tests/round12769-the-time-left-says-how-many-lengths-it-counted.browser.cjs. Red on the base on "the time left counts only the unwatched videos whose length the app knows and says nothing about the ones it left out", green with the repair. Lane note: docs/lane-notes/playlists.md.
BODY

python3 scripts/land.py --lane playlists --branch playlists-round12769 --base "$BASE" \
  --message-file /tmp/msg12769 --title-file /tmp/title12769 --body-file /tmp/body12769 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/playlists.md \
    scripts/prep-12769.cjs scripts/land-12769.sh scripts/patch-12769.py \
    tests/round12769-the-time-left-says-how-many-lengths-it-counted.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12769.py \
  --test tests/round12769-the-time-left-says-how-many-lengths-it-counted.browser.cjs \
  --prep "node scripts/prep-12769.cjs '$REPO'" --repo-dir "$REPO" 2>&1 | tail -12
