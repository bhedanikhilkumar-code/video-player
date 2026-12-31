#!/bin/sh
# 14404 (w11): four guards for the refusal families measured clean, plus the forward-looking bin cap guard.
set -e
cd "$(dirname "$0")/.."
NUM=$(basename "$0" | sed 's/^round-\([^-]*\)-.*/\1/')
git fetch origin main >/dev/null 2>&1 || { echo "prep: git fetch origin main failed"; exit 1; }
if ! grep -q "^$NUM" rounds/NUMBERS.md 2>/dev/null; then
  git reset --hard --quiet origin/main
fi
BASE=$(git rev-parse HEAD)
NOTE="docs/lane-notes/w11.md"
if [ -f /tmp/n14404.md ] && ! grep -q "^## $NUM" "$NOTE" 2>/dev/null; then
  cat /tmp/n14404.md >> "$NOTE"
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
FILES="tests/round14404-the-watch-later-cap-refusal-speaks-and-keeps-the-list.browser.cjs tests/round14404-a-restored-bin-row-comes-back-and-leaves-the-bin.browser.cjs tests/round14404-a-refused-clipboard-read-asks-for-permission.browser.cjs tests/round14404-every-bin-add-site-enforces-the-cap.test.cjs docs/lane-notes.md docs/lane-notes/w11.md scripts/round-14404-prep.sh"
python3 scripts/mkpatch.py scripts/patch-14404.py "$BASE" $FILES >/dev/null
printf 'BASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$(git show HEAD:rounds/NUMBERS.md | sha256sum | cut -d' ' -f1)" >> scripts/patch-14404.py
echo "base $BASE"
echo "patch scripts/patch-14404.py"
echo "files $FILES scripts/patch-14404.py"
