#!/bin/bash
# Round 12934 (w11) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own mkpatch.
#
#   sh scripts/land-12934.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export VP_NODE_PATH=${VP_NODE_PATH:-/tmp/vp-test-tools/node_modules}

node scripts/prep-12934.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
printf '%s\n' 'Round 12934 (w11): the moment finder searches the name it shows' > /tmp/msg12934
cp /tmp/msg12934 /tmp/title12934
cat > /tmp/body12934 <<'BODY'
Round 12934 (w11): the moment finder searches the name it shows.

"Find in all moments" searches each moment's own name and the video's title. When the app does not know the title - the
video's history row is gone - the result row still shows a name, "Video <id>", and that string was not searched at all: typing
the id the row displayed answered "No moments match." Measured on the base with a moment saved for a video the app has no
title for: the row read "Video zzz111yyy22" and searching that id found nothing.

The app already had the right answer in its own code: the global finder has always searched the label it shows (titleFor or
"Video <id>"). This finder searched the title alone. It uses the same label now, so what it shows is what it searches, and
the guard keeps the name search, the title search and a real miss honest.

The timestamped-notes finder carries the same line and is NOT touched here - same cause, second component, its own proof.
Two places is not yet the three that would mean one shared mechanism.

Guard: tests/round12934-the-moment-finder-searches-the-name-it-shows.browser.cjs. Red on the base on the id search (no rows
where the row itself shows that id), green with the repair. Lane note: docs/lane-notes/w11.md.
BODY
python3 scripts/land.py --lane w11 --branch w11/round-12934 --base "$BASE" \
  --message-file /tmp/msg12934 --title-file /tmp/title12934 --body-file /tmp/body12934 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md \
    scripts/prep-12934.cjs scripts/land-12934.sh scripts/patch-12934.py \
    tests/round12934-the-moment-finder-searches-the-name-it-shows.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12934.py \
  --test tests/round12934-the-moment-finder-searches-the-name-it-shows.browser.cjs \
  --prep "node scripts/prep-12934.cjs '$REPO'" --repo-dir "$REPO" --no-guards --no-watch --with-load 2>&1 | tail -14
