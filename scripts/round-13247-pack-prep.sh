#!/bin/sh
# Round 13247: re-apply the one-download fix onto the base the lock holds, relink the bundle, print the plan.
set -e
cd "$(dirname "$0")/.."
git fetch origin main --quiet
if [ -n "$1" ]; then BASE="$1"; else BASE="$(git ls-remote origin refs/heads/main | awk '{print $1}')"; fi
[ -n "$BASE" ] || { echo "prep: could not read origin/main" >&2; exit 9; }
git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null || git fetch origin "$BASE" --quiet || true
git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null || { echo "prep: base $BASE is not in this clone" >&2; exit 9; }
git reset --hard "$BASE" >/dev/null
[ "$(git rev-parse HEAD)" = "$BASE" ] || { echo "prep: HEAD is not the base after the reset" >&2; exit 9; }
for f in app-*.js; do [ -e "$f" ] || continue; git cat-file -e "$BASE:$f" 2>/dev/null || rm -f "$f"; done
OLD1=$(git ls-tree --name-only "$BASE" | grep '^app-1\.' | head -1)
python3 scripts/round-13247-pack-apply.py || exit $?
sh scripts/check-bundles.sh --write . >/dev/null || exit $?
python3 scripts/mkpatch.py /tmp/module-13247-pack.py "$BASE" index.html scripts/bundles.manifest package.json "$OLD1" "$(ls app-1.*.js)" tests/round9173-the-other-languages-arrive-when-asked.browser.cjs scripts/round-13247-pack-apply.py scripts/round-13247-pack-prep.sh docs/lane-notes/downloader.md docs/lane-notes.md rounds/NUMBERS.md >/dev/null
echo "base $BASE"
echo "files index.html scripts/bundles.manifest package.json $(ls app-1.*.js) tests/round9173-the-other-languages-arrive-when-asked.browser.cjs scripts/round-13247-pack-apply.py scripts/round-13247-pack-prep.sh docs/lane-notes/downloader.md docs/lane-notes.md rounds/NUMBERS.md"
echo "delete $OLD1"
echo "patch /tmp/module-13247-pack.py"
