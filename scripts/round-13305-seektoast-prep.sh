#!/bin/sh
# Round 13305: re-apply the seek-toast guard repair onto the base the lock holds and print the plan.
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
sed -i "s/@N@/13305/g" scripts/round-13305-seektoast-apply.py
python3 scripts/round-13305-seektoast-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-13305-seektoast.py "$BASE" tests/round3290-seek-toast-lang.browser.cjs scripts/round-13305-seektoast-apply.py scripts/round-13305-seektoast-prep.sh docs/lane-notes/downloader.md docs/lane-notes.md rounds/NUMBERS.md >/dev/null
echo "base $BASE"
echo "files tests/round3290-seek-toast-lang.browser.cjs scripts/round-13305-seektoast-apply.py scripts/round-13305-seektoast-prep.sh docs/lane-notes/downloader.md docs/lane-notes.md rounds/NUMBERS.md"
echo "delete "
echo "patch /tmp/module-13305-seektoast.py"
