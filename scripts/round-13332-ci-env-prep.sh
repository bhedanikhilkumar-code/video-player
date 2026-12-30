#!/bin/sh
# Round 13332 (w9): re-apply the CI environment layer onto the base the lock holds and print the plan land.py reads.
#
# Deterministic on the base it is given: every run fetches main itself, reads the base AFTER the fetch, resets, applies the
# same edit. The round declares no version - it touches the gate, its runner script and the workflow, not the player - so
# nothing is tagged or released by it.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-ci-env-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 "scripts/round-$N-ci-env-apply.py" || exit $?
TEST="tests/round$N-a-runner-says-skip-not-red.test.cjs"
[ -f "$TEST" ] || { echo "prep: the round's test is not in the tree: $TEST" >&2; exit 4; }
python3 scripts/mkpatch.py "/tmp/module-$N-ci-env.py" "$BASE" scripts/land.py scripts/ci-regressions.py .github/workflows/ci.yml "$TEST" "scripts/round-$N-ci-env-apply.py" "scripts/round-$N-ci-env-prep.sh" >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files scripts/land.py scripts/ci-regressions.py .github/workflows/ci.yml $TEST scripts/round-$N-ci-env-apply.py scripts/round-$N-ci-env-prep.sh"
echo "patch /tmp/module-$N-ci-env.py"
