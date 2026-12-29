#!/bin/sh
# Round 14104 (w9-notes): re-apply the two finder rows onto the base the lock holds.
set -e
cd /home/sandbox/work/video-player
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
# a bundle left behind by an earlier attempt is not this tree's, and it makes check-bundles fail for a reason that
# looks nothing like the cause - the reset does not touch untracked files, so they go here.
for f in app-*.js; do git ls-files --error-unmatch "$f" >/dev/null 2>&1 || rm -f "$f"; done
OLD_A1=$(git ls-files 'app-1.*.js')
OLD_A4=$(git ls-files 'app-4.*.js')
python3 scripts/round-14104-finder-offline-chips-apply.py || exit $?
NEW_A1=$(ls app-1.*.js | head -1)
NEW_A4=$(ls app-4.*.js | head -1)
python3 scripts/mkpatch.py /tmp/module-14104-finder-offline-chips.py "$BASE" index.html "$NEW_A1" "$NEW_A4" "$OLD_A1" "$OLD_A4" scripts/bundles.manifest tests/round14104-the-finder-reaches-the-offline-chips.browser.cjs scripts/round-14104-finder-offline-chips-apply.py scripts/round-14104-finder-offline-chips-prep.sh rounds/NUMBERS.md docs/lane-notes/coverage.md docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW_A1 $NEW_A4 scripts/bundles.manifest package.json tests/round14104-the-finder-reaches-the-offline-chips.browser.cjs scripts/round-14104-finder-offline-chips-apply.py scripts/round-14104-finder-offline-chips-prep.sh rounds/NUMBERS.md docs/lane-notes/coverage.md docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md"
echo "delete $OLD_A1 $OLD_A4"
echo "patch /tmp/module-14104-finder-offline-chips.py"
