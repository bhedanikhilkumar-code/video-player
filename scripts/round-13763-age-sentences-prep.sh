#!/bin/sh
# Round 13763 (w9-notes): re-apply the age-sentence repaint onto the base the lock holds.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true   # a killed landing leaves its allocated version here; start from the base's
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
python3 scripts/round-13763-age-sentences-apply.py || exit $?
OLD=$(git ls-files 'app-1.*.js')
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
python3 scripts/mkpatch.py /tmp/module-13763-age-sentences.py "$BASE" index.html "$NEW" "$OLD" scripts/bundles.manifest tests/round13763-the-age-sentences-read-the-clock-again.browser.cjs scripts/round-13763-age-sentences-apply.py scripts/round-13763-age-sentences-prep.sh rounds/NUMBERS.md docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest tests/round13763-the-age-sentences-read-the-clock-again.browser.cjs scripts/round-13763-age-sentences-apply.py scripts/round-13763-age-sentences-prep.sh rounds/NUMBERS.md docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md"
echo "delete $OLD"
echo "patch /tmp/module-13763-age-sentences.py"
