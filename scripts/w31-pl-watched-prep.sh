#!/bin/sh
# Round <N> (w31): a playlist's watched count reads the whole history. App round.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM to the claimed round number}"
BASE="${1:-${VP_BASE:-$(git rev-parse HEAD)}}"
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
KEEP=$(grep -o 'app-[0-9]*\.[a-f0-9]*\.js' index.html | sort -u | tr '\n' ' ')
for f in app-*.js; do
  [ -f "$f" ] || continue
  case " $KEEP " in *" $f "*) ;; *) echo "sweep $f"; rm -f "$f";; esac
done
OLD=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
[ -n "$OLD" ] || { echo "round $N: index.html names no app-1 bundle"; exit 1; }
VP_NUM="$N" python3 scripts/w31-pl-watched-apply.py || exit $?
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
# Round <N> (w31): land.py rebuilds this module inside its lock, and a bundle this prep only deleted on disk came back at
# that moment, so the gate had no hash pair to authorise the removal. The deletion is staged here, the pair is declared in
# the module, and the plan names it.
if [ "$NEW" = "$OLD" ]; then echo "round $N: already carries this round - nothing to do"; exit 0; fi
git rm -f "$OLD" >/dev/null 2>&1 || true
GUARD="tests/round$N-a-playlists-watched-count-reads-the-whole-history.browser.cjs"
python3 scripts/mkpatch.py --declarations-only "$OLD" "/tmp/module-$N-w31-pl-watched.py" "$BASE" \
  index.html "$NEW" "$OLD" scripts/bundles.manifest \
  "$GUARD" scripts/w31-pl-watched-apply.py scripts/w31-pl-watched-guard.tpl.cjs scripts/w31-pl-watched-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest $GUARD scripts/w31-pl-watched-apply.py scripts/w31-pl-watched-guard.tpl.cjs scripts/w31-pl-watched-prep.sh"
echo "delete $OLD"
echo "patch /tmp/module-$N-w31-pl-watched.py"
