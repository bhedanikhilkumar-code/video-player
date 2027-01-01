#!/bin/sh
# Round 16181 (w14): the stand-in answers the base version the guard's fixture carries. No bundle, no page change.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:-16181}"
case "$N" in ''|*[!0-9]*) N=16181;; esac
BASE="${VP_BASE:-$(git rev-parse HEAD)}"
VP_NUM="$N" python3 scripts/w14-stubbase-apply.py || exit $?
python3 scripts/mkpatch.py "/tmp/module-$N-w14-stubbase.py" "$BASE" \
  tests/fixtures/land-api-stub.py tests/round12708-two-bundle-rounds-stack-without-lying.test.cjs \
  scripts/w14-stubbase-apply.py scripts/w14-stubbase-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/fixtures/land-api-stub.py tests/round12708-two-bundle-rounds-stack-without-lying.test.cjs scripts/w14-stubbase-apply.py scripts/w14-stubbase-prep.sh"
echo "delete"
echo "patch /tmp/module-$N-w14-stubbase.py"
