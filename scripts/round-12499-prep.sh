#!/bin/sh
set -e
BASE="$1"
[ -n "$BASE" ] || BASE=$(git rev-parse origin/main)
git reset --hard "$BASE" >/dev/null
for f in app-1.*.js; do git cat-file -e "$BASE:$f" 2>/dev/null || rm -f "$f"; done
python3 scripts/round-12499-apply.py || exit $?
sh scripts/check-bundles.sh --write . >/dev/null
OLDB=$(git ls-tree --name-only "$BASE" | grep '^app-1\.' | head -1)
python3 scripts/mkpatch.py /tmp/module-12499.py "$BASE" index.html scripts/bundles.manifest "$OLDB" "$(ls app-1.*.js)" scripts/round-12499-apply.py scripts/round-12499-prep.sh tests/round12499-a-restore-is-not-half-applied.browser.cjs tests/round9203-every-store-is-cleared-or-kept-on-purpose.test.cjs docs/lane-notes/w19.md rounds/NUMBERS.md >/dev/null
python3 scripts/strip-basefile.py /tmp/module-12499.py "$OLDB" || true
echo "base $BASE"
echo "files index.html scripts/bundles.manifest $(ls app-1.*.js) scripts/round-12499-apply.py scripts/round-12499-prep.sh tests/round12499-a-restore-is-not-half-applied.browser.cjs tests/round9203-every-store-is-cleared-or-kept-on-purpose.test.cjs docs/lane-notes/w19.md rounds/NUMBERS.md"
echo "delete $OLDB"
echo "patch /tmp/module-12499.py"
