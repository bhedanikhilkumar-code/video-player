#!/bin/sh
# assert-base-bundle.sh - a bundle rebuild must start from the bundle the live tip carries.
#
# Round 17713 (w4), from w21's second clobber of the day: round 17537's fix was on main and gone by 17556, because 17556
# rebuilt app-1 from a tree that was not the live tip and the rebuild carried the older bytes. The bundle name is the sha1
# of the bundle's own content, so a stale tree produces a name that is not the tip's, and the page then loads a bundle the
# tip never had. Same pattern as 17007 and 17018.
#
# What this does: reads the bundle name the BASE's index.html references, reads the one this tree's index.html references,
# prints the base's own date, and refuses when they disagree. Nothing else - it writes no file.
#
# Usage, as the first line of any prep that rebuilds a bundle:
#     sh scripts/assert-base-bundle.sh "${VP_TREE_BASE:-origin/main}"
#     sh scripts/assert-base-bundle.sh <base-ref-or-sha> <dir>
#
# Exit: 0 the tree carries the base's bundle; 1 the tree is on some other bundle (or the base names none); 2 bad arguments.
set -u
BASE="${1:-origin/main}"
DIR="${2:-}"
if [ -z "$DIR" ]; then
  DIR=$(cd "$(dirname "$0")/.." && pwd)
fi
[ -d "$DIR" ] || { echo "assert-base-bundle: no such directory: $DIR" >&2; exit 2; }
[ -f "$DIR/index.html" ] || { echo "assert-base-bundle: $DIR has no index.html, so it is not a tree a bundle rebuild starts from" >&2; exit 2; }

WANT=$(git -C "$DIR" show "$BASE:index.html" 2>/dev/null | grep -o 'app-1\.[a-f0-9]*\.js' | sort -u)
HAVE=$(grep -o 'app-1\.[a-f0-9]*\.js' "$DIR/index.html" 2>/dev/null | sort -u)
AGE=$(git -C "$DIR" log -1 --format=%ci "$BASE" 2>/dev/null || true)
echo "assert-base-bundle: base $BASE committed ${AGE:-unknown}"

if [ -z "$WANT" ]; then
  echo "assert-base-bundle: the base's index.html names no app-1 bundle, so there is nothing to rebuild from - refusing" >&2
  exit 1
fi
if [ "$WANT" != "$HAVE" ]; then
  echo "assert-base-bundle: this tree's index.html names ${HAVE:-no bundle} and the base carries $WANT. The tree is not on the" >&2
  echo "  live tip, so a bundle rebuilt here would carry the older bytes and drop whatever landed in between - the 17537/17556" >&2
  echo "  clobber. Reset to $BASE and run the prep again." >&2
  exit 1
fi
echo "assert-base-bundle: the tree carries the base's bundle ($WANT), so a rebuild starts from the live bytes"
