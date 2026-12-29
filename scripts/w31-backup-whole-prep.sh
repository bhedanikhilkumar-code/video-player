#!/bin/sh
# Round NUM (w31): the backup carries the whole history. App round.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM to the claimed round number}"
BASE="${1:-${VP_BASE:-$(git rev-parse HEAD)}}"
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
# idempotent: start from the base's own index.html and bundles, whatever this tree was left in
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
OLD=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
[ -n "$OLD" ] || { echo "round $N: index.html names no app-1 bundle"; exit 1; }
VP_NUM="$N" python3 scripts/w31-backup-whole-apply.py || exit $?
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
GUARD="tests/round$N-the-backup-carries-the-whole-history.browser.cjs"
sed "s/%NUM%/$N/g" scripts/w31-backup-whole-guard.tpl.cjs > "$GUARD"
cp /downloads/prep15400.sh scripts/w31-backup-whole-prep.sh
python3 scripts/mkpatch.py "/tmp/module-$N-w31-hist-day.py" "$BASE" \
  index.html "$NEW" "$OLD" scripts/bundles.manifest \
  "$GUARD" scripts/w31-backup-whole-apply.py scripts/w31-backup-whole-guard.tpl.cjs scripts/w31-backup-whole-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
for f in index.html "$NEW" scripts/bundles.manifest "$GUARD" scripts/w31-backup-whole-apply.py scripts/w31-backup-whole-guard.tpl.cjs scripts/w31-backup-whole-prep.sh; do echo "files $f"; done
echo "delete $OLD"
echo "patch /tmp/module-$N-w31-hist-day.py"
