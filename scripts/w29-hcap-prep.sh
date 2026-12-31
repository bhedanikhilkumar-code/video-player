#!/bin/sh
# Round NUM (w29): the history size chip names the pinned rows it kept. App round.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM to the claimed round number}"
BASE="${VP_TREE_BASE:-${VP_BASE:-$(git rev-parse HEAD)}}"
VP_NUM="$N" python3 scripts/w29-hcap-apply.py || exit $?
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
KEEP=$(grep -o 'app-[0-9]*\.[a-f0-9]*\.js' index.html | sort -u | tr '\n' ' ')
for f in app-*.js; do
  [ -f "$f" ] || continue
  case " $KEEP " in *" $f "*) ;; *) echo "sweep $f"; rm -f "$f";; esac
done
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[a-f0-9]*\.js' | head -1)
GUARD="tests/round$N-history-size-names-the-pinned-rows-it-kept.browser.cjs"
sed "s/%NUM%/$N/g" scripts/w29-hcap-guard.tpl.cjs > "$GUARD"
rm -rf tests/fixtures/__pycache__ scripts/__pycache__
python3 scripts/mkpatch.py "/tmp/module-$N-w29-hcap.py" "$BASE" \
  index.html "$NEW" "$OLD" scripts/bundles.manifest "$GUARD" \
  scripts/w29-hcap-apply.py scripts/w29-hcap-guard.tpl.cjs scripts/w29-hcap-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
for f in index.html "$NEW" scripts/bundles.manifest "$GUARD" scripts/w29-hcap-apply.py scripts/w29-hcap-guard.tpl.cjs scripts/w29-hcap-prep.sh; do echo "files $f"; done
echo "delete $OLD"
echo "patch /tmp/module-$N-w29-hcap.py"
