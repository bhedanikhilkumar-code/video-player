#!/bin/sh
# Round 13475 (w9): re-apply the guard-cost record onto the base the lock holds and print the plan land.py reads.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-guard-costs-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 "scripts/round-$N-guard-costs-apply.py" || exit $?
python3 scripts/mkpatch.py "/tmp/module-$N-guard-costs.py" "$BASE" docs/guard-costs.json docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md "tests/round$N-a-guard-over-its-budget-declares-it.test.cjs" scripts/record-guard-costs.py "scripts/round-$N-guard-costs-apply.py" "scripts/round-$N-guard-costs-prep.sh" >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files docs/guard-costs.json docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md tests/round$N-a-guard-over-its-budget-declares-it.test.cjs scripts/record-guard-costs.py scripts/round-$N-guard-costs-apply.py scripts/round-$N-guard-costs-prep.sh"
echo "patch /tmp/module-$N-guard-costs.py"
