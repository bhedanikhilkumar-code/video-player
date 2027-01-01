# 15093 (w11): the favourites text-file export says what the search left out.
# Template (w11): cwd-relative, base from VP_BASE, no reset inside the lander, pre-fix bundle to mkpatch, package.json out.
set -e
cd "$(dirname "$0")/.."
if [ -z "$VP_BASE" ]; then git fetch --quiet origin main; git reset --hard --quiet origin/main; fi
BASE="${VP_BASE:-$(git rev-parse HEAD)}"
OLDB=$(git show "$BASE":index.html | grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' | sort -u)
TEST=tests/round15093-the-favourites-text-file-says-what-it-left-out.browser.cjs
if [ ! -f "$TEST" ]; then cp /tmp/t15093-guard.cjs "$TEST"; echo "prep: restored $TEST"; fi
for f in app-*.js; do
  [ -e "$f" ] || continue
  if git ls-files --error-unmatch "$f" >/dev/null 2>&1; then continue; fi
  if grep -q "$f" index.html; then continue; fi
  echo "prep: removing stray $f, which index.html does not name"
  rm -f "$f"
done
python3 scripts/round-15093-apply.py || exit $?
NEWB=$(grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' index.html | sort -u)
FILES="docs/lane-notes/w11.md $TEST scripts/round-15093-apply.py scripts/round-15093-prep.sh scripts/bundles.manifest index.html"
DELS=""; MKEXTRA=""
for n in $NEWB; do
  if ! echo "$OLDB" | grep -qx "$n"; then FILES="$FILES $n"; fi
done
for n in $OLDB; do
  if ! echo "$NEWB" | grep -qx "$n"; then DELS="$DELS $n"; MKEXTRA="$MKEXTRA $n"; fi
done
MK="$FILES"; if [ -n "$MKEXTRA" ]; then MK="$MK$MKEXTRA"; else MK="$MK $OLDB"; fi
python3 scripts/mkpatch.py scripts/patch-15093.py "$BASE" $MK >/dev/null
FL=$(printf '%s\n' $FILES scripts/patch-15093.py | sort -u | tr '\n' ' ')
echo "base $BASE"
echo "patch scripts/patch-15093.py"
echo "files $FL"
if [ -n "$DELS" ]; then echo "delete$DELS"; fi
