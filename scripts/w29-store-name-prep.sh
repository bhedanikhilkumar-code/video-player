#!/bin/sh
# Round NUM (w29): the Storage check names an unknown store and keeps its raw key out of the label. App round.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM to the claimed round number}"
BASE="${VP_TREE_BASE:-${VP_BASE:-$(git rev-parse HEAD)}}"
git checkout --quiet -- index.html scripts/bundles.manifest 2>/dev/null || true
for f in app-*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 || rm -f "$f"
done
git checkout --quiet -- . 2>/dev/null || true
KEEP=$(grep -o 'app-[0-9]*\.[a-f0-9]*\.js' index.html | sort -u | tr '\n' ' ')
for f in app-*.js; do
  [ -f "$f" ] || continue
  case " $KEEP " in *" $f "*) ;; *) echo "sweep $f"; rm -f "$f";; esac
done
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[a-f0-9]*\.js' | head -1)
[ -n "$OLD" ] || { echo "round $N: index.html names no app-1 bundle"; exit 1; }
VP_NUM="$N" python3 scripts/w29-store-name-apply.py || exit $?
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
GUARD="tests/round$N-the-storage-check-keeps-raw-keys-out-of-labels.browser.cjs"
sed "s/%NUM%/$N/g" scripts/w29-store-name-guard.tpl.cjs > "$GUARD"
python3 scripts/mkpatch.py "/tmp/module-$N-w29-store-name.py" "$BASE" \
  index.html "$NEW" "$OLD" scripts/bundles.manifest \
  "$GUARD" scripts/w29-store-name-apply.py scripts/w29-store-name-guard.tpl.cjs scripts/w29-store-name-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
for f in index.html "$NEW" scripts/bundles.manifest "$GUARD" scripts/w29-store-name-apply.py scripts/w29-store-name-guard.tpl.cjs scripts/w29-store-name-prep.sh; do echo "files $f"; done
echo "delete $OLD"
echo "patch /tmp/module-$N-w29-store-name.py"
