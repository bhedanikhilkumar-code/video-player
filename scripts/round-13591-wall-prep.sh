#!/bin/sh
# Round 13591 (w9-notes): re-apply the sweep's wall report onto the base the lock holds and print the plan land.py reads.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 scripts/round-13591-wall-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-13591-wall.py "$BASE" scripts/sweep-guards.py tests/round13579-the-sweeps-wall-cannot-decide-a-guard.test.cjs scripts/round-13591-wall-apply.py scripts/round-13591-wall-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files scripts/sweep-guards.py tests/round13579-the-sweeps-wall-cannot-decide-a-guard.test.cjs scripts/round-13591-wall-apply.py scripts/round-13591-wall-prep.sh"
echo "patch /tmp/module-13591-wall.py"
