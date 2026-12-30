#!/bin/bash
# Round 13290 (queue lane) landing: UI round, bundle renamed, old bundle deleted.
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
node scripts/prep-13290.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
printf '%s\n' 'Round 13290 (queue): the history card offers the one action that fixes its empty state' > /tmp/msg13290
cp /tmp/msg13290 /tmp/title13290
cat > /tmp/body13290 <<'BODY'
Round 13290 (queue lane, UI): the history card told a person what was missing and nothing about what to do.

The component: the history card, in its empty state. The app now renders a shared empty state on every list - an icon and a sentence in .lib-empty - and none of the five lists offers an action with it. Measured on the tip with an empty library: #histList held the history icon and "Videos you play will show up here.", zero buttons. fillList already knows how to draw an action row for an empty list (lib-empty-acts); the history call does not pass one.

The change, one surface: the history card's empty state gains the one action that fixes it - "Paste a link", the app's own words and already translated - which scrolls the link box into view and puts the cursor in it. It appears only when the history is truly empty: with a filter on, the fix is the filter and the sentence already names which one, so offering a new link there would name the wrong fix.

Reading, before and after, on the same empty library: #histList goes from one child (.lib-empty with the icon and the sentence, no buttons) to two (.lib-empty plus a .lib-empty-acts row holding one button reading "Paste a link"), and pressing that button leaves document.activeElement at #linkInput. With one row in the history there is no empty state and no action row.

The other four lists keep their current empty state in this round - the same one-action pattern is the natural next commit for each of them, which is how the desk asked for this work to be split.

Guard: tests/round13290-the-history-card-says-what-is-missing-and-offers-the-way-in.browser.cjs. Red on the base on "and offers the one action that fixes it", green with the repair. Lane note: docs/lane-notes/queue.md.

BODY
python3 scripts/land.py --lane queue --branch queue/round-13290 --base "$BASE" \
  --message-file /tmp/msg13290 --title-file /tmp/title13290 --body-file /tmp/body13290 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/queue.md \
    scripts/prep-13290.cjs scripts/land-13290.sh scripts/patch-13290.py \
    tests/round13290-the-history-card-says-what-is-missing-and-offers-the-way-in.browser.cjs \
  --delete "$OLD" --patch scripts/patch-13290.py \
  --test tests/round13290-the-history-card-says-what-is-missing-and-offers-the-way-in.browser.cjs \
  --prep "node scripts/prep-13290.cjs '$REPO'" --repo-dir "$REPO" 2>&1 | tail -12
