#!/bin/sh
# Round 13577 (w9-notes): re-apply the names-map anchor fix onto the base the lock holds.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 scripts/round-13577-names-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-13577-names.py "$BASE" tests/round9195-every-store-the-reset-clears-has-a-name.test.cjs scripts/round-13577-names-apply.py scripts/round-13577-names-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round9195-every-store-the-reset-clears-has-a-name.test.cjs scripts/round-13577-names-apply.py scripts/round-13577-names-prep.sh"
echo "patch /tmp/module-13577-names.py"
