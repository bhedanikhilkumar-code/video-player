#!/bin/sh
# Round 13187 (downloader lane): re-apply the item picker onto the base the lock holds, relink both bundles, print the plan.
set -e
cd "$(dirname "$0")/.."
git fetch origin main --quiet || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard "$BASE" >/dev/null
for f in app-1.*.js app-2.*.js; do git cat-file -e "$BASE:$f" 2>/dev/null || rm -f "$f"; done
sed -i "s/@N@/13187/g" scripts/round-13187-picker-apply.py
python3 scripts/round-13187-picker-apply.py || exit $?
sh scripts/check-bundles.sh --write . >/dev/null || exit $?
OLD1=$(git ls-tree --name-only "$BASE" | grep '^app-1\.' | head -1)
OLD2=$(git ls-tree --name-only "$BASE" | grep '^app-2\.' | head -1)
python3 scripts/mkpatch.py /tmp/module-13187-picker.py "$BASE" index.html scripts/bundles.manifest package.json "$OLD1" "$(ls app-1.*.js)" "$OLD2" "$(ls app-2.*.js)" tests/round13187-the-card-lets-a-person-pick-which-item.browser.cjs scripts/round-13187-picker-apply.py scripts/round-13187-picker-prep.sh docs/lane-notes/downloader.md docs/lane-notes.md rounds/NUMBERS.md >/dev/null
echo "base $BASE"
echo "files index.html scripts/bundles.manifest package.json $(ls app-1.*.js) $(ls app-2.*.js) tests/round13187-the-card-lets-a-person-pick-which-item.browser.cjs scripts/round-13187-picker-apply.py scripts/round-13187-picker-prep.sh docs/lane-notes/downloader.md docs/lane-notes.md rounds/NUMBERS.md"
echo "delete $OLD1 $OLD2"
echo "patch /tmp/module-13187-picker.py"
