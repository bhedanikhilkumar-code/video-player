#!/bin/sh
# keep-base-bundle.sh - make a test-only prep leave exactly the bundle the base's index.html names.
#
# The gotcha (main, from w24's abort): a bundle prep sweeps stray app-1 bundles as part of its own work, so a
# bundle round never carries two of them. A TEST-ONLY prep does not - it only writes under tests/, so any bundle
# the tree happens to hold stays, and the landing dies with "the tree carries 2 bundles numbered app-1".
#
# What this does, and nothing else:
#   1. reads the bundle name(s) the base's index.html references,
#   2. keeps exactly those, and removes every other app-1.*.js in the tree,
#   3. prints what it kept and what it removed, so the prep's own output says what happened.
#
# Usage, as the first line of a test-only prep:
#     sh scripts/keep-base-bundle.sh "${VP_TREE_BASE:-origin/main}"
#
# Exit codes: 0 when the tree now holds exactly the base's bundles (or the base names none and the tree holds
# none); 1 when the base names a bundle the tree does not have - that is a real problem, not a stray file, and
# the prep should stop rather than land a tree whose page cannot load.
set -u

BASE="${1:-origin/main}"
cd "$(dirname "$0")/.." || exit 2

if [ ! -f index.html ]; then
  echo "keep-base-bundle: no index.html in this tree - nothing to do"
  exit 0
fi

WANT=$(git show "$BASE:index.html" 2>/dev/null | grep -o 'app-1\.[a-f0-9]*\.js' | sort -u)
if [ -z "$WANT" ]; then
  echo "keep-base-bundle: $BASE's index.html names no app-1 bundle, so every app-1 bundle in the tree is stray"
else
  echo "keep-base-bundle: $BASE's index.html names $(echo "$WANT" | tr '\n' ' ')"
fi

HAVE=$(ls app-1.*.js 2>/dev/null | sort -u)
if [ -z "$HAVE" ]; then
  echo "keep-base-bundle: the tree holds no app-1 bundle"
else
  echo "keep-base-bundle: the tree holds $(echo "$HAVE" | tr '\n' ' ')"
fi

# Keep the base's; remove the rest.
for f in $HAVE; do
  case "
$WANT
" in
    *"
$f
"*) : ;;
    *)
      rm -f "$f"
      echo "keep-base-bundle: removed the stray $f"
      ;;
  esac
done

# A bundle the base names and the tree does not have is a real gap: say so and fail.
MISSING=0
for w in $WANT; do
  if [ ! -f "$w" ]; then
    echo "keep-base-bundle: $BASE's index.html names $w and this tree does not have it" >&2
    MISSING=1
  fi
done
[ "$MISSING" -eq 1 ] && exit 1

LEFT=$(ls app-1.*.js 2>/dev/null | sort -u | tr '\n' ' ')
echo "keep-base-bundle: the tree now holds ${LEFT:-no app-1 bundle}"
exit 0
