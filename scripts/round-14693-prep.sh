#!/bin/sh
# 14693 (w11): the Dust off favourites card names the favourites it does not show.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin main
if [ -n "$VP_BASE" ]; then git reset --hard --quiet "$VP_BASE"; else git reset --hard --quiet origin/main; fi
for f in app-*.js; do
  [ -e "$f" ] || continue
  if git ls-files --error-unmatch "$f" >/dev/null 2>&1; then continue; fi
  if grep -q "$f" index.html; then continue; fi
  echo "prep: removing stray $f, which index.html does not name"
  rm -f "$f"
done
OLDB=$(git show HEAD:index.html | grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' | sort -u)
python3 scripts/round-14693-apply.py || exit $?
NEWB=$(grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' index.html | sort -u)
BASE=$(git rev-parse HEAD)
FILES="package.json docs/lane-notes/w11.md tests/round14693-a-copy-refused-by-the-search-is-not-called-an-empty-queue.browser.cjs scripts/round-14693-apply.py scripts/round-14693-prep.sh scripts/bundles.manifest index.html"
DELS=""; MKEXTRA=""
for n in $NEWB; do
  if ! echo "$OLDB" | grep -qx "$n"; then FILES="$FILES $n"; fi
done
for n in $OLDB; do
  if ! echo "$NEWB" | grep -qx "$n"; then DELS="$DELS $n"; MKEXTRA="$MKEXTRA $n"; fi
done
MK="$FILES"; if [ -n "$MKEXTRA" ]; then MK="$MK$MKEXTRA"; fi
python3 scripts/mkpatch.py scripts/patch-14693.py "$BASE" $MK >/dev/null
FL=$(printf '%s\n' $FILES scripts/patch-14693.py | sort -u | tr '\n' ' ')
echo "base $BASE"
echo "patch scripts/patch-14693.py"
echo "files $FL"
if [ -n "$DELS" ]; then echo "delete$DELS"; fi
