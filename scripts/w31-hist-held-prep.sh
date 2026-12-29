#!/bin/sh
# Round NUM (w31): the history cap line says where the older rows are. App round.
#
# The landing runs a prep twice (the second time on the moved base), so this starts from the tree it is given and takes
# out any bundle index.html does not name before it builds one - a leftover bundle is "the tree carries 2 bundles
# numbered app-1" and the landing stops. package.json is not touched or declared here: land.py writes the version.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM to the claimed round number}"
BASE="${1:-${VP_BASE:-$(git rev-parse HEAD)}}"
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
KEEP=$(grep -o 'app-[0-9]*\.[a-f0-9]*\.js' index.html | sort -u | tr '\n' ' ')
for f in app-*.js; do
  [ -f "$f" ] || continue
  case " $KEEP " in *" $f "*) ;; *) echo "sweep $f"; rm -f "$f";; esac
done
OLD=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
[ -n "$OLD" ] || { echo "round $N: index.html names no app-1 bundle"; exit 1; }
VP_NUM="$N" python3 scripts/w31-hist-held-apply.py || exit $?
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
GUARD="tests/round$N-the-history-cap-line-says-where-the-older-rows-are.browser.cjs"
python3 scripts/mkpatch.py "/tmp/module-$N-w31-hist-held.py" "$BASE" \
  index.html "$NEW" "$OLD" scripts/bundles.manifest \
  "$GUARD" tests/round13743-the-history-cap-note-names-the-rows-it-keeps.browser.cjs tests/round10059-the-history-list-says-what-it-keeps.browser.cjs scripts/w31-hist-held-apply.py scripts/w31-hist-held-guard.tpl.cjs scripts/w31-hist-held-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest $GUARD tests/round13743-the-history-cap-note-names-the-rows-it-keeps.browser.cjs tests/round10059-the-history-list-says-what-it-keeps.browser.cjs scripts/w31-hist-held-apply.py scripts/w31-hist-held-guard.tpl.cjs scripts/w31-hist-held-prep.sh"
echo "delete $OLD"
echo "patch /tmp/module-$N-w31-hist-held.py"
