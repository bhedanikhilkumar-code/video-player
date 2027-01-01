#!/bin/sh
# 16651 (w11): the local loop line asks for the end that is still missing.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-chapundo-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
BASE="${VP_TREE_BASE:-${VP_BASE:-$(git rev-parse HEAD)}}"
if [ -z "${VP_TREE_BASE:-}" ]; then
  TIP=$(git rev-parse origin/main)
  if [ "$BASE" != "$TIP" ] && git merge-base --is-ancestor "$BASE" "$TIP" 2>/dev/null; then BASE="$TIP"; fi
fi
git reset --hard --quiet "$BASE"
OLDS=$(git show HEAD:index.html | grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' | sort -u | tr '\n' ' ')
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
python3 "scripts/round-$N-chapundo-apply.py" "$N" || exit $?
NEWS=$(grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' index.html | sort -u | tr '\n' ' ')
[ "$NEWS" != "$OLDS" ] || { echo "prep: no bundle was rewritten" >&2; exit 5; }
DEL=""
for f in $OLDS; do
  case " $NEWS " in *" $f "*) ;; *) DEL="$DEL $f" ;; esac
done
DEL=$(printf '%s' "$DEL" | sed 's/^ *//;s/ *$//')
CHANGED=""
for f in $NEWS; do
  case " $OLDS " in *" $f "*) ;; *) CHANGED="$CHANGED $f" ;; esac
done
CHANGED=$(printf '%s' "$CHANGED" | sed 's/^ *//;s/ *$//')
[ -n "$DEL" ] || { echo "prep: no bundle name changed, so there is nothing to delete" >&2; exit 6; }
T1="tests/round$N-the-split-offers-your-chapters-back.browser.cjs"
[ -f "$T1" ] || { echo "prep: the guard is not in the tree: $T1" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round 16651 (w11): the auto-chapter split offers your own chapters back

"Auto chapters: Every 5 min / Every 10 min" cleared the chapter list before it wrote its own Part 1, Part 2, Part 3, so a
person who had marked their own chapters lost them to one tap with nothing said and no way back. Measured on the base with a
twelve-minute file: a chapter added at 2:00 became Part 1/2/3, the toast line stayed empty and no Undo was offered.

The split now keeps what it replaced and, when there was something of the person's, says "Your own chapters were replaced."
and offers the app's own Undo note - the same offer the other destructive tap in this box (Clear loop) has had since 7568 -
which puts the old list back. The new sentences carry their Hindi and Gujarati rows in the same round. The split itself, the
20-chapter cap and the "It stopped at 20 chapters" line are unchanged.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the auto-chapter split offers your own chapters back |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
FIX="tests/round16651-twelve-minutes.mp4"
[ -f "$FIX" ] || { echo "prep: the twelve-minute fixture is not in the tree: $FIX" >&2; exit 7; }
FILES="index.html package.json $CHANGED scripts/bundles.manifest $FIX docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md $T1 scripts/round-$N-chapundo-apply.py scripts/round-$N-chapundo-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-loopline.py" "$BASE" $FILES $DEL >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $DEL"
echo "patch /tmp/module-$N-loopline.py"
