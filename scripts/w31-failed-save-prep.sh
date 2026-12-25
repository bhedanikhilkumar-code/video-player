#!/bin/sh
# Round NUM (w31): re-apply the failed-save sentence onto the base the lock holds.
# VP_NUM must carry the claimed number; VP_REPO is the tree (defaults to the current directory).
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM to the claimed round number}"
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
OLD1=$(git ls-files 'app-1.*.js')
OLD3=$(git ls-files 'app-3.*.js')
VP_NUM="$N" python3 scripts/w31-failed-save-apply.py || exit $?
NEW1=$(git ls-files -o --exclude-standard 'app-1.*.js' | head -1)
NEW3=$(git ls-files -o --exclude-standard 'app-3.*.js' | head -1)
GUARD="tests/round$N-a-failed-save-does-not-blame-the-clipboard.browser.cjs"
python3 scripts/mkpatch.py "/tmp/module-$N-w31-failed-save.py" "$BASE" \
  index.html "$NEW1" "$NEW3" scripts/bundles.manifest \
  "$GUARD" scripts/w31-failed-save-apply.py scripts/w31-failed-save-guard.tpl.cjs \
  scripts/w31-failed-save-prep.sh docs/lane-notes.md docs/lane-notes/w31.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW1 $NEW3 scripts/bundles.manifest package.json $GUARD scripts/w31-failed-save-apply.py scripts/w31-failed-save-guard.tpl.cjs scripts/w31-failed-save-prep.sh docs/lane-notes.md docs/lane-notes/w31.md"
echo "delete $OLD1 $OLD3"
echo "patch /tmp/module-$N-w31-failed-save.py"
