#!/bin/sh
# Round 13846 (w9-notes): re-apply the watch-later and bin row ages onto the base the lock holds.
set -e
cd /home/sandbox/work/video-player
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true   # a killed landing leaves its allocated version here; start from the base's
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
python3 scripts/round-13846-rows-age-apply.py || exit $?
OLD=$(git ls-files 'app-1.*.js')
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
python3 scripts/mkpatch.py /tmp/module-13846-rows-age.py "$BASE" index.html "$NEW" "$OLD" scripts/bundles.manifest tests/round13846-the-watch-later-and-bin-rows-count-days-from-the-clock.browser.cjs scripts/round-13846-rows-age-apply.py scripts/round-13846-rows-age-prep.sh rounds/NUMBERS.md docs/lane-notes/moments-notes-lyrics.md docs/lane-notes/launching.md docs/lane-notes.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest package.json tests/round13846-the-watch-later-and-bin-rows-count-days-from-the-clock.browser.cjs scripts/round-13846-rows-age-apply.py scripts/round-13846-rows-age-prep.sh rounds/NUMBERS.md docs/lane-notes/moments-notes-lyrics.md docs/lane-notes/launching.md docs/lane-notes.md"
echo "delete $OLD"
echo "patch /tmp/module-13846-rows-age.py"
