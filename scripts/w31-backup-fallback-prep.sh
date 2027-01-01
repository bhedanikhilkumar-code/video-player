#!/bin/sh
# Round NUM (w31): a backup names the route that always works. App round.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM to the claimed round number}"
BASE="${1:-$(git rev-parse HEAD)}"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[a-f0-9]*\.js' | head -1)
VP_NUM="$N" python3 scripts/w31-backup-fallback-apply.py || exit $?
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
GUARD="tests/round$N-a-backup-names-the-route-that-always-works.browser.cjs"
python3 scripts/mkpatch.py --declarations-only package.json "/tmp/module-$N-w31-backup.py" "$BASE" \
  index.html "$NEW" "$OLD" scripts/bundles.manifest \
  "$GUARD" scripts/w31-backup-fallback-apply.py scripts/w31-backup-fallback-guard.tpl.cjs scripts/w31-backup-fallback-prep.sh \
  tests/round10006-the-backup-says-what-it-saved-and-what-it-took.browser.cjs \
  tests/round11238-the-export-names-the-archive.browser.cjs \
  tests/round13616-the-backup-that-cannot-start-says-so.browser.cjs \
  tests/round14010-the-backup-names-the-store-it-could-not-read.browser.cjs \
  tests/round13619-the-automatic-backup-says-when-it-could-not.browser.cjs \
  scripts/guards/round10006-the-backup-says-what-it-saved-and-what-it-took.browser.cjs \
  scripts/guards/round11238-the-export-names-the-archive.browser.cjs \
  scripts/guards/round13616-the-backup-that-cannot-start-says-so.browser.cjs \
  scripts/guards/round14010-the-backup-names-the-store-it-could-not-read.browser.cjs \
  scripts/guards/round13619-the-automatic-backup-says-when-it-could-not.browser.cjs >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest package.json $GUARD scripts/w31-backup-fallback-apply.py scripts/w31-backup-fallback-guard.tpl.cjs scripts/w31-backup-fallback-prep.sh tests/round10006-the-backup-says-what-it-saved-and-what-it-took.browser.cjs tests/round11238-the-export-names-the-archive.browser.cjs tests/round13616-the-backup-that-cannot-start-says-so.browser.cjs tests/round14010-the-backup-names-the-store-it-could-not-read.browser.cjs tests/round13619-the-automatic-backup-says-when-it-could-not.browser.cjs scripts/guards"
echo "delete $OLD"
echo "patch /tmp/module-$N-w31-backup.py"
