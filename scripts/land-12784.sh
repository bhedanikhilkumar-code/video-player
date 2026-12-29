#!/bin/bash
# Round 12784 (playlists lane) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own
# mkpatch, then land with --prep so a moved base is re-applied once.
#
#   sh scripts/land-12784.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

node scripts/prep-12784.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"

printf '%s\n' 'Round 12784 (playlists): the Compare panel keeps the playlist it names' > /tmp/msg12784
cp /tmp/msg12784 /tmp/title12784
cat > /tmp/body12784 <<'BODY'
Round 12784 (playlists lane): the Compare playlists panel named one playlist and compared against another.

The panel built its dropdown when it opened, with each option's value set to the playlist's position in the list, and resolved the choice with playlists[Number(select.value)]. Another tab saving a playlist reorders this tab's list under the open panel, so the position no longer means the playlist the dropdown shows. This lane wrote that rule down itself after round 10179 - a selection is a playlist, not a position - and fixed the Add to playlist picker and the popover; the Compare panel was the third place and was left.

Measured on the tip: three playlists - gym (Two), hindi (Three), news (Four). Open Compare on gym, pick hindi, and the panel compares against hindi. Another tab then saves the same three in the order news, gym, hindi. The dropdown still offers "hindi" and "news" - it never rebuilt its options - and picking "news" compares gym against hindi: the panel says "news" while the groups read "In both (0) · Only in gym (1) · Only in hindi (1)", with news's own video (Four) nowhere on the panel. A person comparing two lists gets a confident wrong answer with nothing on screen to suggest it. The same cause also keeps a playlist another tab adds out of the dropdown entirely.

The repair keeps the choice by name, the way the picker does, and rebuilds the options from the list the panel is looking at. The rebuild runs from renderPlaylists, the funnel every playlist write and the other tab's storage merge already pass, so a path that skips the funnel cannot leave the panel drifting again. No new T() keys.

Guard: tests/round12784-the-compare-panel-keeps-the-playlist-it-names.browser.cjs. It reads the panel the way a person does - the group the panel heads with a playlist's name must hold that playlist's videos - and its first assertion passes on the base, so the reorder is what reddens it. Lane note: docs/lane-notes/playlists.md.
BODY

python3 scripts/land.py --lane playlists --branch playlists-round12784 --base "$BASE" \
  --message-file /tmp/msg12784 --title-file /tmp/title12784 --body-file /tmp/body12784 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/playlists.md \
    scripts/prep-12784.cjs scripts/land-12784.sh scripts/patch-12784.py \
    tests/round12784-the-compare-panel-keeps-the-playlist-it-names.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12784.py \
  --test tests/round12784-the-compare-panel-keeps-the-playlist-it-names.browser.cjs \
  --prep "node scripts/prep-12784.cjs '$REPO'" --repo-dir "$REPO" 2>&1 | tail -12
