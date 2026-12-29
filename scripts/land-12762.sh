#!/bin/bash
# Round 12762 (queue lane) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own
# mkpatch (so the gate can attribute the removed lines), then land with --prep so a moved base is re-applied once.
#
#   sh scripts/land-12762.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
#
# Needs, in the sandbox that runs it: a node_modules directory holding playwright and acorn (land.py searches
# /tmp/*/node_modules, or set VP_NODE_PATH), and the repo token at the path land.py reads. The author address is set
# here because the gate refuses a commit that would record anyone but the repository owner.
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

node scripts/prep-12762.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"

printf '%s\n' 'Round 12762 (queue): the strip names a renamed video by its own name' > /tmp/msg12762
cp /tmp/msg12762 /tmp/title12762
cat > /tmp/body12762 <<'BODY'
Round 12762 (queue lane): the up-next strip named a renamed video by the title it used to have.

Renaming writes prefs.customNames480, and every list row, the info card and the history lines print customName480(id) ||
title || id. The strip's visible text printed item.title, so a video renamed "My Own Name" read "My Own Name" in its
queue row and "Video B" on the strip above it - and the chip's own aria-label said the custom name, so the text and the
accessible name disagreed as well. Measured on the tip, queue of three, middle one renamed: row "My Own Name", strip
text "Video B", strip aria-label "Video B - My Own Name".

The repair is one name used twice: customName480(id) || title || "Video id", computed once and used for the visible text
and for the chip's name.

Guard: tests/round12762-the-strip-names-a-renamed-video-by-its-own-name.browser.cjs. Red on the base on "the strip names
the renamed video by its own name, not by its old title (got "Video B")", green with the repair, and it also holds an
unrenamed video at "Video C" in both places. Mutation: putting item.title back reddens the first case.

No new T() keys, so no Hindi or Gujarati rows are owed. Lane note: docs/lane-notes/queue.md.
BODY

python3 scripts/land.py --branch queue/round-12762 --base "$BASE" \
  --message-file /tmp/msg12762 --title-file /tmp/title12762 --body-file /tmp/body12762 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/queue.md \
    scripts/prep-12762.cjs scripts/land-12762.sh scripts/patch-12762.py \
    tests/round12762-the-strip-names-a-renamed-video-by-its-own-name.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12762.py \
  --test tests/round12762-the-strip-names-a-renamed-video-by-its-own-name.browser.cjs \
  --prep "node scripts/prep-12762.cjs '$REPO'" --repo-dir "$REPO" 2>&1 | tail -12
