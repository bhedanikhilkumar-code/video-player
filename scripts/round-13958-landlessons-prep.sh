#!/bin/sh
# Round 13958 (w11, docs): the rule that separates a translated sentence from a translated label.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
if ! grep -q '^13958' rounds/NUMBERS.md 2>/dev/null; then
  git reset --hard --quiet origin/main
fi
BASE=$(git rev-parse HEAD)
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round 13958" "$NOTE" 2>/dev/null && [ -f /tmp/n13958.md ]; then
  cat /tmp/n13958.md >> "$NOTE"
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
python3 scripts/mkpatch.py scripts/patch-13958.py "$BASE" docs/lane-notes.md docs/lane-notes/w11.md >/dev/null
printf 'BASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$(git show HEAD:rounds/NUMBERS.md | sha256sum | cut -d' ' -f1)" >> scripts/patch-13958.py
echo "base $BASE"
echo "patch scripts/patch-13958.py"
echo "files docs/lane-notes.md docs/lane-notes/w11.md scripts/patch-13958.py scripts/round-13958-landlessons-prep.sh"
