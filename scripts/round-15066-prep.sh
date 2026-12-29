# 15066 (w11): the history day chips save the rows the search hid.
# Template (w11, main 00:57): cwd-relative, resets to $VP_BASE on every run, pre-fix bundle to mkpatch, package.json untouched.
set -e
cd "$(dirname "$0")/.."
# main, 00:57: every run resets to the base it was given, then applies - so --prep and --reapply both work, and a
# re-apply on a tree that already carries the fix starts from the same bytes as the first run.
if [ -n "$VP_BASE" ]; then BASE="$VP_BASE"; else git fetch --quiet origin main; BASE=$(git rev-parse origin/main); fi
git reset --hard --quiet "$BASE"
OLDB=$(git show "$BASE":index.html | grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' | sort -u)
TEST=tests/round15066-the-day-chips-follow-the-search.browser.cjs
if [ ! -f "$TEST" ]; then cp /tmp/t15066-guard.cjs "$TEST"; echo "prep: restored $TEST"; fi
for f in app-*.js; do
  [ -e "$f" ] || continue
  if git ls-files --error-unmatch "$f" >/dev/null 2>&1; then continue; fi
  if grep -q "$f" index.html; then continue; fi
  echo "prep: removing stray $f, which index.html does not name"
  rm -f "$f"
done
python3 scripts/round-15066-apply.py || exit $?
NEWB=$(grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' index.html | sort -u)
FILES="docs/lane-notes/w11.md $TEST scripts/round-15066-apply.py scripts/round-15066-prep.sh scripts/bundles.manifest index.html"
DELS=""; MKEXTRA=""
for n in $NEWB; do
  if ! echo "$OLDB" | grep -qx "$n"; then FILES="$FILES $n"; fi
done
for n in $OLDB; do
  if ! echo "$NEWB" | grep -qx "$n"; then DELS="$DELS $n"; MKEXTRA="$MKEXTRA $n"; fi
done
MK="$FILES"; if [ -n "$MKEXTRA" ]; then MK="$MK$MKEXTRA"; else MK="$MK $OLDB"; fi
python3 scripts/mkpatch.py scripts/patch-15066.py "$BASE" $MK >/dev/null
FL=$(printf '%s\n' $FILES scripts/patch-15066.py | sort -u | tr '\n' ' ')
echo "base $BASE"
echo "patch scripts/patch-15066.py"
echo "files $FL"
if [ -n "$DELS" ]; then echo "delete$DELS"; fi
