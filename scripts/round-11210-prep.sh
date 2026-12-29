#!/bin/sh
# Round 11210 (worker 19): re-apply the Clear watched undo fix onto the base the lock holds, relink the bundle, and
# print the plan land.py commits. Run by land.py --prep before the gate and --reapply inside the lock.
set -e
# The desk runs a prep as `sh -c <command>` with no arguments, so the base is HEAD: it resets the tree to the base
# before the prep and again before a re-apply. A caller may still pass one explicitly.
BASE="${1:-$(git rev-parse HEAD)}"
git reset --hard "$BASE" >/dev/null
# a previous attempt leaves its relinked bundle untracked, and reset --hard keeps it: two app-1 bundles make the apply
# refuse, so drop any bundle the base does not carry.
for f in app-1.*.js; do git cat-file -e "$BASE:$f" 2>/dev/null || rm -f "$f"; done
# Round 11210: worker 19's lane note is new in this round - it moved its notes out of w18.md, and the desk reads a
# guard's owner from these files, so the note has to be in the tree the gate sees, not only in the message.
[ -f docs/lane-notes/w19.md ] || cp /downloads/w19-2703c04f.md docs/lane-notes/w19.md
python3 scripts/round-11210-apply.py || exit $?
# The module has to declare both bundles: the one the base carries (this round deletes it) and the relinked one, or the
# gate reads the old file's deletion as an unauthored removal.
OLDB=$(git ls-tree --name-only "$BASE" | grep '^app-1\.' | head -1)
python3 scripts/mkpatch.py /tmp/module-11210.py "$BASE" index.html "$OLDB" "$(ls app-1.*.js)" tests/round11210-the-clear-watched-undo-keeps-a-row-another-tab-removed.browser.cjs scripts/round-11210-apply.py scripts/round-11210-prep.sh docs/lane-notes/w19.md >/dev/null
echo "base $BASE"
echo "patch /tmp/module-11210.py"
