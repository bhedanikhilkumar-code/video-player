#!/bin/bash
# Round 12856 (playlists lane) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own
# mkpatch, then land with --prep so a moved base is re-applied once.
#
#   sh scripts/land-12856.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

node scripts/prep-12856.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"

printf '%s\n' 'Round 12856 (playlists): the announcements use the name the app uses' > /tmp/msg12856
cp /tmp/msg12856 /tmp/title12856
cat > /tmp/body12856 <<'BODY'
Round 12856 (playlists lane): the announcements named a video by a name the app does not use.

The rule from round 10093 - one video has one name, and every path that prints a title asks customName480 first - was applied to the lists, the exports, the panels and the copy. It was not applied to the announcements, which print a video at the moment it starts: eight toast sites read the stored title straight off the row.

Measured on the tip: a queue row whose stored title is "Old later title" and whose name is "Later lecture". Pressing Shuffle play announced "Shuffle play: Old later title", and the queue's Surprise me announced "Playing a random pick: Old stored title". The rest of the app calls that video "Later lecture" on the same screen.

The eight sites are all reachable with a renamed video in hand, because each names a video the person already holds and is about to play: Shuffle play; Surprise! Playing (four sites, three of them different entry points sharing the sentence); Watch later; Next up from search; Playing a random pick. None is excluded - I looked for one that could not fire with a renamed video and did not find it.

The repair is the same one expression in each: customName480(id) || title || id. No new T() keys.

Guard: tests/round12856-the-announcements-use-the-name-the-app-uses.browser.cjs. Red on the base on "Shuffle play: Old later title", green with the repair. Lane note: docs/lane-notes/playlists.md.

BODY

python3 scripts/land.py --lane playlists --branch playlists-round12856 --base "$BASE" \
  --message-file /tmp/msg12856 --title-file /tmp/title12856 --body-file /tmp/body12856 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/playlists.md \
    scripts/prep-12856.cjs scripts/land-12856.sh scripts/patch-12856.py \
    tests/round12856-the-announcements-use-the-name-the-app-uses.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12856.py \
  --test tests/round12856-the-announcements-use-the-name-the-app-uses.browser.cjs \
  --prep "node scripts/prep-12856.cjs '$REPO'" --repo-dir "$REPO" 2>&1 | tail -12
