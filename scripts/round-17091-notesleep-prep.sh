#!/bin/sh
# 17091 (w11): the chapter guard waits for the app's own note instead of a clock.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-notesleep-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
BASE="${VP_TREE_BASE:-${VP_BASE:-$(git rev-parse HEAD)}}"
TIP=$(git rev-parse origin/main)
if [ "$BASE" != "$TIP" ] && git merge-base --is-ancestor "$BASE" "$TIP" 2>/dev/null; then BASE="$TIP"; fi
git reset --hard --quiet "$BASE"
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  rm -f "$f"
done
BASE="$(git rev-parse HEAD)"
python3 "scripts/round-$N-notesleep-apply.py" "$N" || exit $?
T1="tests/round17000-the-chapter-x-says-so.browser.cjs"
[ -f "$T1" ] || { echo "prep: the guard is not in the tree: $T1" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the chapter guard waits for the app's own note instead of a clock

tests/round17000 read the note three times after a fixed 900 ms sleep. On a loaded box that sleep can end before the app has
painted the note, and the guard then calls a working chip broken - the false red main asked every lane to hunt. Each read now
waits for the sentence the guard is about to assert, on the app's own note (#vpToast), with an 8 s ceiling; if the app never
says it, the assertion still reports the empty note it found. The guard passes unchanged in what it asserts. Test-only: no
bundle, no version.
LANENOTE
fi
IDX="docs/lane-notes.md"
COUNT=$(grep -c '^## ' "$NOTE")
python3 - "$IDX" "$COUNT" <<'PYIDX'
import re, sys
path, count = sys.argv[1], sys.argv[2]
text = open(path, encoding='utf-8').read()
new, n = re.subn(r'(\| \[w11\.md\]\(lane-notes/w11\.md\) \| )\d+( \|)',
                 lambda m: m.group(1) + count + m.group(2), text, count=1)
if n != 1:
    raise SystemExit('prep: docs/lane-notes.md has no row for w11.md to count')
open(path, 'w', encoding='utf-8').write(new)
PYIDX
FILES="$T1 scripts/round-$N-notesleep-apply.py scripts/round-$N-notesleep-prep.sh docs/lane-notes.md docs/lane-notes/w11.md"
python3 scripts/mkpatch.py --declarations-only rounds/NUMBERS.md "/tmp/module-$N-notesleep.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "patch /tmp/module-$N-notesleep.py"
