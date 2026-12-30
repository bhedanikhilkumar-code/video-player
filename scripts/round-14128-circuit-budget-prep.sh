#!/bin/sh
# Round 14128 (w9-notes): re-apply the guard repair onto the base the lock holds.
set -e
cd /home/sandbox/work/video-player
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
for f in app-*.js; do git ls-files --error-unmatch "$f" >/dev/null 2>&1 || rm -f "$f"; done
python3 scripts/round-14128-circuit-budget-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-14128-circuit-budget.py "$BASE" tests/round421-circuit.browser.cjs scripts/round-14128-circuit-budget-apply.py scripts/round-14128-circuit-budget-prep.sh docs/lane-notes/downloader.md docs/lane-notes/coverage.md docs/lane-notes.md rounds/NUMBERS.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round421-circuit.browser.cjs scripts/round-14128-circuit-budget-apply.py scripts/round-14128-circuit-budget-prep.sh docs/lane-notes/downloader.md docs/lane-notes/coverage.md docs/lane-notes.md rounds/NUMBERS.md"
echo "patch /tmp/module-14128-circuit-budget.py"
