#!/bin/sh
# Round 14902 (w29, tooling): round13940's fake site hands back real bytes.
set -e
cd "$(git rev-parse --show-toplevel)"
BASE="${VP_BASE:-${1:-$(git rev-parse HEAD)}}"
git reset --hard --quiet "$BASE"
python3 scripts/round-14902-13940-fixture-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-14902.py "$BASE" \
  tests/round13940-captions-travel-with-the-file_test.py \
  scripts/round-14902-13940-fixture-apply.py scripts/round-14902-13940-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round13940-captions-travel-with-the-file_test.py scripts/round-14902-13940-fixture-apply.py scripts/round-14902-13940-prep.sh"
echo "delete"
echo "patch /tmp/module-14902.py"
