#!/bin/sh
# Round 13924 (w9-notes): re-apply the caption-bar note guard's painted-note check onto the base the lock holds.
set -e
cd /home/sandbox/work/video-player
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
python3 scripts/round-13924-note-guard-paints-apply.py || exit $?
FILES="tests/round9273-the-note-never-sits-on-the-caption-bar.browser.cjs docs/lane-notes/coverage.md docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md rounds/NUMBERS.md scripts/round-13924-note-guard-paints-apply.py scripts/round-13924-note-guard-paints-prep.sh"
python3 scripts/mkpatch.py /tmp/module-13924-note-guard-paints.py "$BASE" $FILES >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files $FILES"
echo "patch /tmp/module-13924-note-guard-paints.py"
