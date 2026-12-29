#!/bin/sh
set -e
cd "$(git rev-parse --show-toplevel)"
BASE="${VP_BASE:-${1:-$(git rev-parse HEAD)}}"
git reset --hard --quiet "$BASE"
python3 scripts/round-14941-lock-guards-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-14941.py "$BASE" \
  tests/round13739-self-lock.test.cjs tests/round13741-lock-wait-over-git.test.cjs \
  scripts/round-14941-lock-guards-apply.py scripts/round-14941-lock-guards-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round13739-self-lock.test.cjs tests/round13741-lock-wait-over-git.test.cjs scripts/round-14941-lock-guards-apply.py scripts/round-14941-lock-guards-prep.sh"
echo "delete"
echo "patch /tmp/module-14941.py"
