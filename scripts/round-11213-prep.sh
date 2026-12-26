#!/bin/sh
# Round 11213 (worker 19): re-apply the undo-that-threw fix onto the base the lock holds, relink, and print the plan.
set -e
BASE="$1"
[ -n "$BASE" ] || { echo "usage: round-11213-prep.sh BASE" >&2; exit 2; }
git reset --hard "$BASE" >/dev/null
# a previous attempt leaves its relinked bundle untracked, and reset --hard keeps it: two app-1 bundles make the apply refuse.
for f in app-1.*.js; do git cat-file -e "$BASE:$f" 2>/dev/null || rm -f "$f"; done
python3 scripts/round-11213-apply.py || exit $?
OLDB=$(git ls-tree --name-only "$BASE" | grep '^app-1\.' | head -1)
python3 scripts/mkpatch.py /tmp/module-11213.py "$BASE" index.html "$OLDB" "$(ls app-1.*.js)" tests/round11213-an-undo-that-threw-does-not-say-it-worked.browser.cjs scripts/round-11213-apply.py scripts/round-11213-prep.sh docs/lane-notes/w19.md >/dev/null
echo "base $BASE"
echo "patch /tmp/module-11213.py"
