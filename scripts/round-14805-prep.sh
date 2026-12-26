# 14805 (w11): the empty-filter sentence names the tag filter too.
# Template (w11, after main's 02:07 rule): cwd-relative, base from VP_BASE, no reset inside the lander,
# always hand the pre-fix bundle to mkpatch, and print "delete" only when the bundle name really changed.
set -e
cd "$(dirname "$0")/.."
# By hand: a clean base. Inside the lander (VP_BASE set) the worktree is already at the lock's base.
if [ -z "$VP_BASE" ]; then git fetch --quiet origin main; git reset --hard --quiet origin/main; fi
BASE="${VP_BASE:-$(git rev-parse HEAD)}"
OLDB=$(git show "$BASE":index.html | grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' | sort -u)
for f in app-*.js; do
  [ -e "$f" ] || continue
  if git ls-files --error-unmatch "$f" >/dev/null 2>&1; then continue; fi
  if grep -q "$f" index.html; then continue; fi
  echo "prep: removing stray $f, which index.html does not name"
  rm -f "$f"
done
python3 scripts/round-14805-apply.py || exit $?
NEWB=$(grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' index.html | sort -u)
FILES="package.json docs/lane-notes/w11.md tests/round14805-the-empty-filter-sentence-names-the-tag-filter.browser.cjs scripts/round-14805-apply.py scripts/round-14805-prep.sh scripts/bundles.manifest index.html"
DELS=""; MKEXTRA=""
for n in $NEWB; do
  if ! echo "$OLDB" | grep -qx "$n"; then FILES="$FILES $n"; fi
done
for n in $OLDB; do
  if ! echo "$NEWB" | grep -qx "$n"; then DELS="$DELS $n"; MKEXTRA="$MKEXTRA $n"; fi
done
# rule 1: the pre-fix bundle always goes to mkpatch, relinked or not
MK="$FILES"; if [ -n "$MKEXTRA" ]; then MK="$MK$MKEXTRA"; else MK="$MK $OLDB"; fi
python3 scripts/mkpatch.py scripts/patch-14805.py "$BASE" $MK >/dev/null
FL=$(printf '%s\n' $FILES scripts/patch-14805.py | sort -u | tr '\n' ' ')
echo "base $BASE"
echo "patch scripts/patch-14805.py"
echo "files $FL"
if [ -n "$DELS" ]; then echo "delete$DELS"; fi
