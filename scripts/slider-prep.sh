#!/bin/sh
# Round w17 prep: a slider says what its number means. Usage: sh scripts/slider-prep.sh <base-sha>
set -e
BASE="$1"
[ -n "$BASE" ] || BASE=$(git rev-parse HEAD)
[ -n "$BASE" ] || { echo "slider-prep: needs the base sha"; exit 2; }
git reset --hard "$BASE" >/dev/null
git clean -fdq -- 'app-1.*.js' || true
python3 scripts/slider-apply.py
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[a-f0-9]*\.js' | head -1)
[ -n "$OLD" ] || { echo "slider-prep: HEAD:index.html names no app-1 bundle"; exit 2; }
BUNDLE=$(ls app-1.*.js)
node scripts/vp-relink.cjs "$BUNDLE"
cp scripts/slider-guard.cjs tests/w17-a-slider-says-what-its-number-means.browser.cjs
cp scripts/slider-fixture.mp4 tests/fixtures/w17-two-seconds.mp4
cat scripts/slider-note.md >> docs/lane-notes/w17.md
python3 - <<'PY'
import re
p = 'docs/lane-notes.md'
t = open(p, encoding='utf-8').read()
sections = open('docs/lane-notes/w17.md', encoding='utf-8').read().count('\n## ')
row = re.search(r'^(\| \[w17\.md\]\(lane-notes/w17\.md\) \| )(\d+)( \|)', t, re.M)
assert row, 'slider-prep: the w17 row is not in the index'
t = t[:row.start()] + row.group(1) + str(sections) + row.group(3) + t[row.end():]
open(p, 'w', encoding='utf-8').write(t)
print('slider-prep: w17.md carries %d sections; the total sentence is left to the landing' % sections)
PY
NEW=$(ls app-1.*.js)
echo "base $BASE"
echo "files index.html package.json scripts/bundles.manifest scripts/slider-apply.py scripts/slider-guard.cjs scripts/slider-note.md scripts/slider-prep.sh scripts/slider-fixture.mp4 docs/lane-notes.md docs/lane-notes/w17.md tests/w17-a-slider-says-what-its-number-means.browser.cjs tests/fixtures/w17-two-seconds.mp4 $NEW"
echo "delete $OLD"
