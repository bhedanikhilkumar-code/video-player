#!/bin/sh
# Round 13487 (w9): re-apply the timed-note delete guard onto the base the lock holds and print the plan land.py reads.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-timed-note-delete-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
T="tests/round$N-a-timed-note-delete-takes-two-taps.browser.cjs"
[ -f "$T" ] || { echo "prep: the round's guard is not in the tree: $T" >&2; exit 4; }
python3 scripts/mkpatch.py "/tmp/module-$N-timed-note-delete.py" "$BASE" "$T" "scripts/round-$N-timed-note-delete-prep.sh" >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files $T scripts/round-$N-timed-note-delete-prep.sh"
echo "patch /tmp/module-$N-timed-note-delete.py"
