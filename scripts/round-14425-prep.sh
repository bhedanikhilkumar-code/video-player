#!/bin/sh
# 14425 (w11): the fragment rule (section 78) and the 14404 lane-note correction.
set -e
cd "$(dirname "$0")/.."
NUM=$(basename "$0" | sed 's/^round-\([^-]*\)-.*/\1/')
git fetch origin main >/dev/null 2>&1 || { echo "prep: git fetch origin main failed"; exit 1; }
if ! grep -q "^$NUM" rounds/NUMBERS.md 2>/dev/null; then
  git reset --hard --quiet origin/main
fi
BASE=$(git rev-parse HEAD)
python3 scripts/round-14425-apply.py || exit $?
NOTE="docs/lane-notes/w11.md"
if [ -f /tmp/n14425-correction.md ] && ! grep -q "^## 14425" "$NOTE" 2>/dev/null; then
  cat /tmp/n14425-correction.md >> "$NOTE"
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
FILES="tests/round14425-the-fragment-rule-names-a-real-template.test.cjs docs/guard-discipline.md docs/lane-notes.md docs/lane-notes/w11.md scripts/round-14425-apply.py scripts/round-14425-prep.sh"
python3 scripts/mkpatch.py scripts/patch-14425.py "$BASE" $FILES >/dev/null
printf 'BASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$(git show HEAD:rounds/NUMBERS.md | sha256sum | cut -d' ' -f1)" >> scripts/patch-14425.py
echo "base $BASE"
echo "patch scripts/patch-14425.py"
echo "files $FILES scripts/patch-14425.py"
