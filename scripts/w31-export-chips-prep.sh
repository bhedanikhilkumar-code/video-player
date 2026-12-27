#!/bin/sh
# Round NUM (w31): the settings and one-list exports name the chip that copies their file. App round.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM to the claimed round number}"
BASE="${1:-$(git rev-parse HEAD)}"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[a-f0-9]*\.js' | head -1)
VP_NUM="$N" python3 scripts/w31-export-chips-apply.py || exit $?
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
GUARD="tests/round$N-the-settings-and-list-exports-name-the-chip-that-copies-them.browser.cjs"
python3 scripts/mkpatch.py --declarations-only package.json "/tmp/module-$N-w31-chips.py" "$BASE" \
  index.html "$NEW" "$OLD" scripts/bundles.manifest \
  "$GUARD" scripts/w31-export-chips-apply.py scripts/w31-export-chips-guard.tpl.cjs scripts/w31-export-chips-prep.sh \
  tests/round9787-one-video-saved.browser.cjs scripts/guards/round9787-one-video-saved.browser.cjs >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest package.json $GUARD scripts/w31-export-chips-apply.py scripts/w31-export-chips-guard.tpl.cjs scripts/w31-export-chips-prep.sh tests/round9787-one-video-saved.browser.cjs scripts/guards/round9787-one-video-saved.browser.cjs"
echo "delete $OLD"
echo "patch /tmp/module-$N-w31-chips.py"
