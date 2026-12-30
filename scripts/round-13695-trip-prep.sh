#!/bin/sh
# Round 13695 (w9-notes): re-apply the export/import round-trip guard.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 scripts/round-13695-trip-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-13695-trip.py "$BASE" tests/round13695-a-note-at-the-limit-survives-export-and-import.browser.cjs scripts/round-13695-trip-apply.py scripts/round-13695-trip-prep.sh rounds/NUMBERS.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round13695-a-note-at-the-limit-survives-export-and-import.browser.cjs scripts/round-13695-trip-apply.py scripts/round-13695-trip-prep.sh rounds/NUMBERS.md"
echo "patch /tmp/module-13695-trip.py"
