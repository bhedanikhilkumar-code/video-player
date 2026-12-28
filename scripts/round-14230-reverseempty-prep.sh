#!/bin/sh
# 14230 (w11): an empty playlist is told it has no videos, not that it has one.
set -e
cd "$(dirname "$0")/.."
NUM=$(basename "$0" | sed 's/^round-\([^-]*\)-.*/\1/')
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
if ! grep -q "^$NUM" rounds/NUMBERS.md 2>/dev/null; then
  git reset --hard --quiet origin/main
fi
for f in app-*.js; do
  [ -e "$f" ] || continue
  if git ls-files --error-unmatch "$f" >/dev/null 2>&1; then continue; fi
  if grep -q "$f" index.html; then continue; fi
  echo "prep: removing stray $f, which index.html does not name"
  rm -f "$f"
done
# the lander writes the version into package.json after this prep; the module's copy of the file has to be the base's bytes,
# or a whole-file copy drops a version another lane just wrote
git checkout -- package.json 2>/dev/null || true
OLDB=$(git show HEAD:index.html | grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' | sort -u)
python3 scripts/round-14230-reverse-empty-apply.py || exit $?
NEWB=$(grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' index.html | sort -u)
echo "prep: bundles now: $(echo $NEWB)"
BASE=$(git rev-parse HEAD)
NOTE="docs/lane-notes/w11.md"
if [ -f /tmp/n14230.md ] && ! grep -q "^## $NUM" "$NOTE" 2>/dev/null; then
  cat /tmp/n14230.md >> "$NOTE"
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
FILES="tests/round$NUM-reverse-empty.test.cjs docs/lane-notes.md docs/lane-notes/w11.md scripts/round-14230-reverse-empty-apply.py scripts/bundles.manifest index.html"
DELS=""
MKEXTRA=""
for n in $NEWB; do
  if ! echo "$OLDB" | grep -qx "$n"; then FILES="$FILES $n"; fi
done
for n in $OLDB; do
  if ! echo "$NEWB" | grep -qx "$n"; then DELS="$DELS $n"; MKEXTRA="$MKEXTRA $n"; fi
done
MK="$FILES"
if [ -n "$MKEXTRA" ]; then MK="$MK$MKEXTRA"; fi
# The lander writes the version into package.json itself. It is left out of the patch and out of the file list: a whole-file
# copy of package.json reverts whichever version another lane wrote while this landing waited, and a line patch of it fights
# the lander's own write. This is the shape the single-commit app rounds used before --commits.
python3 scripts/mkpatch.py scripts/patch-14230.py "$BASE" $MK >/dev/null
printf 'BASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$(git show HEAD:rounds/NUMBERS.md | sha256sum | cut -d' ' -f1)" >> scripts/patch-14230.py
# main, 12:40: an app round that lands with --commits must name package.json in one commit, because the lander writes it
# itself and a version it writes into no commit is a version nothing tags. It is not in the patch - the lander owns its bytes.
echo "base $BASE"
echo "patch scripts/patch-14230.py"
echo "files $FILES scripts/patch-14230.py scripts/round-14230-reverseempty-prep.sh"
if [ -n "$DELS" ]; then echo "delete$DELS"; fi
