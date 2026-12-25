#!/bin/sh
# Round 13453 (w9): re-apply the killed-guard repair onto the base the lock holds and print the plan land.py reads.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-killed-guard-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 "scripts/round-$N-killed-guard-apply.py" || exit $?
python3 scripts/mkpatch.py "/tmp/module-$N-killed-guard.py" "$BASE" scripts/land.py "tests/round$N-a-killed-guard-is-unmeasured.test.cjs" tests/round12958-the-base-says-which-reds-it-already-had.test.cjs "scripts/round-$N-killed-guard-apply.py" "scripts/round-$N-killed-guard-prep.sh" >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files scripts/land.py tests/round$N-a-killed-guard-is-unmeasured.test.cjs tests/round12958-the-base-says-which-reds-it-already-had.test.cjs scripts/round-$N-killed-guard-apply.py scripts/round-$N-killed-guard-prep.sh"
echo "patch /tmp/module-$N-killed-guard.py"
