#!/bin/sh
# Round 8473 (worker 4): before an orphan bundle is deleted, prove the live bundle already carries its work.
#
# A merge that relinks app-1 without deleting the old file leaves two bundles: the page names one, the other sits in the
# tree named by nothing. Deleting the orphan is the fix, but only if nothing in it is missing from the live bundle - on
# 2026-12-16 one orphan carried a whole round's change that the live bundle did not have, and deleting it would have
# thrown that round away. Worker 3 proved the deletion safe by hand before the second consolidation: every round marker in
# the orphan present in the live bundle, and a byte diff that came out as exactly the newest round's change. This is that
# proof as a script, so the next consolidation is mechanical.
#
# usage: sh scripts/check-orphan-safe.sh <orphan-bundle> <live-bundle>
# exit: 0 every round marker in the orphan is in the live bundle; 1 one or more is missing; 2 bad arguments.
set -u
ORPHAN=${1:-}
LIVE=${2:-}
[ -n "$ORPHAN" ] && [ -n "$LIVE" ] || { echo "usage: sh scripts/check-orphan-safe.sh <orphan-bundle> <live-bundle>" >&2; exit 2; }
[ -f "$ORPHAN" ] || { echo "check-orphan-safe: no such file: $ORPHAN" >&2; exit 2; }
[ -f "$LIVE" ] || { echo "check-orphan-safe: no such file: $LIVE" >&2; exit 2; }
TMP=$(mktemp) || exit 2
trap 'rm -f "$TMP"' EXIT INT TERM

grep -o 'Round [0-9][0-9][0-9][0-9]' "$ORPHAN" 2>/dev/null | sort -u > "$TMP"
total=$(wc -l < "$TMP" | tr -d ' ')
missing=0
while IFS= read -r m; do
  [ -n "$m" ] || continue
  if ! grep -qF "$m" "$LIVE"; then
    echo "check-orphan-safe: $m is in $ORPHAN and not in $LIVE - this orphan carries work the live bundle does not have, so it is not safe to delete" >&2
    missing=$((missing + 1))
  fi
done < "$TMP"

diffbytes=$(cmp -l "$ORPHAN" "$LIVE" 2>/dev/null | wc -l | tr -d ' ')
echo "check-orphan-safe: $total round marker(s) in $ORPHAN, $((total - missing)) of them present in $LIVE; the two files differ in $diffbytes byte(s)"
if [ "$missing" -ne 0 ]; then
  echo "check-orphan-safe: $missing marker(s) missing - port that work to $LIVE before deleting the orphan" >&2
  exit 1
fi
exit 0
