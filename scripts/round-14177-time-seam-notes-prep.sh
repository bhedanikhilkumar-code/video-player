#!/bin/sh
# Round 14177 (w9-notes): docs only - re-apply the two notes onto the base the lock holds.
set -e
cd /home/sandbox/work/video-player
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
python3 scripts/round-14177-time-seam-notes-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-14177-time-seam-notes.py "$BASE" docs/lane-notes/moments-notes-lyrics.md docs/lane-notes/coverage.md docs/lane-notes.md scripts/round-14177-time-seam-notes-apply.py scripts/round-14177-time-seam-notes-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files docs/lane-notes/moments-notes-lyrics.md docs/lane-notes/coverage.md docs/lane-notes.md scripts/round-14177-time-seam-notes-apply.py scripts/round-14177-time-seam-notes-prep.sh"
echo "patch /tmp/module-14177-time-seam-notes.py"
