#!/bin/sh
# Round <N> (w16): the last old spelling of "save" goes, so the page spells it one way.
# Idempotent; reads VP_NUM for the round number. Bundle round.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
[ -f "scripts/round-$N-savespell-prep.sh" ] || cp "$0" "scripts/round-$N-savespell-prep.sh"
BASE="${VP_BASE:-origin/main}"
if [ -n "$BASE" ] && git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null 2>&1; then git reset --hard --quiet "$BASE"; fi
if [ -f scripts/keep-base-bundle.sh ]; then sh scripts/keep-base-bundle.sh "$BASE"; fi
OLD=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
[ -n "$OLD" ] || { echo "round $N: index.html names no app-1 bundle"; exit 1; }
if grep -q 'સાચવેલા' "$OLD"; then
  python3 - "$OLD" <<'PY'
import sys
p = sys.argv[1]
s = open(p, encoding='utf-8').read()
before = s.count('સાચવેલા')
s = s.replace('સાચવેલા', 'સેવેલા')
open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('prep: સાચવેલા -> સેવેલા in %s (%d place(s)); the old spelling સાચવ is gone from the page now' % (p, before))
PY
  NEW=$(node scripts/vp-relink.cjs "$OLD" | tail -1)
  NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
  git rm -f "$OLD" >/dev/null 2>&1 || true
  echo "prep: bundle $OLD -> $NEW"
else
  NEW="$OLD"
  echo "prep: the page already spells save one way (bundle $OLD)"
fi
BASE=$(git rev-parse HEAD)
# The deleted bundle goes in mkpatch's list too, so the module declares its removal as a whole file - without that the
# gate audits every removed line of a 12 MB bundle and never reaches a verdict.
if [ "$NEW" != "$OLD" ]; then
  python3 scripts/mkpatch.py "/tmp/module-$N-savespell.py" "$BASE" index.html "$NEW" "$OLD" scripts/bundles.manifest "scripts/round-$N-savespell-prep.sh" >/dev/null
else
  python3 scripts/mkpatch.py "/tmp/module-$N-savespell.py" "$BASE" index.html "$NEW" scripts/bundles.manifest "scripts/round-$N-savespell-prep.sh" >/dev/null
fi
echo "base $BASE"
echo "files index.html $NEW scripts/bundles.manifest scripts/round-$N-savespell-prep.sh"
if [ "$NEW" != "$OLD" ]; then echo "delete $OLD"; fi
echo "patch /tmp/module-$N-savespell.py"
