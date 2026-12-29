#!/bin/sh
cp -f /tmp/cd-apply.py scripts/w31-copy-day-apply.py
cp -f /tmp/cd-g1.tpl.cjs scripts/w31-copy-day-guard.tpl.cjs
cp -f /tmp/cd2-prep.sh scripts/w31-copy-day-prep.sh
# Round <N> (w31): Trim old history reaches the rows the size set aside. App round.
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
VP_NUM="$N" python3 scripts/w31-copy-day-apply.py || exit $?
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
if [ "$NEW" = "$OLD" ]; then echo "round $N: already carries this round - nothing to do"; exit 0; fi
git rm -f "$OLD" >/dev/null 2>&1 || true
G1="tests/round$N-copy-this-day-copies-the-rows-the-size-set-aside.browser.cjs"
python3 scripts/mkpatch.py --declarations-only "$OLD" "/tmp/module-$N-w31-copy-day.py" "$BASE" \
  index.html "$NEW" "$OLD" scripts/bundles.manifest \
  "$G1" scripts/w31-copy-day-apply.py scripts/w31-copy-day-guard.tpl.cjs scripts/w31-copy-day-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest $G1 scripts/w31-copy-day-apply.py scripts/w31-copy-day-guard.tpl.cjs scripts/w31-copy-day-prep.sh"
echo "delete $OLD"
echo "patch /tmp/module-$N-w31-copy-day.py"
