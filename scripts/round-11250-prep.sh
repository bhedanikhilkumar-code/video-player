#!/bin/sh
# Round 11250 (worker 19): re-apply the pick-chips fix onto the base the lock holds, relink, and print the plan.
set -e
BASE="$1"
[ -n "$BASE" ] || { echo "usage: round-11250-prep.sh BASE" >&2; exit 2; }
git reset --hard "$BASE" >/dev/null
for f in app-1.*.js; do git cat-file -e "$BASE:$f" 2>/dev/null || rm -f "$f"; done
python3 scripts/round-11250-apply.py || exit $?
OLDB=$(git ls-tree --name-only "$BASE" | grep '^app-1\.' | head -1)
python3 scripts/mkpatch.py /tmp/module-11250.py "$BASE" index.html "$OLDB" "$(ls app-1.*.js)" tests/round11250-the-pick-chips-ask-by-id.test.cjs tests/round11250-the-move-to-top-moves-the-picked-row.browser.cjs scripts/round-11250-apply.py scripts/round-11250-prep.sh docs/lane-notes/w19.md rounds/NUMBERS.md >/dev/null
echo "base $BASE"
echo "patch /tmp/module-11250.py"
