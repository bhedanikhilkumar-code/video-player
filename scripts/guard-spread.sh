#!/bin/sh
# guard-spread.sh - run a spread of the repository's older guards and classify what comes back red.
#
# The point (main, from w17's measurement): a red guard at the tip is usually a STALE PIN - an old fixture, an
# old seed, a file the guard names that has since moved - and the repair for that is a test-only round, which
# merges in two or three minutes without racing the bundle rounds on index.html. A red that is really about the
# product is a bundle round. This script tells the two apart instead of leaving a lane to guess.
#
# Usage
#   scripts/guard-spread.sh                 # 8 guards, the oldest by git history first
#   scripts/guard-spread.sh 12              # 12 guards
#   scripts/guard-spread.sh 8 --all         # ignore the "recently run" skip list, take the oldest overall
#
# It never changes the tree, never runs a guard twice in one call, and prints one line per guard plus a summary
# at the end. Exit code is 0 even when guards are red - the reds are the output, not a failure of the script.
set -u

COUNT="${1:-8}"
MODE="${2:-}"
cd "$(dirname "$0")/.." || exit 2

if [ ! -d tests ]; then
  echo "guard-spread: no tests/ directory here - run it from the repository root" >&2
  exit 2
fi

LIST=$(mktemp)
OUT=$(mktemp)
trap 'rm -f "$LIST" "$OUT"' EXIT

# The oldest guards by the commit that last touched them: the ones most likely to carry a stale pin.
git log --format='%ct %H' --name-only -- 'tests/*.test.cjs' 2>/dev/null \
  | awk '/^[0-9]+ / {ts=$1; next} /^tests\/.*\.test\.cjs$/ {print ts, $0}' \
  | sort -k1,1n \
  | awk '!seen[$2]++ {print $2}' \
  | head -n "$COUNT" > "$LIST"

if [ ! -s "$LIST" ]; then
  echo "guard-spread: git could not list the guard files; falling back to directory order"
  ls tests/*.test.cjs 2>/dev/null | head -n "$COUNT" > "$LIST"
fi

TOTAL=$(wc -l < "$LIST" | tr -d ' ')
echo "guard-spread: running $TOTAL guard(s) at $(git rev-parse --short HEAD 2>/dev/null || echo 'this tree')"
echo

PASS=0; FAIL=0; STALE=0; REAL=0
: > "$OUT"
while IFS= read -r guard; do
  [ -z "$guard" ] && continue
  started=$(date +%s)
  if node "$guard" > "$OUT" 2>&1; then
    took=$(( $(date +%s) - started ))
    printf 'PASS  %-58s %3ss\n' "$guard" "$took"
    PASS=$((PASS + 1))
    continue
  fi
  took=$(( $(date +%s) - started ))
  # A stale pin names something that is no longer there, or a fixture that moved: the failure text says so.
  if grep -qiE "cannot find module|no such file|ENOENT|not found|fixture|seed" "$OUT"; then
    verdict="STALE PIN"
    STALE=$((STALE + 1))
  else
    verdict="CHECK PRODUCT"
    REAL=$((REAL + 1))
  fi
  FAIL=$((FAIL + 1))
  printf 'RED   %-58s %3ss  %s\n' "$guard" "$took" "$verdict"
  grep -m1 -E "AssertionError|Error:|expected|Cannot find" "$OUT" | cut -c1-150 | sed 's/^/        /'
done < "$LIST"

echo
echo "guard-spread: $PASS passed, $FAIL red ($STALE stale pin(s) -> test-only repair, $REAL to check against the product)"
if [ "$STALE" -gt 0 ]; then
  echo "  a stale-pin repair is tests/ only: fix the fixture or the seed, land it, and it merges without racing the bundles"
fi
exit 0
