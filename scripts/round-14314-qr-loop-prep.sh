#!/bin/sh
# Round 14314 (w29): re-apply the QR caption fix onto the base the lock holds.
#
# The prep runs twice - once here and once inside the landing lock - so what it writes is a function of the tree it is
# given. It writes no version and does not touch the index total: both are the landing's.
set -e
cd "$(git rev-parse --show-toplevel)"
BASE="${1:-$(git rev-parse HEAD)}"
# the prep runs twice (the launch, then inside the lock), so it starts from the base it was given every time
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
for f in app-*.js; do git ls-files --error-unmatch "$f" >/dev/null 2>&1 || rm -f "$f"; done
OLD_A1=$(git ls-files 'app-1.*.js')
python3 scripts/round-14314-qr-loop-apply.py || exit $?
# the guard is a file the round commits, so the prep writes it from the copy it carries: a reset keeps an untracked test
# but a clean does not, and the landing refused once for a test that was not in the tree
cp -f scripts/round-14314-qr-caption-guard.cjs tests/round14314-the-qr-caption-names-the-loop.browser.cjs
NEW_A1=$(ls app-1.*.js | head -1)
python3 scripts/mkpatch.py /tmp/module-14314-qr-loop.py "$BASE" index.html "$NEW_A1" "$OLD_A1" scripts/bundles.manifest tests/round14314-the-qr-caption-names-the-loop.browser.cjs scripts/round-14314-qr-caption-guard.cjs scripts/round-14314-qr-loop-apply.py scripts/round-14314-qr-loop-prep.sh docs/lane-notes/w29.md docs/lane-notes.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW_A1 scripts/bundles.manifest tests/round14314-the-qr-caption-names-the-loop.browser.cjs scripts/round-14314-qr-caption-guard.cjs scripts/round-14314-qr-loop-apply.py scripts/round-14314-qr-loop-prep.sh docs/lane-notes/w29.md docs/lane-notes.md"
echo "delete $OLD_A1"
echo "patch /tmp/module-14314-qr-loop.py"
