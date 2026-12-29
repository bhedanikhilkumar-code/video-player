#!/bin/sh
# Round 13394 (w9): re-apply the always() fix onto the base the lock holds and print the plan land.py reads.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-always-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 "scripts/round-$N-always-apply.py" || exit $?
TEST="tests/round$N-a-job-behind-a-skippable-job-always-runs.test.cjs"
[ -f "$TEST" ] || { echo "prep: the round's test is not in the tree: $TEST" >&2; exit 4; }
python3 scripts/mkpatch.py "/tmp/module-$N-always.py" "$BASE" .github/workflows/ci.yml "$TEST" "scripts/round-$N-always-apply.py" "scripts/round-$N-always-prep.sh" >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files .github/workflows/ci.yml $TEST scripts/round-$N-always-apply.py scripts/round-$N-always-prep.sh"
echo "patch /tmp/module-$N-always.py"
