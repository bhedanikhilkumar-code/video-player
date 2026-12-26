#!/bin/sh
# Round 13902 (w9-notes): re-apply the note's visible-strip lift onto the base the lock holds.
set -e
cd /home/sandbox/work/video-player
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
OLD=$(git ls-files 'app-5.*.js')
python3 scripts/round-13902-note-clears-what-it-can-see-apply.py || exit $?
NEW=$(grep -o 'app-5\.[a-f0-9]*\.js' index.html | head -1)
python3 scripts/mkpatch.py /tmp/module-13902-note-clears-what-it-can-see.py "$BASE" index.html "$NEW" "$OLD" scripts/bundles.manifest tests/round13902-the-note-clears-what-it-can-see.browser.cjs scripts/round-13902-note-clears-what-it-can-see-apply.py scripts/round-13902-note-clears-what-it-can-see-prep.sh rounds/NUMBERS.md docs/lane-notes/coverage.md docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest package.json tests/round13902-the-note-clears-what-it-can-see.browser.cjs scripts/round-13902-note-clears-what-it-can-see-apply.py scripts/round-13902-note-clears-what-it-can-see-prep.sh rounds/NUMBERS.md docs/lane-notes/coverage.md docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md"
echo "delete $OLD"
echo "patch /tmp/module-13902-note-clears-what-it-can-see.py"
