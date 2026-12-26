#!/bin/sh
# Prep for the downloader lane's post-items round. Claims its number at the moment it acts, renames the round's files to
# that number, applies the change to the base the lock holds, and prints its plan on every run.
#
#   sh scripts/round-13163-items-prep.sh [BASE_SHA] [NUMBER]
#
# With no NUMBER it claims one itself: python3 scripts/land.py --number --lane downloader. Pass the number instead when
# the lane has already claimed one; the claim and the landing must name the same lane (--lane downloader).
# tests/post_items_test.py is staged in the tree by hand beside these scripts and is not written by the apply.
set -e
cd "$(dirname "$0")/.."
git fetch origin main --quiet || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard "$BASE" >/dev/null
NUMF=/tmp/downloader-number.txt
N="${2:-}"
if [ -z "$N" ] && [ -f "$NUMF" ]; then N=$(cat "$NUMF" 2>/dev/null || true); fi
if [ -n "$N" ] && git ls-remote --exit-code origin "refs/claims/$N" >/dev/null 2>&1; then
  echo "prep: reusing this lane's claim on $N" >&2
elif [ -z "$N" ]; then
  python3 scripts/land.py --number --lane downloader > /tmp/downloader-claim.txt 2>&1 || true
  N=$(grep -E '^[0-9]+$' /tmp/downloader-claim.txt | tail -1)
  [ -n "$N" ] || { echo "prep: no number claimed - read /tmp/downloader-claim.txt" >&2; exit 4; }
  echo "prep: claimed $N" >&2
fi
printf '%s' "$N" > "$NUMF"
if [ -f scripts/round-13163-items-apply.py ] && [ ! -f "scripts/round-$N-items-apply.py" ]; then
  sed "s/@N@/$N/g" scripts/round-13163-items-apply.py > "scripts/round-$N-items-apply.py"
  rm -f scripts/round-13163-items-apply.py
fi
if [ -f scripts/round-13163-items-prep.sh ] && [ ! -f "scripts/round-$N-items-prep.sh" ]; then
  sed "s/13163/$N/g" scripts/round-13163-items-prep.sh > "scripts/round-$N-items-prep.sh"
  rm -f scripts/round-13163-items-prep.sh
fi
[ -f tests/post_items_test.py ] || { echo "prep: tests/post_items_test.py is not staged in the tree" >&2; exit 4; }
python3 "scripts/round-$N-items-apply.py" || exit $?
python3 scripts/mkpatch.py "/tmp/module-$N-items.py" "$BASE" server/app.py tests/post_items_test.py .github/workflows/ci.yml "scripts/round-$N-items-apply.py" "scripts/round-$N-items-prep.sh" "tests/round$N-post-items.test.cjs" docs/lane-notes/downloader.md docs/lane-notes.md rounds/NUMBERS.md >/dev/null
python3 scripts/strip-basefile.py "/tmp/module-$N-items.py" >/dev/null 2>&1 || true
echo "base $BASE"
echo "files server/app.py tests/post_items_test.py tests/round$N-post-items.test.cjs .github/workflows/ci.yml scripts/round-$N-items-apply.py scripts/round-$N-items-prep.sh docs/lane-notes/downloader.md docs/lane-notes.md rounds/NUMBERS.md"
echo "delete "
echo "patch /tmp/module-$N-items.py"
