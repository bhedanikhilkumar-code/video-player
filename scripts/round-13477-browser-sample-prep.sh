#!/bin/sh
# Round 13477 (w9): re-apply the browser-sample round onto the base the lock holds and print the plan land.py reads.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-browser-sample-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 "scripts/round-$N-browser-sample-apply.py" || exit $?
python3 scripts/mkpatch.py "/tmp/module-$N-browser-sample.py" "$BASE" .github/workflows/browser-sample.yml "tests/round$N-the-browser-sample-runs-nightly.test.cjs" tests/round13475-a-guard-over-its-budget-declares-it.test.cjs "scripts/round-$N-browser-sample-apply.py" "scripts/round-$N-browser-sample-prep.sh" >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files .github/workflows/browser-sample.yml tests/round$N-the-browser-sample-runs-nightly.test.cjs tests/round13475-a-guard-over-its-budget-declares-it.test.cjs scripts/round-$N-browser-sample-apply.py scripts/round-$N-browser-sample-prep.sh"
echo "patch /tmp/module-$N-browser-sample.py"
