#!/bin/sh
# Round 13621 (w9-notes): re-apply the lock-window re-pins onto the base the lock holds.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 scripts/round-13621-lock-window-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-13621-lock.py "$BASE" tests/round8518-the-landing-lock-goes-stale-in-ninety-seconds.test.cjs tests/round8504-crash-recovery-on-a-throwaway-ref.test.cjs scripts/round-13621-lock-window-apply.py scripts/round-13621-lock-window-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round8518-the-landing-lock-goes-stale-in-ninety-seconds.test.cjs tests/round8504-crash-recovery-on-a-throwaway-ref.test.cjs scripts/round-13621-lock-window-apply.py scripts/round-13621-lock-window-prep.sh"
echo "patch /tmp/module-13621-lock.py"
