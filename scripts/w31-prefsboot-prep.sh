#!/bin/sh
# Round <N> (w31): a blocked prefs write does not stop the app. App round.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM to the claimed round number}"
BASE="${1:-${VP_TREE_BASE:-${VP_BASE:-$(git rev-parse HEAD)}}}"
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
# the base is the tip this landing commits on: reset to it so a second run (a re-apply) starts from the same tree
git reset -q --hard "$BASE" || { echo "round $N: could not reset to $BASE"; exit 1; }
KEEP=$(grep -o 'app-[0-9]*\.[a-f0-9]*\.js' index.html | sort -u | tr '\n' ' ')
for f in app-*.js; do
  [ -f "$f" ] || continue
  case " $KEEP " in *" $f "*) ;; *) echo "sweep $f"; rm -f "$f";; esac
done
OLD=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
[ -n "$OLD" ] || { echo "round $N: index.html names no app-1 bundle"; exit 1; }
VP_NUM="$N" python3 scripts/w31-prefsboot-apply.py || exit $?
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
if [ "$NEW" = "$OLD" ]; then echo "round $N: already carries this round - nothing to do"; exit 0; fi
git rm -f "$OLD" >/dev/null 2>&1 || true
G1="tests/round$N-a-blocked-prefs-write-does-not-stop-the-app.browser.cjs"
python3 scripts/mkpatch.py --declarations-only "$OLD" "/tmp/module-$N-w31-prefsboot.py" "$BASE" \
  index.html "$NEW" "$OLD" scripts/bundles.manifest \
  "$G1" scripts/w31-prefsboot-apply.py scripts/w31-prefsboot-guard.tpl.cjs scripts/w31-prefsboot-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest $G1 scripts/w31-prefsboot-apply.py scripts/w31-prefsboot-guard.tpl.cjs scripts/w31-prefsboot-prep.sh"
echo "delete $OLD"
echo "patch /tmp/module-$N-w31-prefsboot.py"
