#!/bin/sh
# Round 16178 (w14): the old-copy signal is on the page. Inline round - index.html only, no bundle rename.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:-16178}"
case "$N" in ''|*[!0-9]*) N=16178;; esac
BASE="${VP_BASE:-$(git rev-parse HEAD)}"
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
VP_NUM="$N" python3 scripts/w14-oldcopy-apply.py || exit $?
GUARD="tests/round$N-the-old-copy-signal-is-on-the-page.browser.cjs"
python3 scripts/mkpatch.py "/tmp/module-$N-w14-oldcopy.py" "$BASE" \
  index.html "$GUARD" scripts/w14-oldcopy-apply.py scripts/w14-oldcopy-guard.tpl.cjs scripts/w14-oldcopy-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $GUARD scripts/w14-oldcopy-apply.py scripts/w14-oldcopy-guard.tpl.cjs scripts/w14-oldcopy-prep.sh"
echo "delete"
echo "patch /tmp/module-$N-w14-oldcopy.py"
