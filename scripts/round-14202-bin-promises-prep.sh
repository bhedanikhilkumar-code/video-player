#!/bin/sh
# Round 14202 (w9-notes): re-apply the bin guard onto the base the lock holds.
set -e
cd /home/sandbox/work/video-player
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
python3 scripts/round-14202-bin-promises-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-14202-bin-promises.py "$BASE" tests/round14202-the-bin-keeps-its-three-promises.browser.cjs scripts/round-14202-bin-promises-apply.py scripts/round-14202-bin-promises-prep.sh docs/lane-notes/coverage.md docs/lane-notes.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round14202-the-bin-keeps-its-three-promises.browser.cjs scripts/round-14202-bin-promises-apply.py scripts/round-14202-bin-promises-prep.sh docs/lane-notes/coverage.md docs/lane-notes.md"
echo "patch /tmp/module-14202-bin-promises.py"
