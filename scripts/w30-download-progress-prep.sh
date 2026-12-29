#!/bin/sh
# Round w30, fourth round prep: the download line counts up, the announcement does not.
# Run on a base that already carries the third w30 round (the batch counts what arrived).
# Usage: sh scripts/w30-download-progress-prep.sh <base-sha>
set -e
BASE="$1"
[ -n "$BASE" ] || { echo "w30-progress-prep: needs the base sha"; exit 2; }
git clean -fdq -- 'app-2.*.js' || true
OLD=$(git show HEAD:index.html | grep -o 'app-2\.[a-f0-9]*\.js' | head -1)
[ -n "$OLD" ] || { echo "w30-progress-prep: HEAD:index.html names no app-2 bundle"; exit 2; }
python3 scripts/w30-download-progress-apply.py
node scripts/vp-relink.cjs $(ls app-2.*.js)
cp scripts/w30-download-progress-guard.cjs tests/w30-the-line-counts-up-the-announcement-does-not.browser.cjs
cat scripts/w30-download-progress-note.md >> docs/lane-notes/w30.md
python3 - <<'PY'
import re
p = 'docs/lane-notes.md'
t = open(p, encoding='utf-8').read()
row = re.search(r'^\| \[w30\.md\]\(lane-notes/w30\.md\) \| (\d+) \|', t, re.M)
assert row, 'w30-progress-prep: the w30 row is not in the index'
sections = open('docs/lane-notes/w30.md', encoding='utf-8').read().count('\n## ')
t = t[:row.start()] + row.group(0).replace('| %s |' % row.group(1), '| %d |' % sections, 1) + t[row.end():]
open(p, 'w', encoding='utf-8').write(t)
print('w30-progress-prep: w30.md now carries %d sections (the ledger total is the landing\'s to settle)' % sections)
PY
NEW=$(ls app-2.*.js)
echo "base $BASE"
echo "files index.html package.json scripts/bundles.manifest scripts/w30-download-progress-apply.py scripts/w30-download-progress-guard.cjs scripts/w30-download-progress-note.md scripts/w30-download-progress-prep.sh docs/lane-notes.md docs/lane-notes/w30.md tests/w30-the-line-counts-up-the-announcement-does-not.browser.cjs $NEW"
echo "delete $OLD"
echo "patch scripts/w30-download-progress-apply.py"
