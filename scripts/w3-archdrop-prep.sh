#!/bin/sh
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:-${VP_ROUND_NUMBER:-${ROUND_NUMBER:?set VP_ROUND_NUMBER}}}"
BASE="${1:-${VP_BASE:-$(git rev-parse HEAD)}}"
git reset -q --hard "$BASE" || { echo "round $N: could not reset to $BASE"; exit 1; }
KEEP=$(grep -o 'app-[0-9]*\.[a-f0-9]*\.js' index.html | sort -u | tr '\n' ' ')
for f in app-*.js; do [ -f "$f" ] || continue; case " $KEEP " in *" $f "*) ;; *) rm -f "$f";; esac; done
OLD=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
[ -n "$OLD" ] || { echo "round $N: index.html names no app-1 bundle"; exit 1; }
VP_NUM="$N" python3 scripts/w3-archdrop-apply.py || exit $?
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
[ "$NEW" = "$OLD" ] && { echo "round $N: already carries this round - nothing to do"; exit 0; }
git rm -f "$OLD" >/dev/null 2>&1 || true
python3 scripts/mkpatch.py --declarations-only "$OLD" "/tmp/module-$N-w3-archdrop.py" "$BASE" \
  index.html "$NEW" "$OLD" scripts/bundles.manifest \
  scripts/w3-archdrop-apply.py scripts/w3-archdrop-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest scripts/w3-archdrop-apply.py scripts/w3-archdrop-prep.sh"
echo "delete $OLD"
echo "patch /tmp/module-$N-w3-archdrop.py"
