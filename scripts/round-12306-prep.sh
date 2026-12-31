#!/bin/sh
# Round 12306 (worker 19): re-apply the removal family fix onto the base the lock holds, relink, and print the plan.
set -e
# Round 12306, from main through w12 and w13: fetch in the shell BEFORE this call, never inside it. With no argument the
# base is origin/main as the tree already has it, so the reset lands the change on the ref the lock will gate against and
# the prep never moves the ref under its own tree.
BASE="$1"
[ -n "$BASE" ] || BASE=$(git rev-parse origin/main)
git reset --hard "$BASE" >/dev/null
for f in app-1.*.js; do git cat-file -e "$BASE:$f" 2>/dev/null || rm -f "$f"; done
python3 scripts/round-12306-apply.py || exit $?
# Round 11796, from main: scripts/bundles.manifest records the bytes the tree ships and has to be committed with the bundle.
# The relink writes it; the apply already renamed the file, so this records the new name and leaves the content alone.
sh scripts/check-bundles.sh --write . >/dev/null || exit $?
OLDB=$(git ls-tree --name-only "$BASE" | grep '^app-1\.' | head -1)
python3 scripts/mkpatch.py /tmp/module-12306.py "$BASE" index.html scripts/bundles.manifest "$OLDB" "$(ls app-1.*.js)" tests/round12306-the-removal-family-clear-queue-keeps-a-row-another-tab-queued.browser.cjs tests/round12306-the-removal-undos-restore-into-the-live-queue.test.cjs tests/round11239-the-queue-undo-ratchet.test.cjs scripts/round-12306-apply.py scripts/round-12306-prep.sh docs/lane-notes/w19.md rounds/NUMBERS.md >/dev/null
python3 scripts/strip-basefile.py /tmp/module-12306.py "$OLDB"
# The four lines land.py reads from a --prep. Without them the prep is refused as a claim nothing can check.
echo "base $BASE"
echo "files index.html scripts/bundles.manifest $(ls app-1.*.js) tests/round12306-the-removal-family-clear-queue-keeps-a-row-another-tab-queued.browser.cjs tests/round12306-the-removal-undos-restore-into-the-live-queue.test.cjs tests/round11239-the-queue-undo-ratchet.test.cjs scripts/round-12306-apply.py scripts/round-12306-prep.sh docs/lane-notes/w19.md rounds/NUMBERS.md"
echo "delete $OLDB"
echo "patch /tmp/module-12306.py"
