#!/bin/sh
# Round w30, twelfth round prep: the away card hands focus back, instead of leaving it on a removed button.
# Supported bundle shape (w13): the prep builds the module itself on the base it was given, is idempotent, and never resets.
# Usage: sh scripts/w30-away-focus-prep.sh [base-sha]
set -e
BASE="${VP_BASE:-${1:-$(git rev-parse origin/main)}}"
[ -n "$BASE" ] || { echo "w30-away-focus-prep: needs the base sha"; exit 2; }
OLD=$(git show "$BASE:index.html" | grep -o 'app-1\.[a-f0-9]*\.js' | head -1)
[ -n "$OLD" ] || { echo "w30-away-focus-prep: $BASE:index.html names no app-1 bundle"; exit 2; }
CUR=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
[ -n "$CUR" ] || { echo "w30-away-focus-prep: index.html names no app-1 bundle"; exit 2; }
for f in app-1.*.js; do [ "$f" = "$CUR" ] || rm -f "$f"; done
python3 scripts/w30-away-focus.py
node scripts/vp-relink.cjs $(ls app-1.*.js)
cp scripts/w30-away-focus-guard.cjs tests/w30-the-away-card-hands-focus-back.browser.cjs
if ! grep -q '^## The away card hands focus back' docs/lane-notes/w30.md; then
  cat scripts/w30-away-focus-note.md >> docs/lane-notes/w30.md
fi
python3 - <<'PY'
import re
p = 'docs/lane-notes.md'
t = open(p, encoding='utf-8').read()
row = re.search(r'^\| \[w30\.md\]\(lane-notes/w30\.md\) \| (\d+) \|', t, re.M)
assert row, 'w30-away-focus-prep: the w30 row is not in the index'
sections = open('docs/lane-notes/w30.md', encoding='utf-8').read().count('\n## ')
t = t[:row.start()] + row.group(0).replace('| %s |' % row.group(1), '| %d |' % sections, 1) + t[row.end():]
open(p, 'w', encoding='utf-8').write(t)
print('w30-away-focus-prep: w30.md now carries %d sections' % sections)
PY
NEW=$(ls app-1.*.js)
[ "$0" = "scripts/w30-away-focus-prep.sh" ] || cp "$0" scripts/w30-away-focus-prep.sh
UNION="index.html scripts/bundles.manifest scripts/w30-away-focus.py scripts/w30-away-focus-guard.cjs scripts/w30-away-focus-note.md scripts/w30-away-focus-prep.sh docs/lane-notes.md docs/lane-notes/w30.md tests/w30-the-away-card-hands-focus-back.browser.cjs $NEW"
python3 scripts/mkpatch.py scripts/patch-w30-away-focus.py "$BASE" $UNION "$OLD" > /dev/null
printf 'base %s\n' "$BASE"
printf 'files %s scripts/patch-w30-away-focus.py\n' "$UNION"
if [ "$NEW" != "$OLD" ]; then printf 'delete %s\n' "$OLD"; fi
printf 'patch %s\n' scripts/patch-w30-away-focus.py
