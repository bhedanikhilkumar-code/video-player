#!/bin/sh
# Round 13644 (w9-notes): re-apply round8538's re-pin onto the base the lock holds.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 scripts/round-13644-8538-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-13644-8538.py "$BASE" tests/round8538-the-sweep-says-what-else-was-running.test.cjs scripts/round-13644-8538-apply.py scripts/round-13644-8538-prep.sh rounds/NUMBERS.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round8538-the-sweep-says-what-else-was-running.test.cjs scripts/round-13644-8538-apply.py scripts/round-13644-8538-prep.sh rounds/NUMBERS.md"
echo "patch /tmp/module-13644-8538.py"
