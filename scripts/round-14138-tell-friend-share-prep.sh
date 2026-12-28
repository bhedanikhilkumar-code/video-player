#!/bin/sh
# Round 14138 (w29): re-apply the refused-share fix onto the base the lock holds.
#
# The prep runs twice - once here and once inside the landing lock - so what it writes is a function of the tree it is
# given and never of how many times it has run: the reset makes the tree the base, the apply writes the same bytes from
# that base, and mkpatch reads the hashes it declares from the same reset tree. The bundle is found by its anchor, so a
# lane that relinked app-1 first does not have to be re-pointed.
set -e
cd "$(git rev-parse --show-toplevel)"
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
# a bundle left behind by an earlier attempt is not this tree's, and it makes check-bundles fail for a reason that looks
# nothing like the cause - the reset does not touch untracked files, so they go here.
for f in app-*.js; do git ls-files --error-unmatch "$f" >/dev/null 2>&1 || rm -f "$f"; done
OLD_A1=$(git ls-files 'app-1.*.js')
python3 scripts/round-14138-tell-friend-share-apply.py || exit $?
NEW_A1=$(ls app-1.*.js | head -1)
python3 scripts/mkpatch.py /tmp/module-14138-tell-friend-share.py "$BASE" index.html "$NEW_A1" "$OLD_A1" scripts/bundles.manifest tests/round14138-tell-a-friend-copies-when-the-share-sheet-refuses.browser.cjs scripts/round-14138-tell-friend-share-apply.py scripts/round-14138-tell-friend-share-prep.sh docs/lane-notes/w29.md docs/lane-notes.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW_A1 scripts/bundles.manifest package.json tests/round14138-tell-a-friend-copies-when-the-share-sheet-refuses.browser.cjs scripts/round-14138-tell-friend-share-apply.py scripts/round-14138-tell-friend-share-prep.sh docs/lane-notes/w29.md docs/lane-notes.md"
echo "delete $OLD_A1"
echo "patch /tmp/module-14138-tell-friend-share.py"
