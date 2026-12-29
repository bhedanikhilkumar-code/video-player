#!/bin/bash
# Round 12822 (playlists lane) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own
# mkpatch, then land with --prep so a moved base is re-applied once.
#
#   sh scripts/land-12822.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

node scripts/prep-12822.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"

printf '%s\n' 'Round 12822 (playlists): one video keeps one name in the panels and the export' > /tmp/msg12822
cp /tmp/msg12822 /tmp/title12822
cat > /tmp/body12822 <<'BODY'
Round 12822 (playlists lane): three paths printed a name the app does not use for that video.

The lane's rule since round 10093 is that one video has one name: every path that prints a title asks customName480 first. Six rounds applied it - the rows and labels, the text and JSON exports, Copy list, the playlist search, the all-playlists chips - and three paths in this seam still printed the stored title.

Measured on the tip: two playlists holding videos the person had named "My lecture" and "Other lecture". The app's own answer for the first is "My lecture" (window.customName480). The Compare panel printed "Stored gym title" and "Stored hindi title", the Session run sheet printed "Stored gym title", and the browser-bookmarks export wrote the stored title into its links. The card and every list called that video "My lecture" while these three called it something else on the same screen.

The repair is the expression every other path uses - customName480(x.id) || x.title || titleFor(x.id) || x.id - in the Compare panel's group builder, the run sheet's row name, and the bookmarks export's link text. No new T() keys.

The count, so the next path has a number to beat: the app now asks customName480 in 74 places including its own definition, 73 call sites, three added here. The rule kept being re-found by hand because nothing enforces it at one place, so the count is what a path that prints a title without asking should be checked against.

Guard: tests/round12822-the-video-keeps-its-name-in-the-panels-and-the-export.browser.cjs. Red on the base on the Compare panel, green with the repair. Lane note: docs/lane-notes/playlists.md.

BODY

python3 scripts/land.py --lane playlists --branch playlists-round12822 --base "$BASE" \
  --message-file /tmp/msg12822 --title-file /tmp/title12822 --body-file /tmp/body12822 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/playlists.md \
    scripts/prep-12822.cjs scripts/land-12822.sh scripts/patch-12822.py \
    tests/round12822-the-video-keeps-its-name-in-the-panels-and-the-export.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12822.py \
  --test tests/round12822-the-video-keeps-its-name-in-the-panels-and-the-export.browser.cjs \
  --prep "node scripts/prep-12822.cjs '$REPO'" --repo-dir "$REPO" 2>&1 | tail -12
