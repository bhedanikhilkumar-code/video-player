#!/bin/sh
# 17126 (w11): the rating guard waits for the app's own note instead of a clock.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-ratesleep-prep\.sh$/\1/p')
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
python3 "scripts/round-$N-ratesleep-apply.py" "$N" || exit $?
T1="tests/round16964-the-rating-card-names-a-local-file.browser.cjs"
[ -f "$T1" ] || { echo "prep: the guard is not in the tree: $T1" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the rating guard waits for the app's own note instead of a clock

tests/round16964 read the note after a fixed 600 ms sleep, so a loaded box could read it before the app had painted it and
call a working star broken - the third of the fixed-sleep reads found in this seam today. The read now waits for the note to
carry a sentence, with an 8 s ceiling. What the guard asserts is unchanged and it still passes. Test-only: no bundle, no version.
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
FILES="$T1 scripts/round-$N-ratesleep-apply.py scripts/round-$N-ratesleep-prep.sh docs/lane-notes.md docs/lane-notes/w11.md"
python3 scripts/mkpatch.py --declarations-only rounds/NUMBERS.md "/tmp/module-$N-ratesleep.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "patch /tmp/module-$N-ratesleep.py"
