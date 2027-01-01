#!/bin/sh
# Round 13255: re-apply the fixture guard onto the base the lock holds and print the plan.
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
cp scripts/round-13255-fixture-guard.cjs tests/round13255-the-local-player-rows-are-reachable.browser.cjs
sed -i "s/@N@/13255/g" scripts/round-13255-fixture-apply.py
python3 scripts/round-13255-fixture-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-13255-fixture.py "$BASE" tests/round13255-the-local-player-rows-are-reachable.browser.cjs package.json scripts/round-13255-fixture-apply.py scripts/round-13255-fixture-prep.sh scripts/round-13255-fixture-guard.cjs docs/lane-notes/downloader.md docs/lane-notes.md rounds/NUMBERS.md >/dev/null
echo "base $BASE"
echo "files tests/round13255-the-local-player-rows-are-reachable.browser.cjs package.json scripts/round-13255-fixture-apply.py scripts/round-13255-fixture-prep.sh scripts/round-13255-fixture-guard.cjs docs/lane-notes/downloader.md docs/lane-notes.md rounds/NUMBERS.md"
echo "delete "
echo "patch /tmp/module-13255-fixture.py"
