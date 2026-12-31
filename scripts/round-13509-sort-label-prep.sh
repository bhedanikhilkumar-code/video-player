#!/bin/sh
# Round 13509 (w9): re-apply the sort-label re-pin onto the base the lock holds and print the plan land.py reads.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-sort-label-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 "scripts/round-$N-sort-label-apply.py" || exit $?
python3 scripts/mkpatch.py "/tmp/module-$N-sort-label.py" "$BASE" tests/round10177-one-press-one-answer-on-four-controls.browser.cjs "scripts/round-$N-sort-label-apply.py" "scripts/round-$N-sort-label-prep.sh" >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round10177-one-press-one-answer-on-four-controls.browser.cjs scripts/round-$N-sort-label-apply.py scripts/round-$N-sort-label-prep.sh"
echo "patch /tmp/module-$N-sort-label.py"
