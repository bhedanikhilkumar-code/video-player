#!/bin/sh
# Round 13715 (w9-notes): re-apply the lyrics sync hint round.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 scripts/round-13715-sync-hint-apply.py || exit $?
for f in app-1.*.js; do git ls-files --error-unmatch "$f" >/dev/null 2>&1 || rm -f "$f"; done
OLD=$(git ls-files 'app-1.*.js')
node scripts/vp-relink.cjs "$OLD" >/dev/null || exit $?
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
python3 scripts/mkpatch.py /tmp/module-13715-sync-hint.py "$BASE" index.html "$NEW" "$OLD" scripts/bundles.manifest tests/round13715-the-lyrics-card-says-why-sync-needs-a-saved-video.browser.cjs scripts/round-13715-sync-hint-apply.py scripts/round-13715-sync-hint-prep.sh rounds/NUMBERS.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest tests/round13715-the-lyrics-card-says-why-sync-needs-a-saved-video.browser.cjs scripts/round-13715-sync-hint-apply.py scripts/round-13715-sync-hint-prep.sh rounds/NUMBERS.md"
echo "delete $OLD"
echo "patch /tmp/module-13715-sync-hint.py"
