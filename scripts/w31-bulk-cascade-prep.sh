#!/bin/sh
# Round NUM (w31): a bulk import stops the library cascade, so no row keeps an inline style. App round.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM to the claimed round number}"
BASE="${1:-$(git rev-parse HEAD)}"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[a-f0-9]*\.js' | head -1)
VP_NUM="$N" python3 scripts/w31-bulk-cascade-apply.py || exit $?
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
GA="tests/round$N-a-bulk-import-leaves-no-inline-style.browser.cjs"
GB="tests/round$N-b-a-small-import-keeps-the-cascade.browser.cjs"
python3 scripts/mkpatch.py --declarations-only package.json "/tmp/module-$N-w31-bulk.py" "$BASE" \
  index.html "$NEW" "$OLD" scripts/bundles.manifest \
  "$GA" "$GB" scripts/w31-bulk-cascade-apply.py scripts/w31-bulk-cascade-guard-a.tpl.cjs scripts/w31-bulk-cascade-guard-b.tpl.cjs scripts/w31-bulk-cascade-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest package.json $GA $GB scripts/w31-bulk-cascade-apply.py scripts/w31-bulk-cascade-guard-a.tpl.cjs scripts/w31-bulk-cascade-guard-b.tpl.cjs scripts/w31-bulk-cascade-prep.sh"
echo "delete $OLD"
echo "patch /tmp/module-$N-w31-bulk.py"
# the lander writes the version into package.json itself, and then wants the module to declare that file's base hash:
# the hash, never the bytes (main's rule). mkpatch's declarations-only does not emit it for this kit, so it is added here.
SHA=$(git show "$BASE":package.json | sha256sum | cut -d' ' -f1)
MOD="/tmp/module-$N-w31-bulk.py"
grep -q 'BASEFILE_99 = "package.json' "$MOD" 2>/dev/null || echo "BASEFILE_99 = \"package.json $SHA\"" >> "$MOD"
# main's rule: the module carries package.json's BASE hash and never its body - a whole-file line here would write the
# base bytes back over the version the landing just set.
python3 - "$MOD" <<'PYX'
import re, sys
p = sys.argv[1]
lines = open(p, encoding='utf-8').read().splitlines(True)
out = [l for l in lines if not re.match(r'^WHOLEFILE_\d+ = "package\.json ', l)]
if len(out) != len(lines):
    open(p, 'w', encoding='utf-8').writelines(out)
    print('stripped the package.json whole-file line from', p)
PYX
