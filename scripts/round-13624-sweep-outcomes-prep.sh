#!/bin/sh
# Round 13624 (w9-notes): re-apply round8577's re-pin onto the base the lock holds.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 scripts/round-13624-sweep-outcomes-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-13624-sweep.py "$BASE" tests/round8577-a-timeout-is-not-a-red-and-the-width-is-the-box.test.cjs scripts/round-13624-sweep-outcomes-apply.py scripts/round-13624-sweep-outcomes-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round8577-a-timeout-is-not-a-red-and-the-width-is-the-box.test.cjs scripts/round-13624-sweep-outcomes-apply.py scripts/round-13624-sweep-outcomes-prep.sh"
echo "patch /tmp/module-13624-sweep.py"
