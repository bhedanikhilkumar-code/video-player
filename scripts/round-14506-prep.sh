#!/bin/sh
# 14506 (w11): the bin's load counts what its cap drops, and the version line 14496's merge should have carried.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
for f in app-*.js; do
  [ -e "$f" ] || continue
  if git ls-files --error-unmatch "$f" >/dev/null 2>&1; then continue; fi
  if grep -q "$f" index.html; then continue; fi
  echo "prep: removing stray $f, which index.html does not name"
  rm -f "$f"
done
OLDB=$(git show HEAD:index.html | grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' | sort -u)
python3 scripts/round-14506-apply.py || exit $?
NEWB=$(grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' index.html | sort -u)
BASE=$(git rev-parse HEAD)
FILES="package.json tests/round14506-the-bins-load-counts-what-its-cap-drops.browser.cjs scripts/round-14506-apply.py scripts/round-14506-prep.sh scripts/bundles.manifest index.html"
DELS=""; MKEXTRA=""
for n in $NEWB; do
  if ! echo "$OLDB" | grep -qx "$n"; then FILES="$FILES $n"; fi
done
for n in $OLDB; do
  if ! echo "$NEWB" | grep -qx "$n"; then DELS="$DELS $n"; MKEXTRA="$MKEXTRA $n"; fi
done
MK="$FILES"; if [ -n "$MKEXTRA" ]; then MK="$MK$MKEXTRA"; fi
python3 scripts/mkpatch.py scripts/patch-14506.py "$BASE" $MK >/dev/null
echo "base $BASE"
echo "patch scripts/patch-14506.py"
FL=$(printf '%s\n' $FILES scripts/patch-14506.py scripts/round-14506-prep.sh | sort -u | tr '\n' ' ')
echo "files $FL"
if [ -n "$DELS" ]; then echo "delete$DELS"; fi
