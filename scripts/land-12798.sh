#!/bin/bash
# Round 12798 (playlists lane) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own
# mkpatch, then land with --prep so a moved base is re-applied once.
#
#   sh scripts/land-12798.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

node scripts/prep-12798.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"

printf '%s\n' 'Round 12798 (playlists): the session run sheet keeps the playlist it names' > /tmp/msg12798
cp /tmp/msg12798 /tmp/title12798
cat > /tmp/body12798 <<'BODY'
Round 12798 (playlists lane): the Session run sheet named one playlist and planned another.

The sheet - the card above the playlist list that plans the queue or a saved playlist from a start time - rebuilt its dropdown on every paint but restored the previous selection by position: the options carried String(i) and the kept value was put back if that position still existed. Another tab saving a playlist reorders the list, so the position no longer means the playlist it did.

Measured on the tip: three playlists - gym (Two), hindi (Three), news (Four). Open the sheet, choose hindi (it plans Three), close it, and another tab saves the same three in the order news, gym, hindi. Reopen the sheet and it names news and plans Four. This is the smaller harm of the family - the label matches what it plans, so nobody is told a false thing about the wrong list - but the plan is built from a playlist the person did not choose.

The repair keys each option to the playlist's name (a pl: prefix, so a playlist called queue cannot collide with the queue option), resolves the choice by name, and repaints from renderPlaylists, the funnel every playlist write and the other tab's merge already pass. The queue option keeps its own value, so planning the queue is untouched. No new T() keys.

Guard: tests/round12798-the-session-run-sheet-keeps-the-playlist-it-names.browser.cjs. Red on the base on "the sheet still plans the playlist that was chosen: it names news and plans [Four]", green with the repair. Lane note: docs/lane-notes/playlists.md.

BODY

python3 scripts/land.py --lane playlists --branch playlists-round12798 --base "$BASE" \
  --message-file /tmp/msg12798 --title-file /tmp/title12798 --body-file /tmp/body12798 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/playlists.md \
    scripts/prep-12798.cjs scripts/land-12798.sh scripts/patch-12798.py \
    tests/round12798-the-session-run-sheet-keeps-the-playlist-it-names.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12798.py \
  --test tests/round12798-the-session-run-sheet-keeps-the-playlist-it-names.browser.cjs \
  --prep "node scripts/prep-12798.cjs '$REPO'" --repo-dir "$REPO" 2>&1 | tail -12
