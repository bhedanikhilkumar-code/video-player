#!/bin/sh
# Round 14161 (w9-notes): re-apply the calendar line onto the base the lock holds.
set -e
cd /home/sandbox/work/video-player
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
for f in app-*.js; do git ls-files --error-unmatch "$f" >/dev/null 2>&1 || rm -f "$f"; done
OLD_B=$(git ls-files 'app-*.js' | xargs grep -l 'info.textContent = (p.list.length === 1' | head -1)
python3 scripts/round-14161-calendar-line-apply.py || exit $?
NEW_B=$(ls app-*.js | xargs grep -l 'Round 14161 (w9-notes): an empty list promised' | head -1)
python3 scripts/mkpatch.py /tmp/module-14161-calendar-line.py "$BASE" index.html "$NEW_B" "$OLD_B" scripts/bundles.manifest tests/round14161-the-calendar-line-says-there-is-nothing-to-schedule.browser.cjs scripts/round-14161-calendar-line-apply.py scripts/round-14161-calendar-line-prep.sh rounds/NUMBERS.md docs/lane-notes/coverage.md docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW_B scripts/bundles.manifest tests/round14161-the-calendar-line-says-there-is-nothing-to-schedule.browser.cjs scripts/round-14161-calendar-line-apply.py scripts/round-14161-calendar-line-prep.sh rounds/NUMBERS.md docs/lane-notes/coverage.md docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md"
echo "delete $OLD_B"
echo "patch /tmp/module-14161-calendar-line.py"
