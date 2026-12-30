#!/bin/sh
# Round 13671 (w9-notes): re-apply the note-limit round onto the base the lock holds.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 scripts/round-13671-note-limit-apply.py || exit $?
OLD=$(ls app-1.*.js)
# A previous attempt leaves its untracked bundle behind, and two app-1 files make the patch ambiguous.
for f in app-1.*.js; do git ls-files --error-unmatch "$f" >/dev/null 2>&1 || rm -f "$f"; done
OLD=$(ls app-1.*.js)
node scripts/vp-relink.cjs "$OLD" >/dev/null || exit $?
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
python3 scripts/mkpatch.py /tmp/module-13671-note-limit.py "$BASE" index.html "$NEW" "$OLD" scripts/bundles.manifest tests/round13660-a-note-over-the-limit-says-so.browser.cjs scripts/round-13671-note-limit-apply.py scripts/round-13671-note-limit-prep.sh rounds/NUMBERS.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest tests/round13660-a-note-over-the-limit-says-so.browser.cjs scripts/round-13671-note-limit-apply.py scripts/round-13671-note-limit-prep.sh rounds/NUMBERS.md"
echo "delete $OLD"
echo "patch /tmp/module-13671-note-limit.py"
