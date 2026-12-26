#!/bin/sh
# Round w30, second half prep: the panel focus hand-off, on a base that already carries the first w30 round.
# Usage: sh scripts/w30-panel-focus-prep.sh <base-sha>
set -e
BASE="$1"
[ -n "$BASE" ] || { echo "w30-focus-prep: needs the base sha"; exit 2; }
git reset --hard "$BASE" >/dev/null
git clean -fdq -- 'app-1.*.js' || true
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[a-f0-9]*\.js' | head -1)
[ -n "$OLD" ] || { echo "w30-focus-prep: HEAD:index.html names no app-1 bundle"; exit 2; }
python3 scripts/w30-panel-focus-apply.py
node scripts/vp-relink.cjs $(ls app-1.*.js)
cp scripts/w30-panel-focus-guard.cjs tests/w30-a-panel-that-opens-takes-the-next-tab.browser.cjs
cat scripts/w30-panel-focus-note.md >> docs/lane-notes/w30.md
python3 - <<'PY'
import re
p = 'docs/lane-notes.md'
t = open(p, encoding='utf-8').read()
row = re.search(r'^\| \[w30\.md\]\(lane-notes/w30\.md\) \| (\d+) \|', t, re.M)
assert row, 'w30-focus-prep: the w30 row is not in the index'
sections = open('docs/lane-notes/w30.md', encoding='utf-8').read().count('\n## ')
t = t[:row.start()] + row.group(0).replace('| %s |' % row.group(1), '| %d |' % sections, 1) + t[row.end():]
total = sum(int(m.group(1)) for m in re.finditer(r'^\| \[[^\]]+\]\([^)]+\) \| (\d+) \|', t, re.M))
t = re.sub(r'The rows above sum to \d+ sections', 'The rows above sum to %d sections' % total, t, count=1)
open(p, 'w', encoding='utf-8').write(t)
print('w30-focus-prep: w30.md carries %d sections, ledger total %d' % (sections, total))
PY
NEW=$(ls app-1.*.js)
echo "base $BASE"
echo "files index.html package.json scripts/bundles.manifest scripts/w30-panel-focus-apply.py scripts/w30-panel-focus-guard.cjs scripts/w30-panel-focus-note.md scripts/w30-panel-focus-prep.sh docs/lane-notes.md docs/lane-notes/w30.md tests/w30-a-panel-that-opens-takes-the-next-tab.browser.cjs $NEW"
echo "delete $OLD"
echo "patch scripts/w30-panel-focus-apply.py"
