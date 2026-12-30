#!/bin/bash
# Round 12911 (w11) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own mkpatch.
#
#   sh scripts/land-12911.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export VP_NODE_PATH=${VP_NODE_PATH:-/tmp/vp-test-tools/node_modules}

node scripts/prep-12911.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
printf '%s\n' 'Round 12911 (w11): the moments card reason counts a link video as a video' > /tmp/msg12911
cp /tmp/msg12911 /tmp/title12911
cat > /tmp/body12911 <<'BODY'
Round 12911 (w11): the moments card's reason counts a link video as a video.

The saved-moments card disables its count chips while the video has no moments, and every disabled chip carries one reason
sentence (rounds 8407 and 8410). That sentence is a function of one fact - is a video open - and the function read
#lpVideo, the local-file player. A link plays in an iframe, so with a YouTube video open and no moments yet the whole row
told the person "Load a video first.": Clear moments, the two shift chips, Random moment, Previous, Next, Copy list, Copy
as chapters, Copy moments link and Moments to note.

Measured on the base, driven in the browser: a link open and playing, two moments cleared to zero ("Moments cleared (2)"
with Undo), and the row came back saying "Load a video first." while the video was on screen. With moments present the same
row enabled and carried no reason at all, so the wrong sentence only appeared in the one state a person is most likely to
read it - a video just opened, nothing saved yet.

The repair is the card's own question asked of both players: "a video is open" is either the file player or the app's own
iframe variable, which loadVideo builds for a link and every path that opens a file removes again. The sentences are
unchanged and already have their Hindi and Gujarati rows, so nothing new needs translating.

Guard: tests/round12911-the-moments-reason-counts-a-link-video.browser.cjs. Nothing open says "Load a video first."; a link
open with no moments says "Save a moment first."; and the control that sentence names is enabled. Red on the base on the
middle step ("Load a video first." against "Save a moment first."), green with the repair. Lane note: docs/lane-notes/w11.md.
BODY
python3 scripts/land.py --lane w11 --branch w11/round-12911 --base "$BASE" \
  --message-file /tmp/msg12911 --title-file /tmp/title12911 --body-file /tmp/body12911 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md \
    scripts/prep-12911.cjs scripts/land-12911.sh scripts/patch-12911.py \
    tests/round12911-the-moments-reason-counts-a-link-video.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12911.py \
  --test tests/round12911-the-moments-reason-counts-a-link-video.browser.cjs \
  --prep "node scripts/prep-12911.cjs '$REPO'" --repo-dir "$REPO" --no-guards --no-watch --with-load 2>&1 | tail -14
