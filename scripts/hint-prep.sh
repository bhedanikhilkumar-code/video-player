#!/bin/sh
# Round w17 prep: tie a static help sentence to its field. Usage: sh scripts/hint-prep.sh <base-sha>
set -e
BASE="$1"
[ -n "$BASE" ] || { echo "hint-prep: needs the base sha"; exit 2; }
git reset --hard "$BASE" >/dev/null
git clean -fdq -- 'app-1.*.js' || true
python3 scripts/hint-apply.py
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[a-f0-9]*\.js' | head -1)
[ -n "$OLD" ] || { echo "hint-prep: HEAD:index.html names no app-1 bundle"; exit 2; }
BUNDLE=$(ls app-1.*.js)
node scripts/vp-relink.cjs "$BUNDLE"
cp scripts/hint-guard.cjs tests/w17-a-field-hears-its-own-help.browser.cjs
cat scripts/hint-note.md >> docs/lane-notes/w17.md
python3 - <<'PY'
import re
p = 'docs/lane-notes.md'
t = open(p, encoding='utf-8').read()
sections = open('docs/lane-notes/w17.md', encoding='utf-8').read().count('\n## ')
row = re.search(r'^(\| \[w17\.md\]\(lane-notes/w17\.md\) \| )(\d+)( \|)', t, re.M)
assert row, 'hint-prep: the w17 row is not in the index'
t = t[:row.start()] + row.group(1) + str(sections) + row.group(3) + t[row.end():]
total = sum(int(m.group(1)) for m in re.finditer(r'^\| \[[^\]]+\]\([^)]+\) \| (\d+) \|', t, re.M))
t = re.sub(r'The rows above sum to \d+ sections', 'The rows above sum to %d sections' % total, t, count=1)
open(p, 'w', encoding='utf-8').write(t)
print('hint-prep: w17.md carries %d sections, ledger total %d' % (sections, total))
PY
NEW=$(ls app-1.*.js)
echo "base $BASE"
echo "files index.html package.json scripts/bundles.manifest scripts/hint-apply.py scripts/hint-guard.cjs scripts/hint-note.md scripts/hint-prep.sh docs/lane-notes.md docs/lane-notes/w17.md tests/w17-a-field-hears-its-own-help.browser.cjs $NEW"
echo "delete $OLD"
