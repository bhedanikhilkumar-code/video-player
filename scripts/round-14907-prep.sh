# 14907 (w11): History's text-file export saves the rows the search hid.
# Template (w11, after main's 02:07 rule): cwd-relative, base from VP_BASE, no reset inside the lander,
# always hand the pre-fix bundle to mkpatch, print "delete" only when the name changed. package.json is not in the
# patch: the version is the lander's to write (main, 05:34).
set -e
cd "$(dirname "$0")/.."
if [ -z "$VP_BASE" ]; then git fetch --quiet origin main; git reset --hard --quiet origin/main; fi
BASE="${VP_BASE:-$(git rev-parse HEAD)}"
OLDB=$(git show "$BASE":index.html | grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' | sort -u)
TEST=tests/round14907-every-export-that-saves-the-card-names-the-filter.browser.cjs
if [ ! -f "$TEST" ]; then cp /tmp/t14907-guard.cjs "$TEST"; echo "prep: restored $TEST"; fi
for f in app-*.js; do
  [ -e "$f" ] || continue
  if git ls-files --error-unmatch "$f" >/dev/null 2>&1; then continue; fi
  if grep -q "$f" index.html; then continue; fi
  echo "prep: removing stray $f, which index.html does not name"
  rm -f "$f"
done
python3 scripts/round-14907-apply.py || exit $?
NEWB=$(grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' index.html | sort -u)
FILES="docs/lane-notes/w11.md $TEST scripts/round-14907-apply.py scripts/round-14907-prep.sh scripts/bundles.manifest index.html"
DELS=""; MKEXTRA=""
for n in $NEWB; do
  if ! echo "$OLDB" | grep -qx "$n"; then FILES="$FILES $n"; fi
done
for n in $OLDB; do
  if ! echo "$NEWB" | grep -qx "$n"; then DELS="$DELS $n"; MKEXTRA="$MKEXTRA $n"; fi
done
MK="$FILES"; if [ -n "$MKEXTRA" ]; then MK="$MK$MKEXTRA"; else MK="$MK $OLDB"; fi
python3 scripts/mkpatch.py scripts/patch-14907.py "$BASE" $MK >/dev/null
FL=$(printf '%s\n' $FILES scripts/patch-14907.py | sort -u | tr '\n' ' ')
echo "base $BASE"
echo "patch scripts/patch-14907.py"
echo "files $FL"
if [ -n "$DELS" ]; then echo "delete$DELS"; fi
