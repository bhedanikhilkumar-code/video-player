#!/bin/bash
# Round 12839 (queue lane) landing: re-apply onto the tip and regenerate the patch module with the repo's own mkpatch.
# No app change, so no bundle rename and nothing deleted.
#
#   sh scripts/land-12839.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

node scripts/prep-12839.cjs "$REPO" || exit 1
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE (no bundle change)"

python3 scripts/land.py --lane queue --branch queue/round-12839 --base "$BASE" \
  --message-file /tmp/msg12839 --title-file /tmp/title12839 --body-file /tmp/body12839 \
  --files docs/lane-notes.md docs/lane-notes/queue.md \
    scripts/prep-12839.cjs scripts/land-12839.sh scripts/patch-12839.py \
    tests/round11239-the-queue-undo-ratchet.test.cjs \
    tests/round12839-the-queue-undo-keeps-another-tabs-row.browser.cjs \
  --patch scripts/patch-12839.py \
  --test tests/round12839-the-queue-undo-keeps-another-tabs-row.browser.cjs \
  --prep "node scripts/prep-12839.cjs '$REPO'" --repo-dir "$REPO" 2>&1 | tail -12
