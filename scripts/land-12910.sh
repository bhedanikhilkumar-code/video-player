#!/bin/bash
# Round 12910 (queue lane) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own mkpatch.
#
#   sh scripts/land-12910.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

node scripts/prep-12910.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
printf '%s\n' 'Round 12910 (queue): the queue list marks the row that plays next' > /tmp/msg12910
cp /tmp/msg12910 /tmp/title12910
cat > /tmp/body12910 <<'BODY'
Round 12910 (queue lane, UI): the queue list now marks the row that plays next.

The component: the queue row, in its "next" state. The queue marked the row that is PLAYING (an inset teal accent and a 12% tint) and said nothing at all about the row that is NEXT. Measured on the tip with three rows and the first playing: the playing row read box-shadow rgb(58, 138, 119) 3px 0px 0px 0px inset and background color(srgb .227 .541 .467 / .12); the next row read box-shadow none and rgba(0, 0, 0, 0), identical to the row after it. The up-next strip and the countdown bar both name the next row; the list did not, so a person reading down the queue could not see where playback goes.

What a person gets: the answer to "where does playback go?" in the list itself, without reading the strip, and the mark moves with playback rather than with list order.

The mark is painted from upnextPeek(), the one authority the countdown bar and the strip already read, and from the shuffle bag when Shuffle is on, so the list cannot disagree with the two surfaces that already name the next row. With Shuffle on and no bag drawn nothing is marked, because there is no next row in list order - the strip takes the same position. With Stop after this track on nothing is marked either, for the same reason the strip hides.

The reading, after: the next row now reads box-shadow rgb(58, 138, 119) 3px 0px 0px 0px inset, background color(srgb .227 .541 .467 / .08), transition background-color, box-shadow, and carries a "Next" pill; the rows before and after it read box-shadow none and rgba(0, 0, 0, 0). Play the row the mark was on and the mark moves to the one after it; turn Shuffle on with no bag and it clears.

Two deliberate choices. The accent is an inset box-shadow rather than a border, so the row does not reflow by three pixels when the mark arrives and leaves. And the background and shadow transition over 180 ms so the state change is legible rather than a snap, with the transition off under calm-motion and low-fx like every other transition in this app. The pill's word is T("Next"), which the app already carries in all three languages.

Guard: tests/round12910-the-queue-marks-the-row-that-plays-next.browser.cjs. It prints the computed styles as its reading and asserts the mark is on the next row only, that it is visible as an accent and not only a class, that it transitions, that playing a row moves it, and that Shuffle with no bag marks nothing. Red on the base on the first assertion. Lane note: docs/lane-notes/queue.md.

BODY
python3 scripts/land.py --lane queue --branch queue/round-12910 --base "$BASE" \
  --message-file /tmp/msg12910 --title-file /tmp/title12910 --body-file /tmp/body12910 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/queue.md \
    scripts/prep-12910.cjs scripts/land-12910.sh scripts/patch-12910.py \
    tests/round12910-the-queue-marks-the-row-that-plays-next.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12910.py \
  --test tests/round12910-the-queue-marks-the-row-that-plays-next.browser.cjs \
  --prep "node scripts/prep-12910.cjs '$REPO'" --repo-dir "$REPO" 2>&1 | tail -12
