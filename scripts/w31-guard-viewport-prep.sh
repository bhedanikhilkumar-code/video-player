#!/bin/sh
# Round NUM (w31): round 14992's guard runs at the width its header names. Tooling round - no version, no bundle.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM to the claimed round number}"
BASE="${1:-$(git rev-parse HEAD)}"
VP_NUM="$N" python3 scripts/w31-guard-viewport-apply.py || exit $?
GUARD="tests/round14992-the-search-counts-every-favourite-not-the-drawn-rows.browser.cjs"
python3 scripts/mkpatch.py "/tmp/module-$N-w31-guard-viewport.py" "$BASE" \
  "$GUARD" scripts/w31-guard-viewport-apply.py scripts/w31-guard-viewport-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files $GUARD scripts/w31-guard-viewport-apply.py scripts/w31-guard-viewport-prep.sh"
echo "patch /tmp/module-$N-w31-guard-viewport.py"
