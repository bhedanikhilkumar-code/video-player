#!/bin/sh
# Round 13507 (w9): re-apply the park-toast re-pin onto the base the lock holds and print the plan land.py reads.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-park-toast-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 "scripts/round-$N-park-toast-apply.py" || exit $?
python3 scripts/mkpatch.py "/tmp/module-$N-park-toast.py" "$BASE" tests/round9829-a-queue-claim-after-a-refused-write.browser.cjs docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md "scripts/round-$N-park-toast-apply.py" "scripts/round-$N-park-toast-prep.sh" >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round9829-a-queue-claim-after-a-refused-write.browser.cjs docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md scripts/round-$N-park-toast-apply.py scripts/round-$N-park-toast-prep.sh"
echo "patch /tmp/module-$N-park-toast.py"
