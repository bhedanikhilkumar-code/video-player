#!/bin/sh
set -e
cd "$(git rev-parse --show-toplevel)"
BASE="${VP_BASE:-${1:-$(git rev-parse HEAD)}}"
git reset --hard --quiet "$BASE"
python3 scripts/round-14950-11613-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-14950.py "$BASE" \
  tests/round11613-the-abandoned-branch-has-its-root.test.cjs \
  scripts/round-14950-11613-apply.py scripts/round-14950-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round11613-the-abandoned-branch-has-its-root.test.cjs scripts/round-14950-11613-apply.py scripts/round-14950-prep.sh"
echo "delete"
echo "patch /tmp/module-14950.py"
