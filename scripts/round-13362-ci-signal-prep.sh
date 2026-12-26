#!/bin/sh
# Round 13362 (w9): re-apply the CI signal round onto the base the lock holds and print the plan land.py reads.
#
# Deterministic on the base it is given: every run fetches main itself, reads the base AFTER the fetch, resets, applies the
# same edit. The round declares no version - it touches the gate's own machinery, not the player.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-ci-signal-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 "scripts/round-$N-ci-signal-apply.py" || exit $?
TEST="tests/round$N-a-superseded-run-is-neutral.test.cjs"
[ -f "$TEST" ] || { echo "prep: the round's test is not in the tree: $TEST" >&2; exit 4; }
python3 scripts/mkpatch.py "/tmp/module-$N-ci-signal.py" "$BASE" .github/workflows/ci.yml scripts/ci-summary.py scripts/round-$N-ci-summary.py "$TEST" "scripts/round-$N-ci-signal-apply.py" "scripts/round-$N-ci-signal-prep.sh" >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files .github/workflows/ci.yml scripts/ci-summary.py scripts/round-$N-ci-summary.py $TEST scripts/round-$N-ci-signal-apply.py scripts/round-$N-ci-signal-prep.sh"
echo "patch /tmp/module-$N-ci-signal.py"
