#!/bin/sh
# Round NUM (w31): the picker says how many copies it left out. App round: package.json belongs in --files, and the bundle
# it replaces goes into the patch module so the gate gets a whole-file deletion line.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM to the claimed round number}"
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
OLD=$(git show HEAD:index.html | grep -o 'app-3\.[a-f0-9]*\.js' | head -1)
VP_NUM="$N" python3 scripts/w31-pick-repeats-apply.py || exit $?
NEW=$(grep -o 'app-3\.[a-f0-9]*\.js' index.html | head -1)
GUARD="tests/round$N-the-picker-says-how-many-copies-it-left-out.browser.cjs"
python3 scripts/mkpatch.py "/tmp/module-$N-w31-pick.py" "$BASE" \
  index.html "$NEW" "$OLD" scripts/bundles.manifest \
  "$GUARD" scripts/w31-pick-repeats-apply.py scripts/w31-pick-repeats-guard.tpl.cjs \
  scripts/w31-pick-repeats-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest package.json $GUARD scripts/w31-pick-repeats-apply.py scripts/w31-pick-repeats-guard.tpl.cjs scripts/w31-pick-repeats-prep.sh"
echo "delete $OLD"
echo "patch /tmp/module-$N-w31-pick.py"
