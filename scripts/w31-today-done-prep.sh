#!/bin/sh
# Round <N> (w31): today's list ticks off a video finished in a held row. App round.
set -e
cd "${VP_REPO:-$PWD}"
[ -f scripts/w31-today-done-apply.py ] || cp /downloads/w31-today-done-apply-5ac66172.py scripts/w31-today-done-apply.py
[ -f scripts/w31-today-done-prep.sh ] || cp /tmp/td-prep.sh scripts/w31-today-done-prep.sh
[ -f scripts/w31-today-done-guard.tpl.cjs ] || cp /downloads/w31-today-done-guard.tpl-688b27d0.cjs scripts/w31-today-done-guard.tpl.cjs
N="${VP_NUM:?set VP_NUM to the claimed round number}"
BASE="${1:-${VP_TREE_BASE:-${VP_BASE:-$(git rev-parse HEAD)}}}"
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
KEEP=$(grep -o 'app-[0-9]*\.[a-f0-9]*\.js' index.html | sort -u | tr '\n' ' ')
for f in app-*.js; do
  [ -f "$f" ] || continue
  case " $KEEP " in *" $f "*) ;; *) echo "sweep $f"; rm -f "$f";; esac
done
OLD=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
[ -n "$OLD" ] || { echo "round $N: index.html names no app-1 bundle"; exit 1; }
VP_NUM="$N" python3 scripts/w31-today-done-apply.py || exit $?
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
if [ "$NEW" = "$OLD" ]; then
  echo "round $N: already carries this round - printing the plan for this tree"
  GUARD="tests/round$N-todays-list-ticks-off-a-held-row.browser.cjs"
  [ -f "$GUARD" ] || cp /tmp/td-guard.cjs "$GUARD"
  BASE_NOW=$(git rev-parse HEAD)
  python3 scripts/mkpatch.py "/tmp/module-$N-w31-today-done.py" "$BASE_NOW" index.html "$NEW" scripts/bundles.manifest \
    "$GUARD" scripts/w31-today-done-apply.py scripts/w31-today-done-guard.tpl.cjs scripts/w31-today-done-prep.sh >/dev/null 2>&1 \
    || { echo "round $N: mkpatch failed on the re-run" >&2; exit 8; }
  echo "base $BASE_NOW"
  echo "files index.html $NEW scripts/bundles.manifest $GUARD scripts/w31-today-done-apply.py scripts/w31-today-done-guard.tpl.cjs scripts/w31-today-done-prep.sh"
  echo "patch /tmp/module-$N-w31-today-done.py"
  exit 0
fi
git rm -f "$OLD" >/dev/null 2>&1 || true
GUARD="tests/round$N-todays-list-ticks-off-a-held-row.browser.cjs"
python3 scripts/mkpatch.py --declarations-only "$OLD" "/tmp/module-$N-w31-today-done.py" "$BASE" \
  index.html "$NEW" "$OLD" scripts/bundles.manifest \
  "$GUARD" scripts/w31-today-done-apply.py scripts/w31-today-done-guard.tpl.cjs scripts/w31-today-done-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest $GUARD scripts/w31-today-done-apply.py scripts/w31-today-done-guard.tpl.cjs scripts/w31-today-done-prep.sh"
echo "delete $OLD"
echo "patch /tmp/module-$N-w31-today-done.py"
