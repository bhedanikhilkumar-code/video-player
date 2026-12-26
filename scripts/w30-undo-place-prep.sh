#!/bin/sh
# Round w30, seventh round prep: the undo puts the queue row back where it was.
# Run on any base that already carries the earlier w30 rounds.
# Usage: sh scripts/w30-undo-place-prep.sh <base-sha>
set -e
# The base is the one the landing holds (land.py exports VP_BASE); with none, the tip this tree has.
BASE="${VP_BASE:-${1:-$(git rev-parse origin/main)}}"
[ -n "$BASE" ] || { echo "w30-undo-place-prep: needs the base sha"; exit 2; }
git reset --hard "$BASE" >/dev/null
git clean -fdq -- 'app-1.*.js' || true
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[a-f0-9]*\.js' | head -1)
[ -n "$OLD" ] || { echo "w30-undo-place-prep: HEAD:index.html names no app-1 bundle"; exit 2; }
python3 scripts/w30-undo-place-apply.py
node scripts/vp-relink.cjs $(ls app-1.*.js)
cp scripts/w30-undo-place-guard.cjs tests/w30-the-undo-puts-the-row-back-where-it-was.browser.cjs
cat scripts/w30-undo-place-note.md >> docs/lane-notes/w30.md
python3 - <<'PY'
import re
p = 'docs/lane-notes.md'
t = open(p, encoding='utf-8').read()
row = re.search(r'^\| \[w30\.md\]\(lane-notes/w30\.md\) \| (\d+) \|', t, re.M)
assert row, 'w30-undo-place-prep: the w30 row is not in the index'
sections = open('docs/lane-notes/w30.md', encoding='utf-8').read().count('\n## ')
t = t[:row.start()] + row.group(0).replace('| %s |' % row.group(1), '| %d |' % sections, 1) + t[row.end():]
open(p, 'w', encoding='utf-8').write(t)
print('w30-undo-place-prep: w30.md now carries %d sections (the ledger total is the landing\'s to settle)' % sections)
PY
NEW=$(ls app-1.*.js)
[ "$0" = "scripts/w30-undo-place-prep.sh" ] || cp "$0" scripts/w30-undo-place-prep.sh
UNION="index.html package.json scripts/bundles.manifest scripts/w30-undo-place-apply.py scripts/w30-undo-place-guard.cjs scripts/w30-undo-place-note.md scripts/w30-undo-place-prep.sh docs/lane-notes.md docs/lane-notes/w30.md tests/w30-the-undo-puts-the-row-back-where-it-was.browser.cjs $NEW"
python3 scripts/mkpatch.py scripts/patch-w30-undo-place.py "$(git rev-parse HEAD)" $UNION "$OLD" > /dev/null
printf 'base %s\n' "$(git rev-parse HEAD)"
printf 'files %s scripts/patch-w30-undo-place.py\n' "$UNION"
printf 'delete %s\n' "$OLD"
printf 'patch %s\n' scripts/patch-w30-undo-place.py
