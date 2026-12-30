#!/bin/sh
# Round 14223 (w29): re-apply the stub's start= onto the base the lock holds.
#
# A tooling round: tests/ only, so no package.json and no bundle. The prep runs twice - once here and once inside the
# landing lock - so what it writes is a function of the tree it is given: the reset makes the tree the base, and the apply
# writes the same bytes from that base.
set -e
cd "$(git rev-parse --show-toplevel)"
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
for f in app-*.js; do git ls-files --error-unmatch "$f" >/dev/null 2>&1 || rm -f "$f"; done
python3 scripts/round-14223-stub-start-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-14223-stub-start.py "$BASE" tests/yt-stub9886.cjs tests/round14223-a-deep-link-start-is-measured.browser.cjs scripts/round-14223-stub-start-apply.py scripts/round-14223-stub-start-prep.sh docs/lane-notes/w29.md docs/lane-notes.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/yt-stub9886.cjs tests/round14223-a-deep-link-start-is-measured.browser.cjs scripts/round-14223-stub-start-apply.py scripts/round-14223-stub-start-prep.sh docs/lane-notes/w29.md docs/lane-notes.md"
echo "delete"
echo "patch /tmp/module-14223-stub-start.py"
