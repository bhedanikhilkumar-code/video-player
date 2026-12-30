#!/bin/sh
# Round NUM (w29): the share card still says what it will send after the copy. App round, bundle renamed.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM to the claimed round number}"
BASE="${VP_TREE_BASE:-${VP_BASE:-$(git rev-parse HEAD)}}"
VP_NUM="$N" python3 scripts/w29-share-say-apply.py || exit $?
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
GUARD="tests/round$N-the-share-card-says-what-was-copied.browser.cjs"
sed "s/%NUM%/$N/g" scripts/w29-share-say-guard.tpl.cjs > "$GUARD"
rm -rf tests/fixtures/__pycache__ scripts/__pycache__
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[a-f0-9]*\.js' | head -1)
python3 scripts/mkpatch.py --declarations-only package.json "/tmp/module-$N-w29-share-say.py" "$BASE" \
  index.html "$NEW" "$OLD" scripts/bundles.manifest package.json \
  "$GUARD" scripts/w29-share-say-apply.py scripts/w29-share-say-guard.tpl.cjs scripts/w29-share-say-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
for f in index.html "$NEW" scripts/bundles.manifest package.json "$GUARD" scripts/w29-share-say-apply.py scripts/w29-share-say-guard.tpl.cjs scripts/w29-share-say-prep.sh; do echo "files $f"; done
echo "delete $OLD"
echo "patch /tmp/module-$N-w29-share-say.py"
