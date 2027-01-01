#!/bin/sh
# Round 13492 (w9): re-apply the card-title re-pin onto the base the lock holds and print the plan land.py reads.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-pin-oembed-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 "scripts/round-$N-pin-oembed-apply.py" || exit $?
python3 scripts/mkpatch.py "/tmp/module-$N-pin-oembed.py" "$BASE" tests/pin-a-link-that-plays-tells-the-lock-screen-so.browser.cjs "scripts/round-$N-pin-oembed-apply.py" "scripts/round-$N-pin-oembed-prep.sh" >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/pin-a-link-that-plays-tells-the-lock-screen-so.browser.cjs scripts/round-$N-pin-oembed-apply.py scripts/round-$N-pin-oembed-prep.sh"
echo "patch /tmp/module-$N-pin-oembed.py"
