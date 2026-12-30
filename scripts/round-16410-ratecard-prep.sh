#!/bin/sh
# 16403 (w11): the after-finishing rating card says plainly that nothing is pressed.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-ratecard-prep\.sh$/\1/p')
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
for d in /tmp/land-tooling-*; do
  [ -d "$d" ] || continue
  find "$d" -maxdepth 0 -mmin +45 -exec rm -rf {} + 2>/dev/null || true
done
BASE="$(git rev-parse HEAD)"
python3 "scripts/round-$N-apply.py" "$N" || exit $?
NEWB=$(grep -o 'app-1\.[0-9a-f]\{10\}\.js' index.html | head -1)
[ "$NEWB" != "$OLDB" ] || { echo "prep: the bundle was not rewritten" >&2; exit 5; }
T1="tests/round$N-the-card-says-nothing-is-pressed.test.cjs"
[ -f "$T1" ] || { echo "prep: the guard is not in the tree: $T1" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the after-finishing rating card says plainly that nothing is pressed

16402 gave the after-finishing card's five stars a pressed state, set when the card was built from the rating the video
already has and re-set after a tap. Checked in a real browser on the landed base (app-1.698a6a3204) before writing this:
the card opens with ["false","false","false","false","false"], a tap on the fourth star writes {"dQw4w9WgXcQ":4} and that
star flips to true in the same click that removes the card, and #rateRow then reads [false,false,false,true,false]. The
card's hook returns before showing it when vpRateOf(id) > 0, so the card only ever exists for an unrated video and the
build-time read could never find a rating: that half was dead code that described a promise the card cannot keep.

The stars now say "not pressed" plainly, the tap still re-sets all five from the store it wrote to, and nothing about what
a person sees changes. The guard holds the card to that shape, keeps the hook's unrated-only rule in place, and keeps the
info row's own 16233 rule - the surface where a pressed star is actually on screen.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the rating card says plainly that nothing is pressed |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
FILES="index.html package.json $NEWB scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md $T1 scripts/round-$N-apply.py scripts/round-$N-ratecard-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-ratecard.py" "$BASE" $FILES "$OLDB" >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $OLDB"
echo "patch /tmp/module-$N-ratecard.py"
