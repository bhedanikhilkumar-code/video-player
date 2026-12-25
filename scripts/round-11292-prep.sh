#!/bin/sh
# Round 11292 (worker 19): re-apply the soak-path rule onto the base the lock holds and print the plan.
set -e
BASE="$1"
[ -n "$BASE" ] || { echo "usage: round-11292-prep.sh BASE" >&2; exit 2; }
git reset --hard "$BASE" >/dev/null
for f in app-1.*.js; do git cat-file -e "$BASE:$f" 2>/dev/null || rm -f "$f"; done
python3 scripts/round-11292-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-11292.py "$BASE" tests/round11292-no-test-names-the-soak-path.test.cjs scripts/round-11292-apply.py scripts/round-11292-prep.sh docs/lane-notes/w19.md rounds/NUMBERS.md >/dev/null
echo "base $BASE"
echo "patch /tmp/module-11292.py"
