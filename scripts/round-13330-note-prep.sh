#!/bin/sh
# Round 13330 (w9): re-apply the lane note onto the base the lock holds and print the plan land.py reads.
#
# A documentation round: it edits docs/lane-notes/launching.md and the index row in docs/lane-notes.md, and it carries no
# package.json, so it declares no version and publishes nothing. Deterministic on the base it is given: every run fetches
# main itself, reads the base AFTER the fetch, resets, and applies the same edit.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-note-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 "scripts/round-$N-note-apply.py" || exit $?
python3 scripts/mkpatch.py "/tmp/module-$N-note.py" "$BASE" docs/lane-notes/launching.md docs/lane-notes.md "scripts/round-$N-note-apply.py" "scripts/round-$N-note-prep.sh" >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files docs/lane-notes/launching.md docs/lane-notes.md scripts/round-$N-note-apply.py scripts/round-$N-note-prep.sh"
echo "patch /tmp/module-$N-note.py"
