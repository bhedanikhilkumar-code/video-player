#!/bin/sh
# Round NUM (w14): a clamped note says it was cut. Inline round - index.html only, no bundle rename.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM to the claimed round number}"
BASE="${1:-${VP_BASE:-$(git rev-parse HEAD)}}"
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
VP_NUM="$N" python3 scripts/w14-note-cut-apply.py || exit $?
GUARD="tests/round$N-a-clamped-note-says-it-was-cut.browser.cjs"
python3 scripts/mkpatch.py "/tmp/module-$N-w14-note-cut.py" "$BASE" \
  index.html "$GUARD" scripts/w14-note-cut-apply.py scripts/w14-note-cut-guard.tpl.cjs scripts/w14-note-cut-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $GUARD scripts/w14-note-cut-apply.py scripts/w14-note-cut-guard.tpl.cjs scripts/w14-note-cut-prep.sh"
echo "delete"
echo "patch /tmp/module-$N-w14-note-cut.py"
