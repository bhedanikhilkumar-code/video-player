#!/bin/sh
# Round 16257 (w14): round 12986's guard holds the sentence round 14963 added. Guard-only round.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:-16257}"
case "$N" in ''|*[!0-9]*) N=16257;; esac
BASE="${VP_TREE_BASE:-${VP_BASE:-$(git rev-parse HEAD)}}"
VP_NUM="$N" python3 scripts/w14-r12986-apply.py || exit $?
TEST=tests/round12986-the-repair-control-is-where-the-sentence-names-it.browser.cjs
python3 scripts/mkpatch.py "/tmp/module-$N-w14-r12986.py" "$BASE" "$TEST" scripts/w14-r12986-apply.py scripts/w14-r12986-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files $TEST scripts/w14-r12986-apply.py scripts/w14-r12986-prep.sh"
echo "delete"
echo "patch /tmp/module-$N-w14-r12986.py"
