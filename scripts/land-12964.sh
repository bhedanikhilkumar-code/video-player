#!/bin/bash
# Round 12964 (w11) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own mkpatch.
#
#   sh scripts/land-12964.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export VP_NODE_PATH=${VP_NODE_PATH:-/tmp/vp-test-tools/node_modules}

node scripts/prep-12964.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
printf '%s\n' 'Round 12964 (w11): the subtitle folder card stops matching a file that is not in front' > /tmp/msg12964
cp /tmp/msg12964 /tmp/title12964
cat > /tmp/body12964 <<'BODY'
Round 12964 (w11): the folder card reads which source is in front.

Driving the Subtitle folder match card, which had never been driven, turned up two readings with one cause. With film.mp4 open
and film.srt picked the card said "Matched subtitle film.srt" - and opening a YouTube link over it left that sentence and its
chip standing, a match for a video that was not in the player. With a link open and no local file ever chosen it said "Choose
a video to match subtitles." to someone who had already chosen one.

The card was inferring the source from the DOM, and measured, the DOM does not say. After a link takes over, #lpVideo keeps
hidden=false, its blob src and its file name; after a local file takes over, #frameBox keeps its iframe. The app knew all along:
show(url, local) is called with the answer for a device file, and loadVideo is the path a link takes. Those two now write one
fact, window.__vpSourceLocal, and the card reads it instead of guessing. When a link is the one in front the row says what the
card is for - "This card matches local video files. A link has no file name to match." - in Hindi and Gujarati too.

The local file name is deliberately left alone: positions, speeds and the local queue all read it, and clearing it would trade a
visible defect for an invisible one. Both faces are asserted as a pair in the guard, so neither can pass while the other rots.

The rest of the card was clean, and two readings are left for their own rounds, both in the lane note: the skip warning does not
say how many files it skipped, and with two candidates for one video (film.srt and film.en.srt) the count says 2 while only the
exact one is offered - a count that includes something the card then refuses to offer.

Guard: tests/round12964-the-folder-card-stops-matching-a-file-that-is-not-in-front.browser.cjs. Lane note: docs/lane-notes/w11.md.
BODY
python3 scripts/land.py --lane w11 --branch w11/round-12964 --base "$BASE" \
  --message-file /tmp/msg12964 --title-file /tmp/title12964 --body-file /tmp/body12964 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md \
    scripts/prep-12964.cjs scripts/land-12964.sh scripts/patch-12964.py \
    tests/round12964-the-folder-card-stops-matching-a-file-that-is-not-in-front.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12964.py \
  --test tests/round12964-the-folder-card-stops-matching-a-file-that-is-not-in-front.browser.cjs \
  --prep "node scripts/prep-12964.cjs '$REPO'" --repo-dir "$REPO" --no-guards --no-watch --with-load 2>&1 | tail -8
