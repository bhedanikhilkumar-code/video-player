#!/bin/sh
# Round 14028 (w9-notes): re-apply the refused-restore counter onto the base the lock holds.
set -e
cd /home/sandbox/work/video-player
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
OLD=$(git ls-files 'app-1.*.js')
python3 scripts/round-14028-restore-refused-write-apply.py || exit $?
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
python3 scripts/mkpatch.py /tmp/module-14028-restore-refused-write.py "$BASE" index.html "$NEW" "$OLD" scripts/bundles.manifest tests/round14028-a-restore-that-could-not-write-says-so.browser.cjs scripts/round-14028-restore-refused-write-apply.py scripts/round-14028-restore-refused-write-prep.sh rounds/NUMBERS.md docs/lane-notes/coverage.md docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest package.json tests/round14028-a-restore-that-could-not-write-says-so.browser.cjs scripts/round-14028-restore-refused-write-apply.py scripts/round-14028-restore-refused-write-prep.sh rounds/NUMBERS.md docs/lane-notes/coverage.md docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md"
echo "delete $OLD"
echo "patch /tmp/module-14028-restore-refused-write.py"
