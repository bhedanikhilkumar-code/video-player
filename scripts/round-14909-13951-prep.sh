#!/bin/sh
set -e
cd "$(git rev-parse --show-toplevel)"
BASE="${VP_BASE:-${1:-$(git rev-parse HEAD)}}"
git reset --hard --quiet "$BASE"
python3 scripts/round-14909-13951-fixture-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-14909.py "$BASE" \
  tests/round13951-a-trim-is-measured-after-the-cut_test.py \
  scripts/round-14909-13951-fixture-apply.py scripts/round-14909-13951-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round13951-a-trim-is-measured-after-the-cut_test.py scripts/round-14909-13951-fixture-apply.py scripts/round-14909-13951-prep.sh"
echo "delete"
echo "patch /tmp/module-14909.py"
