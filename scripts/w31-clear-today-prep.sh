#!/bin/sh
# Round <N> (w31): Clear today keeps the rows the size set aside. App round.
set -e
cd "${VP_REPO:-$PWD}"
[ -f scripts/w31-clear-today-apply.py ] || cp /tmp/ct-apply.py scripts/w31-clear-today-apply.py
[ -f scripts/w31-clear-today-guard.tpl.cjs ] || cp /tmp/ct-g1.tpl.cjs scripts/w31-clear-today-guard.tpl.cjs
[ -f scripts/w31-today-order-guard.tpl.cjs ] || cp /tmp/ct-g2.tpl.cjs scripts/w31-today-order-guard.tpl.cjs
[ -f scripts/w31-clear-today-prep.sh ] || cp /tmp/ct-prep.sh scripts/w31-clear-today-prep.sh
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
VP_NUM="$N" python3 scripts/w31-clear-today-apply.py || exit $?
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
if [ "$NEW" = "$OLD" ]; then
  echo "round $N: already carries this round - printing the plan for this tree"
  G1="tests/round$N-clear-today-keeps-the-rows-the-size-set-aside.browser.cjs"
  G2="tests/round$N-todays-list-ticks-off-a-held-row.browser.cjs"
  BASE_OLD=$(git show HEAD:index.html | grep -o 'app-1\.[a-f0-9]*\.js' | head -1)
  GONE=""
  if [ -n "$BASE_OLD" ] && [ "$BASE_OLD" != "$NEW" ]; then
    git rm -f "$BASE_OLD" >/dev/null 2>&1 || true
    GONE="$BASE_OLD"
  fi
  BASE_NOW=$(git rev-parse HEAD)
  if [ -n "$GONE" ]; then
    python3 scripts/mkpatch.py --declarations-only "$GONE" "/tmp/module-$N-w31-clear-today.py" "$BASE_NOW" index.html "$NEW" "$GONE" scripts/bundles.manifest \
      "$G1" "$G2" scripts/w31-clear-today-apply.py scripts/w31-clear-today-guard.tpl.cjs scripts/w31-today-order-guard.tpl.cjs scripts/w31-clear-today-prep.sh >/dev/null 2>&1 \
      || { echo "round $N: mkpatch failed on the re-run" >&2; exit 8; }
  else
    python3 scripts/mkpatch.py "/tmp/module-$N-w31-clear-today.py" "$BASE_NOW" index.html "$NEW" scripts/bundles.manifest \
      "$G1" "$G2" scripts/w31-clear-today-apply.py scripts/w31-clear-today-guard.tpl.cjs scripts/w31-today-order-guard.tpl.cjs scripts/w31-clear-today-prep.sh >/dev/null 2>&1 \
      || { echo "round $N: mkpatch failed on the re-run" >&2; exit 8; }
  fi
  echo "base $BASE_NOW"
  echo "files index.html $NEW scripts/bundles.manifest $G1 $G2 scripts/w31-clear-today-apply.py scripts/w31-clear-today-guard.tpl.cjs scripts/w31-today-order-guard.tpl.cjs scripts/w31-clear-today-prep.sh"
  [ -n "$GONE" ] && echo "delete $GONE"
  echo "patch /tmp/module-$N-w31-clear-today.py"
  exit 0
fi
git rm -f "$OLD" >/dev/null 2>&1 || true
G1="tests/round$N-clear-today-keeps-the-rows-the-size-set-aside.browser.cjs"
G2="tests/round$N-todays-list-ticks-off-a-held-row.browser.cjs"
python3 scripts/mkpatch.py --declarations-only "$OLD" "/tmp/module-$N-w31-clear-today.py" "$BASE" \
  index.html "$NEW" "$OLD" scripts/bundles.manifest \
  "$G1" "$G2" scripts/w31-clear-today-apply.py scripts/w31-clear-today-guard.tpl.cjs scripts/w31-today-order-guard.tpl.cjs scripts/w31-clear-today-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest $G1 $G2 scripts/w31-clear-today-apply.py scripts/w31-clear-today-guard.tpl.cjs scripts/w31-today-order-guard.tpl.cjs scripts/w31-clear-today-prep.sh"
echo "delete $OLD"
echo "patch /tmp/module-$N-w31-clear-today.py"
