#!/bin/sh
# Round 13657 (w9-notes): re-apply round8567's re-pin onto the base the lock holds.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 scripts/round-13657-8567-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-13657-8567.py "$BASE" tests/round8567-the-nightly-runs-a-sample-of-browser-guards.test.cjs scripts/round-13657-8567-apply.py scripts/round-13657-8567-prep.sh rounds/NUMBERS.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round8567-the-nightly-runs-a-sample-of-browser-guards.test.cjs scripts/round-13657-8567-apply.py scripts/round-13657-8567-prep.sh rounds/NUMBERS.md"
echo "patch /tmp/module-13657-8567.py"
