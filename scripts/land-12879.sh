#!/bin/bash
# Round 12879 (queue lane) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own mkpatch.
#
#   sh scripts/land-12879.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

node scripts/prep-12879.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
printf '%s\n' 'Round 12879 (queue): the up-next strip hides when the app will stop after this track' > /tmp/msg12879
cp /tmp/msg12879 /tmp/title12879
cat > /tmp/body12879 <<'BODY'
Round 12879 (queue lane): the up-next strip said "Plays after this: Two, Three" with Stop after this track on.

Round 12869 gave the strip a refresh hook because a queue mode changes what plays next without moving a node. This is the same question with a second trigger, and it was still wrong. Stop after this track is the app saying it will not play the rows that follow, and the strip went on naming them beside a queue line that read "Stop after this track: on. It stops once, then goes back to normal."

Measured on the tip: queue of three, first row playing, strip Two and Three; press Stop after this track, the line says it stops, the strip still names Two and Three. The other routes were measured in the same pass and all follow - deleting the last row leaves the strip naming the one that remains, Clear queue hides it, and playing a playlist rebuilds it for the new queue. So the strip follows every route that moves the queue, and the one it missed was a mode, twice, in two rounds.

The repair is the strip's own rule applied to one more fact: build() hides when nothing follows, and with the stop on nothing does. The switch calls the same window.__vpUpNext3Refresh that round 12869 added.

The alternative - naming the stop in the strip rather than hiding - was not taken because the strip's job is to answer "what plays after this?" and the queue line above it already says why nothing does; two surfaces saying the same thing in different words is how the Repeat disagreement in 12773 started. This is now two rounds on one property: a queue mode is not a node. The app has several modes - Repeat queue, Shuffle, Skip Shorts, Stop after this track - and every one of them changes what plays next without moving a node, which is why the strip's observer cannot be the whole answer. Round 12869 found the first, this finds the second.

Skip Shorts was measured and is NOT claimed either way. With it switched on the strip did not change, but the app's skip rule reads infoCache for a length (qShortAt), and a guard cannot seed that cache, so in the same run I could not show the app would have skipped the row the strip named. Settling it needs a row whose length the app has learned plus the advance path that skips it - a round of its own, not a line here. The next person should not re-measure the toggle: it does nothing, and that is not the same as the strip being wrong.

The countdown bar is untouched and stays out of this lane.

Guard: tests/round12879-the-strip-hides-when-the-app-will-stop-after-this-track.browser.cjs. Three steps: playing with nothing stopping it the strip names Two and Three, with the stop on it hides while the line says it stops, with the stop off it names them again. Red on the base on the middle step, green with the repair. Lane note: docs/lane-notes/queue.md.

BODY
python3 scripts/land.py --lane queue --branch queue/round-12879 --base "$BASE" \
  --message-file /tmp/msg12879 --title-file /tmp/title12879 --body-file /tmp/body12879 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/queue.md \
    scripts/prep-12879.cjs scripts/land-12879.sh scripts/patch-12879.py \
    tests/round12879-the-strip-hides-when-the-app-will-stop-after-this-track.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12879.py \
  --test tests/round12879-the-strip-hides-when-the-app-will-stop-after-this-track.browser.cjs \
  --prep "node scripts/prep-12879.cjs '$REPO'" --repo-dir "$REPO" 2>&1 | tail -12
