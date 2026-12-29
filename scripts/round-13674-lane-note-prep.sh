#!/bin/sh
# Round 13674 (w9-notes): re-apply the lane note onto the base the lock holds.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 scripts/round-13674-lane-note-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-13674-lane-note.py "$BASE" docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md scripts/round-13674-lane-note-apply.py scripts/round-13674-lane-note-prep.sh rounds/NUMBERS.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md scripts/round-13674-lane-note-apply.py scripts/round-13674-lane-note-prep.sh rounds/NUMBERS.md"
echo "patch /tmp/module-13674-lane-note.py"
