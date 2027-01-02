#!/bin/sh
# Round 13449 (w9): re-apply the guard-cost lane note onto the base the lock holds and print the plan land.py reads.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-guardcost-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 "scripts/round-$N-guardcost-apply.py" || exit $?
python3 scripts/mkpatch.py "/tmp/module-$N-guardcost.py" "$BASE" "docs/lane-notes/moments-notes-lyrics.md" "docs/lane-notes.md" "scripts/round-$N-guardcost-apply.py" "scripts/round-$N-guardcost-prep.sh" >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md scripts/round-$N-guardcost-apply.py scripts/round-$N-guardcost-prep.sh"
echo "patch /tmp/module-$N-guardcost.py"
