#!/bin/sh
# Round 13873 (w9-notes): re-apply the a2hs toast guard's returning-visitor state onto the base the lock holds.
set -e
cd /home/sandbox/work/video-player
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
python3 scripts/round-13873-a2hs-guard-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-13873-a2hs-guard.py "$BASE" tests/round3330-toast-above-a2hs.browser.cjs docs/lane-notes/coverage.md docs/lane-notes.md rounds/NUMBERS.md scripts/round-13873-a2hs-guard-apply.py scripts/round-13873-a2hs-guard-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round3330-toast-above-a2hs.browser.cjs docs/lane-notes/coverage.md docs/lane-notes.md rounds/NUMBERS.md scripts/round-13873-a2hs-guard-apply.py scripts/round-13873-a2hs-guard-prep.sh"
echo "patch /tmp/module-13873-a2hs-guard.py"
