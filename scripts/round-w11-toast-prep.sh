#!/bin/sh
# w11 toast guard (number sed'd at landing).
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
if ! grep -q "^Round 14018" rounds/NUMBERS.md 2>/dev/null; then
  git reset --hard --quiet origin/main
fi
for f in app-*.js; do
  [ -e "$f" ] || continue
  if git ls-files --error-unmatch "$f" >/dev/null 2>&1; then continue; fi
  if grep -q "$f" index.html; then continue; fi
  echo "prep: removing stray $f, which index.html does not name"
  rm -f "$f"
done
python3 scripts/round-w11-toast-prep-apply.py || exit $?
BASE=$(git rev-parse HEAD)
NOTE="docs/lane-notes/w11.md"
if [ -f /tmp/n-toast.md ] && ! grep -q "^## Round 14018" "$NOTE" 2>/dev/null; then
  cat /tmp/n-toast.md >> "$NOTE"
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
python3 scripts/mkpatch.py scripts/patch-14018.py "$BASE" tests/round10273-the-toast-queue-drops-and-counts.browser.cjs docs/lane-notes.md docs/lane-notes/w11.md scripts/round-w11-toast-prep-apply.py >/dev/null
printf 'BASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$(git show HEAD:rounds/NUMBERS.md | sha256sum | cut -d' ' -f1)" >> scripts/patch-14018.py
echo "base $BASE"
echo "patch scripts/patch-14018.py"
echo "files tests/round10273-the-toast-queue-drops-and-counts.browser.cjs docs/lane-notes.md docs/lane-notes/w11.md scripts/round-w11-toast-prep-apply.py scripts/patch-14018.py scripts/round-w11-toast-prep.sh"
