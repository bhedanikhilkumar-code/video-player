#!/bin/sh
# Round 13730 (w9-notes): re-apply the unfinished-sync sentence onto the base the lock holds.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 scripts/round-13730-unfinished-sync-apply.py || exit $?
# (the apply already drops a stale untracked bundle before relinking; a sweep here would delete the bundle it just made)
OLD=$(git ls-files 'app-1.*.js')
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
python3 scripts/mkpatch.py /tmp/module-13730-unfinished-sync.py "$BASE" index.html "$NEW" "$OLD" scripts/bundles.manifest tests/round13730-an-unfinished-sync-says-what-it-dropped.browser.cjs scripts/round-13730-unfinished-sync-apply.py scripts/round-13730-unfinished-sync-prep.sh rounds/NUMBERS.md docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest tests/round13730-an-unfinished-sync-says-what-it-dropped.browser.cjs scripts/round-13730-unfinished-sync-apply.py scripts/round-13730-unfinished-sync-prep.sh rounds/NUMBERS.md docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md"
echo "delete $OLD"
echo "patch /tmp/module-13730-unfinished-sync.py"
