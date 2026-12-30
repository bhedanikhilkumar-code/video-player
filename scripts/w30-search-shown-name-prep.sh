#!/bin/sh
# Round w30, eighth round prep: the search finds the name the list shows.
# Idempotent (fleet rule, w14): run it on a tree that already carries the fix and it writes the same module and prints
# no delete line. Cwd-relative, no reset of its own - the base comes from VP_BASE (land.py exports it) or the tip.
# Usage: sh scripts/w30-search-shown-name-prep.sh [base-sha]
set -e
BASE="${VP_BASE:-${1:-$(git rev-parse origin/main)}}"
[ -n "$BASE" ] || { echo "w30-search-shown-name-prep: needs the base sha"; exit 2; }
# The bundle the fix lands on: whatever the base commit's index.html names, even if this tree is already relinked.
OLD=$(git show "$BASE:index.html" | grep -o 'app-1\.[a-f0-9]*\.js' | head -1)
[ -n "$OLD" ] || { echo "w30-search-shown-name-prep: $BASE:index.html names no app-1 bundle"; exit 2; }
# Round 14732 (w22, landing): the prep has to be idempotent, which w14's rule says and this one was not. A landing whose base
# moved re-applies onto the new tip, and the tree it re-applies onto still carries the bundle a previous attempt relinked in -
# the fix then sees two app-1 bundles and refuses. Anything that is not the base's own bundle is a leftover, so it goes first.
for f in $(ls app-1.*.js 2>/dev/null); do
  [ "$f" = "$OLD" ] && continue
  rm -f "$f"
done
python3 scripts/w30-search-shown-name.py
node scripts/vp-relink.cjs $(ls app-1.*.js)
cp scripts/w30-search-shown-name-guard.cjs tests/w30-search-finds-the-name-the-list-shows.browser.cjs
if ! grep -q '^## The search finds the name the list shows' docs/lane-notes/w30.md; then
  cat scripts/w30-search-shown-name-note.md >> docs/lane-notes/w30.md
fi
python3 - <<'PY'
import re
p = 'docs/lane-notes.md'
t = open(p, encoding='utf-8').read()
row = re.search(r'^\| \[w30\.md\]\(lane-notes/w30\.md\) \| (\d+) \|', t, re.M)
assert row, 'w30-search-shown-name-prep: the w30 row is not in the index'
sections = open('docs/lane-notes/w30.md', encoding='utf-8').read().count('\n## ')
t = t[:row.start()] + row.group(0).replace('| %s |' % row.group(1), '| %d |' % sections, 1) + t[row.end():]
open(p, 'w', encoding='utf-8').write(t)
print('w30-search-shown-name-prep: w30.md now carries %d sections (the ledger total is the landing\'s to settle)' % sections)
PY
NEW=$(ls app-1.*.js)
[ "$0" = "scripts/w30-search-shown-name-prep.sh" ] || cp "$0" scripts/w30-search-shown-name-prep.sh
UNION="index.html scripts/bundles.manifest scripts/w30-search-shown-name.py scripts/w30-search-shown-name-guard.cjs scripts/w30-search-shown-name-note.md scripts/w30-search-shown-name-prep.sh docs/lane-notes.md docs/lane-notes/w30.md tests/w30-search-finds-the-name-the-list-shows.browser.cjs $NEW"
python3 scripts/mkpatch.py scripts/patch-w30-search-shown-name.py "$(git rev-parse HEAD)" $UNION "$OLD" > /dev/null
printf 'base %s\n' "$(git rev-parse HEAD)"
printf 'files %s scripts/patch-w30-search-shown-name.py\n' "$UNION"
if [ "$NEW" != "$OLD" ]; then printf 'delete %s\n' "$OLD"; fi
printf 'patch %s\n' scripts/patch-w30-search-shown-name.py
