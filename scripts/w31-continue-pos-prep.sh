#!/bin/sh
# Round <N> (w31): Remove and Keep reach the rows the search drew from beyond the size. App round.
set -e
cd "${VP_REPO:-$PWD}"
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
VP_NUM="$N" python3 scripts/w31-continue-pos-apply.py || exit $?
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
if [ "$NEW" = "$OLD" ]; then
  # Already applied in this tree: the lander runs this prep a second time on its own copy and needs the same plan
  # lines every time, so the base's own bundle is what gets deleted and nothing is applied twice. A prep that only
  # says "nothing to do" here aborts the reapply.
  echo "round $N: already carries this round"
  OLD=$(git show "$BASE:index.html" 2>/dev/null | grep -o 'app-1\.[a-f0-9]*\.js' | head -1)
  [ -n "$OLD" ] || { echo "round $N: cannot read the base's bundle name from $BASE"; exit 1; }
else
  git rm -f "$OLD" >/dev/null 2>&1 || true
fi
G1="tests/round$N-remove-from-continue-takes-the-row-off-the-card.browser.cjs"
python3 scripts/mkpatch.py --declarations-only "$OLD" "/tmp/module-$N-w31-continue-pos.py" "$BASE" \
  index.html "$NEW" "$OLD" scripts/bundles.manifest \
  "$G1" scripts/w31-continue-pos-apply.py scripts/w31-continue-pos-guard.tpl.cjs scripts/w31-continue-pos-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest $G1 scripts/w31-continue-pos-apply.py scripts/w31-continue-pos-guard.tpl.cjs scripts/w31-continue-pos-prep.sh"
echo "delete $OLD"
echo "patch /tmp/module-$N-w31-continue-pos.py"
