#!/bin/sh
# 14663 (w11): the Blocked channels add path asks the store before it says the channel is blocked.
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
python3 scripts/round-14663-apply.py || exit $?
NEWB=$(grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' index.html | sort -u)
BASE=$(git rev-parse HEAD)
FILES="package.json docs/lane-notes/w11.md tests/round14663-the-rate-backlog-names-the-rows-it-does-not-show.browser.cjs scripts/round-14663-apply.py scripts/round-14663-prep.sh scripts/bundles.manifest index.html"
DELS=""; MKEXTRA=""
for n in $NEWB; do
  if ! echo "$OLDB" | grep -qx "$n"; then FILES="$FILES $n"; fi
done
for n in $OLDB; do
  if ! echo "$NEWB" | grep -qx "$n"; then DELS="$DELS $n"; MKEXTRA="$MKEXTRA $n"; fi
done
MK="$FILES"; if [ -n "$MKEXTRA" ]; then MK="$MK$MKEXTRA"; fi
python3 scripts/mkpatch.py scripts/patch-14663.py "$BASE" $MK >/dev/null
FL=$(printf '%s\n' $FILES scripts/patch-14663.py | sort -u | tr '\n' ' ')
echo "base $BASE"
echo "patch scripts/patch-14663.py"
echo "files $FL"
if [ -n "$DELS" ]; then echo "delete$DELS"; fi
