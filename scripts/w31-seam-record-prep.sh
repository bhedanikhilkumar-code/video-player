#!/bin/sh
# Round NUM (w31, tooling): write the big-data record into the lane note. No app change, no version, no ledger row.
# VP_NUM must carry the claimed number; VP_REPO is the tree (defaults to the current directory).
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM to the claimed round number}"
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
VP_NUM="$N" python3 scripts/w31-seam-record-apply.py || exit $?
GUARD="tests/round$N-the-big-data-note-keeps-its-numbers.test.cjs"
python3 scripts/mkpatch.py "/tmp/module-$N-w31-seam.py" "$BASE" \
  docs/lane-notes/w31.md docs/lane-notes.md \
  "$GUARD" scripts/w31-seam-note.md scripts/w31-seam-record-apply.py \
  scripts/w31-seam-record-guard.tpl.cjs scripts/w31-seam-record-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files docs/lane-notes/w31.md docs/lane-notes.md $GUARD scripts/w31-seam-note.md scripts/w31-seam-record-apply.py scripts/w31-seam-record-guard.tpl.cjs scripts/w31-seam-record-prep.sh"
echo "delete"
echo "patch /tmp/module-$N-w31-seam.py"
