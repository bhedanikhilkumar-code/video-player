#!/bin/sh
# Round 14334 (w29): re-apply the documentation section onto the base the lock holds.
#
# The prep runs twice - once here and once inside the landing lock - so what it writes is a function of the tree it is
# given. It writes no version (tooling round) and does not touch the index total: both are the landing's.
set -e
cd "$(git rev-parse --show-toplevel)"
git fetch --quiet origin main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
python3 scripts/round-14334-one-link-many-chips-apply.py || exit $?
python3 scripts/mkpatch.py /tmp/module-14334-one-link-many-chips.py "$BASE" scripts/round-14334-one-link-many-chips-apply.py scripts/round-14334-one-link-many-chips-prep.sh docs/guard-discipline.md docs/lane-notes/w29.md docs/lane-notes.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files scripts/round-14334-one-link-many-chips-apply.py scripts/round-14334-one-link-many-chips-prep.sh docs/guard-discipline.md docs/lane-notes/w29.md docs/lane-notes.md"
echo "delete"
echo "patch /tmp/module-14334-one-link-many-chips.py"
