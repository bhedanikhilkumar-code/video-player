#!/bin/sh
# 17131 (w11): the watched-run guard waits for the app's own store instead of a clock.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-undoread-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
if [ "${VP_NO_RESET:-0}" != "1" ]; then
  git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
  BASE="${VP_TREE_BASE:-${VP_BASE:-$(git rev-parse HEAD)}}"
  TIP=$(git rev-parse origin/main)
  if [ "$BASE" != "$TIP" ] && git merge-base --is-ancestor "$BASE" "$TIP" 2>/dev/null; then BASE="$TIP"; fi
  git reset --hard --quiet "$BASE"
fi
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  rm -f "$f"
done
BASE="$(git rev-parse HEAD)"
python3 "scripts/round-$N-undoread-apply.py" "$N" || exit $?
T1="tests/round12444-a-marked-watched-run-takes-its-saved-position.browser.cjs"
[ -f "$T1" ] || { echo "prep: the guard is not in the tree: $T1" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the watched-run guard waits for the app's own store instead of a clock

tests/round12444 pressed the undo chip and read the result after a fixed 700 ms sleep. The read now waits for the app's own
store to hold the position again (vp-resume.v1 with t=120), with an 8 s ceiling, so a loaded box cannot read the record
before the undo has written it. What the guard asserts is unchanged and it still passes. Test-only: no bundle, no version.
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
FILES="$T1 scripts/round-$N-undoread-apply.py scripts/round-$N-undoread-prep.sh docs/lane-notes.md docs/lane-notes/w11.md"
python3 scripts/mkpatch.py --declarations-only rounds/NUMBERS.md "/tmp/module-$N-undoread.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "patch /tmp/module-$N-undoread.py"
