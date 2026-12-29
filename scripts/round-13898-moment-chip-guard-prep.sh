#!/bin/sh
# Round 13898 (w9-notes): re-apply the moments chip guard onto the base the lock holds.
set -e
cd /home/sandbox/work/video-player
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
python3 scripts/round-13898-moment-chip-guard-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-13898-moment-chip-guard.py "$BASE" tests/round13546-a-moment-name-is-not-shortened-on-the-way-in.browser.cjs docs/lane-notes/coverage.md docs/lane-notes.md rounds/NUMBERS.md scripts/round-13898-moment-chip-guard-apply.py scripts/round-13898-moment-chip-guard-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round13546-a-moment-name-is-not-shortened-on-the-way-in.browser.cjs docs/lane-notes/coverage.md docs/lane-notes.md rounds/NUMBERS.md scripts/round-13898-moment-chip-guard-apply.py scripts/round-13898-moment-chip-guard-prep.sh"
echo "patch /tmp/module-13898-moment-chip-guard.py"
