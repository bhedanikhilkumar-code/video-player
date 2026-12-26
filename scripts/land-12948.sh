#!/bin/bash
# Round 12948 (w11) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own mkpatch.
#
#   sh scripts/land-12948.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export VP_NODE_PATH=${VP_NODE_PATH:-/tmp/vp-test-tools/node_modules}

node scripts/prep-12948.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
printf '%s\n' 'Round 12948 (w11): the saved lyrics row plays the video it names' > /tmp/msg12948
cp /tmp/msg12948 /tmp/title12948
cat > /tmp/body12948 <<'BODY'
Round 12948 (w11): the saved lyrics row plays the video it names.

Driving the Lyrics card and the Saved lyrics card under it turned this up. Each row says "Tap one to play it with its
lyrics" in its accessible name, and its handler called playAt(id, 0) - a function that is not in that closure. Measured on
the base: tapping a row threw "playAt is not defined" in the page, the link box stayed empty, no player was built, and the
row did turn Show on video on before failing, so the only visible effect was a promise it did not keep.

The row uses the play path the rest of the app uses now - the link box and loadVideo - which is what the moments library,
the global finder and the note-at-a-time card all call. The guard taps the row and checks three things: the link box holds
that video, Show on video is on, and a player exists. Red on the base on the first of those, and the run also failed on the
page error the row threw.

The rest of the Lyrics card was clean: Clear lyrics emptied box and store, disabled Copy, Clear and Save as .lrc, offered
Undo, and Undo restored the words to both; Copy put the words on the clipboard; Save as .lrc downloaded a real file with the
[ti:] header and the three lines in it; Show on video flipped its pressed state and the label with it. There is no LRC import
in this card - the import lives in the subtitle card - so my earlier plan to drive one here was wrong, and the lane note says
so rather than leaving the next person to look for it.

Guard: tests/round12948-the-saved-lyrics-row-plays-the-video-it-names.browser.cjs. Lane note: docs/lane-notes/w11.md.
BODY
python3 scripts/land.py --lane w11 --branch w11/round-12948 --base "$BASE" \
  --message-file /tmp/msg12948 --title-file /tmp/title12948 --body-file /tmp/body12948 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md \
    scripts/prep-12948.cjs scripts/land-12948.sh scripts/patch-12948.py \
    tests/round12948-the-saved-lyrics-row-plays-the-video-it-names.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12948.py \
  --test tests/round12948-the-saved-lyrics-row-plays-the-video-it-names.browser.cjs \
  --prep "node scripts/prep-12948.cjs '$REPO'" --repo-dir "$REPO" --no-guards --no-watch --with-load 2>&1 | tail -14
