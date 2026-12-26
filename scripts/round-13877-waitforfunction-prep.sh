#!/bin/sh
# Round 13877 (w9-notes): re-apply the waitForFunction options sweep onto the base the lock holds.
set -e
cd /home/sandbox/work/video-player
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
python3 scripts/round-13877-waitforfunction-apply.py || exit $?
FILES=$(git status --porcelain | sed 's/^...//' | grep -v '/$' | grep -v '__pycache__' | tr '\n' ' ')
python3 scripts/mkpatch.py /tmp/module-13877-waitforfunction.py "$BASE" $FILES >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files $FILES"
echo "patch /tmp/module-13877-waitforfunction.py"
