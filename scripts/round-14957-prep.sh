#!/bin/sh
set -e
cd "$(git rev-parse --show-toplevel)"
BASE="${VP_BASE:-${1:-$(git rev-parse HEAD)}}"
git reset --hard --quiet "$BASE"
python3 scripts/round-14957-lock-scans-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-14957.py "$BASE" \
  tests/round12456-the-lock-goes-back-before-anything-else.test.cjs tests/round13753-merge-wait.test.cjs \
  scripts/round-14957-lock-scans-apply.py scripts/round-14957-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round12456-the-lock-goes-back-before-anything-else.test.cjs tests/round13753-merge-wait.test.cjs scripts/round-14957-lock-scans-apply.py scripts/round-14957-prep.sh"
echo "delete"
echo "patch /tmp/module-14957.py"
