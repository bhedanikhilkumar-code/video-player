#!/bin/sh
# Round 14084 (w9-notes): re-apply the palette's open check onto the base the lock holds.
set -e
cd /home/sandbox/work/video-player
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
OLD=$(git ls-files 'app-4.*.js')
python3 scripts/round-14084-search-opens-apply.py || exit $?
NEW=$(grep -o 'app-4\.[a-f0-9]*\.js' index.html | head -1)
python3 scripts/mkpatch.py /tmp/module-14084-search-opens.py "$BASE" index.html "$NEW" "$OLD" scripts/bundles.manifest tests/round14084-the-search-box-opens-on-a-first-visit.browser.cjs scripts/round-14084-search-opens-apply.py scripts/round-14084-search-opens-prep.sh rounds/NUMBERS.md docs/lane-notes/coverage.md docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md >/dev/null
# the landing writes its own version into package.json before this prep runs, so mkpatch cannot declare that
# file's base hash - the base is what the declaration has to come from (round 14084, refused without it).
PKGSHA=$(git show "$BASE":package.json | sha256sum | cut -d" " -f1)
printf 'BASEFILE_99 = "package.json %s"\n' "$PKGSHA" >> /tmp/module-14084-search-opens.py
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest package.json tests/round14084-the-search-box-opens-on-a-first-visit.browser.cjs scripts/round-14084-search-opens-apply.py scripts/round-14084-search-opens-prep.sh rounds/NUMBERS.md docs/lane-notes/coverage.md docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md"
echo "delete $OLD"
echo "patch /tmp/module-14084-search-opens.py"
