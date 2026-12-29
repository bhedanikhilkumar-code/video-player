#!/bin/sh
# Round 11335 (worker 19): re-apply the Play next undo fix onto the base the lock holds, relink, and print the plan.
set -e
# Round 11335, from main through w12 and w13: fetch in the shell BEFORE this call, never inside it. With no argument the
# base is origin/main as the tree already has it, so the reset lands the change on the ref the lock will gate against and
# the prep never moves the ref under its own tree.
BASE="$1"
[ -n "$BASE" ] || BASE=$(git rev-parse origin/main)
git reset --hard "$BASE" >/dev/null
for f in app-1.*.js; do git cat-file -e "$BASE:$f" 2>/dev/null || rm -f "$f"; done
python3 scripts/round-11335-apply.py || exit $?
OLDB=$(git ls-tree --name-only "$BASE" | grep '^app-1\.' | head -1)
python3 scripts/mkpatch.py /tmp/module-11335.py "$BASE" index.html "$OLDB" "$(ls app-1.*.js)" tests/round11335-the-play-next-undo-keeps-a-row-another-tab-queued.browser.cjs tests/round11239-the-queue-undo-ratchet.test.cjs scripts/round-11335-apply.py scripts/round-11335-prep.sh docs/lane-notes/w19.md rounds/NUMBERS.md >/dev/null
python3 scripts/strip-basefile.py /tmp/module-11335.py "$OLDB"
# The four lines land.py reads from a --prep. Without them the prep is refused as a claim nothing can check.
echo "base $BASE"
echo "files index.html $(ls app-1.*.js) tests/round11335-the-play-next-undo-keeps-a-row-another-tab-queued.browser.cjs tests/round11239-the-queue-undo-ratchet.test.cjs scripts/round-11335-apply.py scripts/round-11335-prep.sh docs/lane-notes/w19.md rounds/NUMBERS.md"
echo "delete $OLDB"
echo "patch /tmp/module-11335.py"
