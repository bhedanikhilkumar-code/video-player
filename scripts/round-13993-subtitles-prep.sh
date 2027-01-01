#!/bin/sh
# Round 13993 (w11): subtitles are one word in Hindi and in Gujarati.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
if ! grep -q '^13993' rounds/NUMBERS.md 2>/dev/null; then
  git reset --hard --quiet origin/main
fi
for f in app-*.js; do
  [ -e "$f" ] || continue
  if git ls-files --error-unmatch "$f" >/dev/null 2>&1; then continue; fi
  if grep -q "$f" index.html; then continue; fi
  echo "prep: removing stray $f, which index.html does not name"
  rm -f "$f"
done
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]\{10\}\.js' | head -1)
python3 scripts/round-13993-subtitles-apply.py || exit $?
NEW=$(grep -o 'app-1\.[0-9a-f]\{10\}\.js' index.html | head -1)
echo "prep: bundle $OLD -> $NEW"
BASE=$(git rev-parse HEAD)
NOTE="docs/lane-notes/w11.md"
if [ -f /tmp/n13993.md ] && ! grep -q "^## Round 13993" "$NOTE" 2>/dev/null; then
  cat /tmp/n13993.md >> "$NOTE"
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
FILES="tests/round13993-subtitles-one-word.browser.cjs docs/lane-notes.md docs/lane-notes/w11.md scripts/round-13993-subtitles-apply.py scripts/bundles.manifest"
if [ "$OLD" != "$NEW" ]; then
  FILES="$FILES index.html"
fi
MKFILES="$FILES"
if [ "$OLD" != "$NEW" ]; then MKFILES="$MKFILES $OLD"; fi
python3 scripts/mkpatch.py scripts/patch-13993.py "$BASE" $MKFILES >/dev/null
printf 'BASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$(git show HEAD:rounds/NUMBERS.md | sha256sum | cut -d' ' -f1)" >> scripts/patch-13993.py
echo "base $BASE"
echo "patch scripts/patch-13993.py"
echo "files $FILES scripts/patch-13993.py scripts/round-13993-subtitles-prep.sh"
if [ "$OLD" != "$NEW" ]; then echo "delete $OLD"; fi
