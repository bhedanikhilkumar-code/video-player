#!/bin/sh
# 14036 (w11): Watch later is one name in Gujarati.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
if ! grep -q '^14036' rounds/NUMBERS.md 2>/dev/null; then
  git reset --hard --quiet origin/main
fi
for f in app-*.js; do
  [ -e "$f" ] || continue
  if git ls-files --error-unmatch "$f" >/dev/null 2>&1; then continue; fi
  if grep -q "$f" index.html; then continue; fi
  echo "prep: removing stray $f, which index.html does not name"
  rm -f "$f"
done
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]\{10\}\.js' | head -1)
python3 scripts/round-14036-watchlater-apply.py || exit $?
sed -i 's/ROUNDMARK/14036/g' tests/round14036-watchlater-one-word.test.cjs
NEW=$(grep -o 'app-1\.[0-9a-f]\{10\}\.js' index.html | head -1)
echo "prep: bundle $OLD -> $NEW"
BASE=$(git rev-parse HEAD)
NOTE="docs/lane-notes/w11.md"
if [ -f /tmp/n14036.md ] && ! grep -q "^## 14036" "$NOTE" 2>/dev/null; then
  cat /tmp/n14036.md >> "$NOTE"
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
FILES="tests/round14036-watchlater-one-word.test.cjs docs/lane-notes.md docs/lane-notes/w11.md scripts/round-14036-watchlater-apply.py scripts/bundles.manifest"
DEL=""
if [ "$OLD" != "$NEW" ]; then FILES="$FILES index.html $NEW"; DEL="$OLD"; fi
MK="$FILES"; if [ -n "$DEL" ]; then MK="$MK $DEL"; fi
python3 scripts/mkpatch.py scripts/patch-14036.py "$BASE" $MK >/dev/null
printf 'BASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$(git show HEAD:rounds/NUMBERS.md | sha256sum | cut -d' ' -f1)" >> scripts/patch-14036.py
echo "base $BASE"
echo "patch scripts/patch-14036.py"
echo "files $FILES scripts/patch-14036.py scripts/round-14036-watchlater-prep.sh"
if [ -n "$DEL" ]; then echo "delete $DEL"; fi
