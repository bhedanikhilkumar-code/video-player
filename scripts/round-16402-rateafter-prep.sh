#!/bin/sh
# 16402 (w11): the after-finishing rating card reports which rating is set.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-rateafter-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
BASE="${VP_TREE_BASE:-${VP_BASE:-$(git rev-parse HEAD)}}"
if [ -z "${VP_TREE_BASE:-}" ]; then
  TIP=$(git rev-parse origin/main)
  if [ "$BASE" != "$TIP" ] && git merge-base --is-ancestor "$BASE" "$TIP" 2>/dev/null; then BASE="$TIP"; fi
fi
git reset --hard --quiet "$BASE"
OLDB=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]\{10\}\.js' | head -1)
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  rm -f "$f"
done
BASE="$(git rev-parse HEAD)"
python3 "scripts/round-$N-apply.py" "$N" || exit $?
NEWB=$(grep -o 'app-1\.[0-9a-f]\{10\}\.js' index.html | head -1)
[ "$NEWB" != "$OLDB" ] || { echo "prep: the bundle was not rewritten" >&2; exit 5; }
T1="tests/round$N-the-after-finish-rating-card-reports-its-star.test.cjs"
[ -f "$T1" ] || { echo "prep: the guard is not in the tree: $T1" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the after-finishing rating card reports which rating is set

Round 16233 made the info row's five stars report only the chosen one, and 16244 gave the row its own label. The card that
appears when a video ends has its own five stars, built in the bundle, and they said what each one rates and never said
which one is set - so the surface a person meets most often was the one that told a screen reader nothing.

Each star now carries aria-pressed, set from the rating the video already has when the card is built and re-set for all
five after a tap, from the same store the info row reads. The guard is a shape test: it reads index.html's bundle and
holds the card's builder and its tap handler to that rule.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the after-finish rating card reports its star |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
FILES="index.html package.json $NEWB scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md $T1 scripts/round-$N-apply.py scripts/round-$N-rateafter-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-rateafter.py" "$BASE" $FILES "$OLDB" >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $OLDB"
echo "patch /tmp/module-$N-rateafter.py"
