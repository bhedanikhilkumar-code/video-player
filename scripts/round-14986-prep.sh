#!/bin/sh
set -e
cd "$(git rev-parse --show-toplevel)"
BASE="${VP_BASE:-${1:-$(git rev-parse HEAD)}}"
git reset --hard --quiet "$BASE"
python3 scripts/round-14986-14103-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-14986.py "$BASE" \
  tests/round14103-lock-wait-budget.test.cjs \
  scripts/round-14986-14103-apply.py scripts/round-14986-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round14103-lock-wait-budget.test.cjs scripts/round-14986-14103-apply.py scripts/round-14986-prep.sh"
echo "delete"
echo "patch /tmp/module-14986.py"
