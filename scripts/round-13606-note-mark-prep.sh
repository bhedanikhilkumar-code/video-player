#!/bin/sh
# Round 13606 (w9-notes): re-apply the note-mark guard onto the base the lock holds.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 scripts/round-13606-note-mark-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-13606-note-mark.py "$BASE" tests/round13595-a-restored-note-shows-on-the-row.browser.cjs scripts/round-13606-note-mark-apply.py scripts/round-13606-note-mark-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round13595-a-restored-note-shows-on-the-row.browser.cjs scripts/round-13606-note-mark-apply.py scripts/round-13606-note-mark-prep.sh"
echo "patch /tmp/module-13606-note-mark.py"
