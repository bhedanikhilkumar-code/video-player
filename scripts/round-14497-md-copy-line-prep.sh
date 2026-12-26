#!/bin/sh
# Round 14497 (w29): re-apply the Markdown copy-line fix onto the base it is given.
set -e
cd "$(git rev-parse --show-toplevel)"
BASE="${1:-$(git rev-parse HEAD)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
for f in app-*.js; do git ls-files --error-unmatch "$f" >/dev/null 2>&1 || rm -f "$f"; done
OLD_A1=$(git ls-files 'app-1.*.js')
python3 scripts/round-14497-md-copy-line-apply.py || exit $?
NEW_A1=$(ls app-1.*.js | head -1)
python3 scripts/mkpatch.py /tmp/module-14497-md.py "$BASE" index.html "$NEW_A1" "$OLD_A1" scripts/bundles.manifest tests/round14497-the-md-copy-line-is-its-own.browser.cjs scripts/round-14497-md-copy-line-apply.py scripts/round-14497-md-copy-line-prep.sh >/dev/null
# the lander writes the version into package.json and then wants the module to declare that file's base hash, never its bytes
SHA=$(git show "$BASE":package.json | sha256sum | cut -d' ' -f1)
MOD="/tmp/module-$N-md.py"
grep -q 'BASEFILE_99 = "package.json' "$MOD" 2>/dev/null || echo "BASEFILE_99 = \"package.json $SHA\"" >> "$MOD"
python3 - "$MOD" <<'PYX'
import re, sys
p = sys.argv[1]
lines = open(p, encoding='utf-8').read().splitlines(True)
out = [l for l in lines if not re.match(r'^WHOLEFILE_\d+ = "package\.json ', l)]
if len(out) != len(lines):
    open(p, 'w', encoding='utf-8').writelines(out)
PYX
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW_A1 scripts/bundles.manifest tests/round14497-the-md-copy-line-is-its-own.browser.cjs scripts/round-14497-md-copy-line-apply.py scripts/round-14497-md-copy-line-prep.sh"
echo "delete $OLD_A1"
echo "patch /tmp/module-14497-md.py"
