#!/bin/sh
# Round 8471 (worker 4): an app bundle's name carries the first ten hex of the sha1 of its own content, and index.html
# names it. The worker serves app-*.js cache-first under that name, so a bundle edited without a rename keeps the old
# name, and a returning visitor keeps the older bytes the name was cached with: the fix ships and never reaches them.
# Worker 14 relinked its own landing and nothing stopped the next lane from undoing it, so the check lives here and the
# pre-push gate calls it.
#
# usage: sh scripts/check-bundles.sh [DIR]      (default: the current directory)
# exit: 0 every bundle is named by its content and pointed at by index.html; 1 otherwise; 2 bad arguments.
set -u
DIR=${1:-.}
[ -d "$DIR" ] || { echo "check-bundles: no such directory: $DIR" >&2; exit 2; }
cd "$DIR" || { echo "check-bundles: cannot enter $DIR" >&2; exit 2; }
TMP=$(mktemp) || exit 2
trap 'rm -f "$TMP"' EXIT INT TERM

bad=0
n=0
for f in app-*.js; do
  [ -f "$f" ] || continue
  case "$f" in
    app-*.[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f].js) ;;
    *) echo "check-bundles: $f is an app bundle whose name carries no ten-hex hash, so nothing ties the name to the bytes" >&2
       bad=$((bad + 1)); continue ;;
  esac
  want=$(printf '%s' "$f" | sed 's/^app-[0-9]*\.//; s/\.js$//')
  got=$(sha1sum "$f" | cut -c1-10)
  n=$((n + 1))
  if [ "$want" != "$got" ]; then
    echo "check-bundles: $f carries $got in its content but $want in its name - run node scripts/vp-relink.cjs $f, then commit the renamed file, the deletion of the old one and the index.html line together" >&2
    bad=$((bad + 1))
  fi
done

if [ -f index.html ]; then
  grep -o 'app-[0-9][0-9]*\.[0-9a-f][0-9a-f]*\.js' index.html 2>/dev/null | sort -u > "$TMP"
  while IFS= read -r named; do
    [ -n "$named" ] || continue
    if [ ! -f "$named" ]; then
      echo "check-bundles: index.html names $named and there is no such file in the tree, so the page asks for a script it does not have" >&2
      bad=$((bad + 1))
    fi
  done < "$TMP"
  for f in app-*.js; do
    [ -f "$f" ] || continue
    if ! grep -qxF "$f" "$TMP"; then
      echo "check-bundles: $f is in the tree and index.html does not name it, so the page never loads the bytes it carries" >&2
      bad=$((bad + 1))
    fi
  done
else
  echo "check-bundles: no index.html in $DIR, so nothing ties the bundles to the page" >&2
  bad=$((bad + 1))
fi

if [ "$bad" -ne 0 ]; then
  exit 1
fi
echo "check-bundles: $n app bundle(s) named by their own content hash and pointed at by index.html"
exit 0
