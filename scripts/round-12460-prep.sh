#!/bin/sh
# Round 12460 (worker 19): re-apply the safety-point guard onto the base the lock holds, relink, and print the plan.
set -e
BASE="$1"
[ -n "$BASE" ] || BASE=$(git rev-parse origin/main)
git reset --hard "$BASE" >/dev/null
for f in app-1.*.js; do git cat-file -e "$BASE:$f" 2>/dev/null || rm -f "$f"; done
python3 scripts/round-12460-apply.py || exit $?
sh scripts/check-bundles.sh --write . >/dev/null
OLDB=$(git ls-tree --name-only "$BASE" | grep '^app-1\.' | head -1)
python3 scripts/mkpatch.py /tmp/module-12460.py "$BASE" index.html scripts/bundles.manifest "$OLDB" "$(ls app-1.*.js)" scripts/round-12460-apply.py scripts/round-12460-prep.sh tests/round12460-the-restore-stops-without-its-safety-point.browser.cjs docs/lane-notes/w19.md rounds/NUMBERS.md >/dev/null
python3 scripts/strip-basefile.py /tmp/module-12460.py "$OLDB" || true
echo "base $BASE"
echo "files index.html scripts/bundles.manifest $(ls app-1.*.js) scripts/round-12460-apply.py scripts/round-12460-prep.sh tests/round12460-the-restore-stops-without-its-safety-point.browser.cjs docs/lane-notes/w19.md rounds/NUMBERS.md"
echo "delete $OLDB"
echo "patch /tmp/module-12460.py"
