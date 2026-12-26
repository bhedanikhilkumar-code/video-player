#!/bin/sh
# 14101 (w11): queueing one item says one item.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
if ! grep -q '^14101' rounds/NUMBERS.md 2>/dev/null; then
  git reset --hard --quiet origin/main
fi
for f in app-*.js; do
  [ -e "$f" ] || continue
  if git ls-files --error-unmatch "$f" >/dev/null 2>&1; then continue; fi
  if grep -q "$f" index.html; then continue; fi
  echo "prep: removing stray $f, which index.html does not name"
  rm -f "$f"
done
OLDB=$(git show HEAD:index.html | grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' | sort -u)
python3 scripts/round-14101-one-item-apply.py || exit $?
NEWB=$(grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' index.html | sort -u)
echo "prep: bundles now: $(echo $NEWB)"
BASE=$(git rev-parse HEAD)
NOTE="docs/lane-notes/w11.md"
if [ -f /tmp/n14101-oneitem.md ] && ! grep -q "^## 14101" "$NOTE" 2>/dev/null; then
  cat /tmp/n14101-oneitem.md >> "$NOTE"
fi
COUNT=$(grep -c '^## ' "$NOTE")
python3 - "$COUNT" <<'PYIDX'
import re, sys
count = sys.argv[1]
p = 'docs/lane-notes.md'
t = open(p, encoding='utf-8').read()
new, n = re.subn(r'(\| \[w11\.md\]\(lane-notes/w11\.md\) \| )\d+( \|)', lambda m: m.group(1) + count + m.group(2), t, count=1)
if n != 1:
    raise SystemExit('prep: docs/lane-notes.md has no row for w11.md to count')
open(p, 'w', encoding='utf-8').write(new)
PYIDX
FILES="tests/round14101-one-item.test.cjs docs/lane-notes.md docs/lane-notes/w11.md scripts/round-14101-one-item-apply.py scripts/bundles.manifest index.html"
DELS=""
MKEXTRA=""
CHANGED=0
for n in $NEWB; do
  if ! echo "$OLDB" | grep -qx "$n"; then FILES="$FILES $n"; CHANGED=1; fi
done
for n in $OLDB; do
  if ! echo "$NEWB" | grep -qx "$n"; then DELS="$DELS $n"; MKEXTRA="$MKEXTRA $n"; CHANGED=1; fi
done
MK="$FILES"
if [ -n "$MKEXTRA" ]; then MK="$MK$MKEXTRA"; fi
python3 scripts/mkpatch.py scripts/patch-14101.py "$BASE" $MK >/dev/null
printf 'BASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$(git show HEAD:rounds/NUMBERS.md | sha256sum | cut -d' ' -f1)" >> scripts/patch-14101.py
echo "base $BASE"
echo "patch scripts/patch-14101.py"
echo "files $FILES scripts/patch-14101.py scripts/round-14101-oneitem-prep.sh"
if [ -n "$DELS" ]; then echo "delete$DELS"; fi
