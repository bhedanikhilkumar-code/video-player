#!/bin/sh
# Round w13, from main: a tree can carry two bundles for one number - one the page names and one a relink left behind - and nothing but a
# fleet-wide failure says so. scripts/check-bundles.sh refuses a page that names a bundle the tree does not have, and a bundle the page does
# not name, but two files for the SAME number is the shape that stops every lane: the page can only mean one of them, and the next round
# cannot tell which. This names it in one line, per number.
#
# usage: sh scripts/check-one-bundle-per-number.sh [DIR]     exit 0 one bundle per number; 1 two or more; 2 bad arguments.
set -u
DIR=${1:-.}
[ -d "$DIR" ] || { echo "check-one-bundle: no such directory: $DIR" >&2; exit 2; }
cd "$DIR" || exit 2
bad=0
for n in 1 2 3 4 5; do
  files=$(ls app-$n.js app-$n.[0-9a-f]*.js 2>/dev/null | sort -u)
  count=$(printf '%s\n' "$files" | grep -c . || true)
  if [ "$count" -gt 1 ]; then
    echo "check-one-bundle: the tree carries $count bundles numbered app-$n ($(printf '%s' "$files" | tr '\n' ' ' | sed 's/ $//')) - the page can only name one. Delete the one this round does not mean, or relink so there is one." >&2
    bad=$((bad + 1))
  fi
done
[ "$bad" -eq 0 ] && echo "check-one-bundle: one bundle per number"
exit $([ "$bad" -eq 0 ] && echo 0 || echo 1)
