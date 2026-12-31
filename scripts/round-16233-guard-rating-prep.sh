#!/bin/sh
# 16233 (w11): the rating row marks only the chosen star as pressed.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-guard-rating-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
BASE="${VP_TREE_BASE:-${VP_BASE:-$(git rev-parse HEAD)}}"
git reset --hard --quiet "$BASE"
find /tmp -maxdepth 1 -name 'land-tooling-*' -type d -mmin +45 -exec rm -rf {} + 2>/dev/null || true
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  rm -f "$f"
done
BASE="$(git rev-parse HEAD)"
python3 "scripts/round-$N-apply.py" "$N" || exit $?
T1="tests/round$N-the-rating-row-marks-the-star-that-was-chosen.browser.cjs"
[ -f "$T1" ] || { echo "prep: the guard is not in the tree: $T1" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the rating row marks only the star that was chosen

The row under the player paints five stars with one test for two jobs: the gold fill (k < r) and the button's
aria-pressed. A 4-star rating therefore left four buttons announcing themselves as pressed - measured on the base, the
store held {"dQw4w9WgXcQ":4} and the chips read true,true,true,true,false - so a screen reader hears four toggles pressed
at once and nothing saying which one is the rating.

The fill keeps its rule; only the star the person chose is pressed. Clearing the rating still leaves every star off,
because r is 0 and no chip matches.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the rating row marks the chosen star |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
FILES="index.html docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md $T1 scripts/round-$N-apply.py scripts/round-$N-guard-rating-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-rating-star.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete "
echo "patch /tmp/module-$N-rating-star.py"
