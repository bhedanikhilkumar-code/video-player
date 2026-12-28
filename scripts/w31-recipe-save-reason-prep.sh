#!/bin/sh
# Round NUM (w31): the save chip names the reasons that can actually stop it. App round: package.json belongs in --files.
# VP_NUM must carry the claimed number; VP_REPO is the tree (defaults to the current directory).
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM to the claimed round number}"
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[a-f0-9]*\.js' | head -1)
VP_NUM="$N" python3 scripts/w31-recipe-save-reason-apply.py || exit $?
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
GUARD="tests/round$N-the-save-chip-names-a-limit-that-can-fire.test.cjs"
python3 scripts/mkpatch.py "/tmp/module-$N-w31-recipe.py" "$BASE" \
  index.html "$NEW" scripts/bundles.manifest \
  "$GUARD" scripts/w31-recipe-save-reason-apply.py scripts/w31-recipe-save-reason-guard.tpl.cjs \
  scripts/w31-recipe-save-reason-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest package.json $GUARD scripts/w31-recipe-save-reason-apply.py scripts/w31-recipe-save-reason-guard.tpl.cjs scripts/w31-recipe-save-reason-prep.sh"
echo "delete $OLD"
echo "patch /tmp/module-$N-w31-recipe.py"
