#!/bin/sh
# Round 13740 (w9-notes): re-apply the restore-chip age onto the base the lock holds.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 scripts/round-13740-restore-chip-age-apply.py || exit $?
OLD=$(git ls-files 'app-1.*.js')
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
python3 scripts/mkpatch.py /tmp/module-13740-restore-chip-age.py "$BASE" index.html "$NEW" "$OLD" scripts/bundles.manifest tests/round13740-the-cleared-recently-chip-says-how-long-ago.browser.cjs scripts/round-13740-restore-chip-age-apply.py scripts/round-13740-restore-chip-age-prep.sh rounds/NUMBERS.md docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest tests/round13740-the-cleared-recently-chip-says-how-long-ago.browser.cjs scripts/round-13740-restore-chip-age-apply.py scripts/round-13740-restore-chip-age-prep.sh rounds/NUMBERS.md docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md"
echo "delete $OLD"
echo "patch /tmp/module-13740-restore-chip-age.py"
