#!/bin/sh
# Round 13215 (downloader lane): re-apply the searchable site list onto the base the lock holds, relink both bundles,
# print the plan.
set -e
cd "$(dirname "$0")/.."
# The base is the live tip, read here and now - never a ref cached before the lock. The version is derived from the base
# this script applies onto, so a fetch that failed quietly would derive the number from a base that is already behind and
# two lanes on one base would write the same version. An unreadable or missing tip is a refusal here, not a stale number.
git fetch origin main --quiet
if [ -n "$1" ]; then
  BASE="$1"
else
  BASE="$(git ls-remote origin refs/heads/main | awk '{print $1}')"
fi
if [ -z "$BASE" ]; then
  echo "prep: could not read origin/main, so this round will not derive a version from a base it cannot see" >&2
  exit 9
fi
if ! git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null; then
  git fetch origin "$BASE" --quiet || true
fi
if ! git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null; then
  echo "prep: base $BASE is not in this clone after the fetch, so the version cannot be derived from it" >&2
  exit 9
fi
git reset --hard "$BASE" >/dev/null
if [ "$(git rev-parse HEAD)" != "$BASE" ]; then
  echo "prep: HEAD is $(git rev-parse HEAD) after the reset, not the base $BASE it was asked to apply onto" >&2
  exit 9
fi
# A reset leaves untracked files alone, so a bundle an earlier prep left in this tree survives it and check-bundles
# refuses the tree with "app-N.<hash>.js is in the tree and index.html does not name it". Every bundle the base does not
# carry goes before this round plants anything.
for f in app-*.js; do [ -e "$f" ] || continue; git cat-file -e "$BASE:$f" 2>/dev/null || rm -f "$f"; done
python3 scripts/round-13215-sites-apply.py || exit $?
sh scripts/check-bundles.sh --write . >/dev/null || exit $?
OLD1=$(git ls-tree --name-only "$BASE" | grep '^app-1\.' | head -1)
OLD2=$(git ls-tree --name-only "$BASE" | grep '^app-2\.' | head -1)
python3 scripts/mkpatch.py /tmp/module-13215-sites.py "$BASE" index.html scripts/bundles.manifest package.json "$OLD1" "$(ls app-1.*.js)" "$OLD2" "$(ls app-2.*.js)" tests/round13215-the-card-lists-the-sites-it-can-read.browser.cjs scripts/round-13215-sites-apply.py scripts/round-13215-sites-prep.sh docs/lane-notes/downloader.md docs/lane-notes.md rounds/NUMBERS.md >/dev/null
echo "base $BASE"
echo "files index.html scripts/bundles.manifest package.json $(ls app-1.*.js) $(ls app-2.*.js) tests/round13215-the-card-lists-the-sites-it-can-read.browser.cjs scripts/round-13215-sites-apply.py scripts/round-13215-sites-prep.sh docs/lane-notes/downloader.md docs/lane-notes.md rounds/NUMBERS.md"
echo "delete $OLD1 $OLD2"
echo "patch /tmp/module-13215-sites.py"
