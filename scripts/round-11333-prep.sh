#!/bin/sh
# Round 11333 (worker 19): re-apply the Keep only picked undo fix onto the base the lock holds, relink, and print the plan.
set -e
BASE="$1"
[ -n "$BASE" ] || { echo "usage: round-11333-prep.sh BASE" >&2; exit 2; }
git reset --hard "$BASE" >/dev/null
for f in app-1.*.js; do git cat-file -e "$BASE:$f" 2>/dev/null || rm -f "$f"; done
python3 scripts/round-11333-apply.py || exit $?
OLDB=$(git ls-tree --name-only "$BASE" | grep '^app-1\.' | head -1)
python3 scripts/mkpatch.py /tmp/module-11333.py "$BASE" index.html "$OLDB" "$(ls app-1.*.js)" tests/round11333-the-keep-only-picked-undo-keeps-a-row-another-tab-queued.browser.cjs tests/round11239-the-queue-undo-ratchet.test.cjs scripts/round-11333-apply.py scripts/round-11333-prep.sh docs/lane-notes/w19.md rounds/NUMBERS.md >/dev/null
echo "base $BASE"
echo "patch /tmp/module-11333.py"
