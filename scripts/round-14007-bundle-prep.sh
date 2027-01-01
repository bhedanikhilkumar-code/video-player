#!/bin/sh
# Round 14007 (w11, fix): the commit names a bundle it does not carry.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
if ! grep -q '^14007' rounds/NUMBERS.md 2>/dev/null; then
  git reset --hard --quiet origin/main
fi
for f in app-*.js; do
  [ -e "$f" ] || continue
  if git ls-files --error-unmatch "$f" >/dev/null 2>&1; then continue; fi
  if grep -q "$f" index.html; then continue; fi
  echo "prep: removing stray $f, which index.html does not name"
  rm -f "$f"
done
python3 scripts/round-14007-bundle-apply.py || exit $?
BASE=$(git rev-parse HEAD)
NOTE="docs/lane-notes/w11.md"
if [ -f /tmp/n14007.md ] && ! grep -q "^## Round 14007" "$NOTE" 2>/dev/null; then
  cat /tmp/n14007.md >> "$NOTE"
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
python3 scripts/mkpatch.py scripts/patch-14007.py "$BASE" app-1.9bd47c391c.js tests/round14007-every-named-bundle-exists.test.cjs docs/lane-notes.md docs/lane-notes/w11.md scripts/round-14007-bundle-apply.py >/dev/null
printf 'BASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$(git show HEAD:rounds/NUMBERS.md | sha256sum | cut -d' ' -f1)" >> scripts/patch-14007.py
echo "base $BASE"
echo "patch scripts/patch-14007.py"
echo "files app-1.9bd47c391c.js tests/round14007-every-named-bundle-exists.test.cjs docs/lane-notes.md docs/lane-notes/w11.md scripts/round-14007-bundle-apply.py scripts/patch-14007.py scripts/round-14007-bundle-prep.sh"
