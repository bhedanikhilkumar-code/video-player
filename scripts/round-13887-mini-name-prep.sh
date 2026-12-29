#!/bin/sh
# Round 13887 (w9-notes): re-apply the mini bar guard's name precedence onto the base the lock holds.
set -e
cd /home/sandbox/work/video-player
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
python3 scripts/round-13887-mini-name-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-13887-mini-name.py "$BASE" tests/round12532-lane13-the-mini-player-follows-the-queue.browser.cjs rounds/NUMBERS.md scripts/round-13887-mini-name-apply.py scripts/round-13887-mini-name-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round12532-lane13-the-mini-player-follows-the-queue.browser.cjs rounds/NUMBERS.md scripts/round-13887-mini-name-apply.py scripts/round-13887-mini-name-prep.sh"
echo "patch /tmp/module-13887-mini-name.py"
