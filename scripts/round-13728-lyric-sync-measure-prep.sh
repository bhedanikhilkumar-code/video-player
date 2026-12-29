#!/bin/sh
# Round 13728 (w9-notes): re-apply the lyric-sync measure onto the base the lock holds.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 scripts/round-13728-lyric-sync-measure-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-13728-lyric-sync-measure.py "$BASE" tests/round13728-a-saved-lyric-line-lands-on-its-moment.browser.cjs docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md scripts/round-13728-lyric-sync-measure-apply.py scripts/round-13728-lyric-sync-measure-prep.sh rounds/NUMBERS.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round13728-a-saved-lyric-line-lands-on-its-moment.browser.cjs docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md scripts/round-13728-lyric-sync-measure-apply.py scripts/round-13728-lyric-sync-measure-prep.sh rounds/NUMBERS.md"
echo "patch /tmp/module-13728-lyric-sync-measure.py"
