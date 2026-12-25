#!/bin/sh
# Round 13192 (downloader lane): re-apply the /sites endpoint onto the base the lock holds and print the plan.
set -e
cd "$(dirname "$0")/.."
# The base is the live tip, read here and now - never a ref cached before the lock. Two lanes that read the same base and
# land one after the other both write the same version, so land.py re-runs this script inside its lock whenever main moved
# while the lane waited, and this script derives the version from the tip it actually re-applies onto. A fetch that failed
# quietly would leave the old ref in place and derive the number from a base that is already behind, which is exactly the
# duplicate this guards against, so an unreadable or missing tip is a refusal here rather than a stale number.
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
# A reset leaves untracked files alone, so a bundle an earlier prep left in this tree survives it and check-bundles refuses
# the tree with "app-N.<hash>.js is in the tree and index.html does not name it". Every bundle the base does not carry goes
# before this round plants anything.
for f in app-*.js; do [ -e "$f" ] || continue; git cat-file -e "$BASE:$f" 2>/dev/null || rm -f "$f"; done
python3 scripts/round-13192-sites-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-13192-sites.py "$BASE" server/app.py package.json tests/sites_test.py tests/round13192-sites.test.cjs scripts/round-13192-sites-apply.py scripts/round-13192-sites-prep.sh docs/lane-notes/downloader.md docs/lane-notes.md rounds/NUMBERS.md >/dev/null
echo "base $BASE"
echo "files server/app.py package.json tests/sites_test.py tests/round13192-sites.test.cjs scripts/round-13192-sites-apply.py scripts/round-13192-sites-prep.sh docs/lane-notes/downloader.md docs/lane-notes.md rounds/NUMBERS.md"
echo "delete "
echo "patch /tmp/module-13192-sites.py"
