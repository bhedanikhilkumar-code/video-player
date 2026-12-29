#!/bin/sh
# Round 13470 (w11): re-pin 10093's rating counter to the readout the card draws now. Tooling: no player source, no version bump.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-rating-counter-repin-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  rm -f "$f"
done
BASE="$(git rev-parse HEAD)"
python3 "scripts/round-$N-rating-counter-repin-apply.py" || exit $?
TEST="tests/round10093-the-rating-counter-with-one-favourite.test.cjs"
[ -f "$TEST" ] || { echo "prep: the guard is not in the tree: $TEST" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the rating counter guard reads the readout the card draws

Round 10093's guard sliced the counter's single assignment line and asserted the words "of your favourites are rated" in it.
Round 13333 put the backlog sentence in front of the favourites figure on that same line, so those words moved into the two
sentences above it and the guard went red on a page that still does everything it was written to protect - the same class as
13386's regex against a reworded refusal.

It reads the counter where the card builds it now - the backlog sentence, the favourites sentence and the assignment that
joins them - and asserts each case the card actually draws: one favourite ("1/1 of your favourite is rated"), five ("3/5 of
your favourites are rated"), none (empty), a backlog beside the figure ("2 videos have no rating yet · 3/5 of your favourites
are rated"), and a backlog alone with no dangling separator.

The rule this lane takes from it: when a round changes a sentence the page draws, the guards that assert that sentence are
part of the round.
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
print('prep: the w11 row in docs/lane-notes.md now says ' + count)
PYIDX
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the rating counter guard reads the readout the card draws |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w11): the rating counter guard reads the readout the card draws" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the rating counter guard reads the readout the card draws" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
Round 10093's guard sliced the Rate backlog counter's single assignment line and asserted the words "of your favourites are
rated" in it. Round 13333 put the backlog sentence in front of the favourites figure on that same line, so those words moved
into the two sentences above it - and the guard went red on a page that still does everything it was written to protect.

This is the same class as 13386's regex against a reworded refusal: a guard asserting words the page deliberately stopped
saying in that place.

It reads the counter where the card builds it now - the backlog sentence, the favourites sentence and the assignment that
joins them - and asserts each case the card actually draws: one favourite ("1/1 of your favourite is rated"), five ("3/5 of
your favourites are rated"), none (empty), a backlog beside the figure ("2 videos have no rating yet · 3/5 of your favourites
are rated"), and a backlog alone with no dangling separator.

The rule the lane takes from it: when a round changes a sentence the page draws, the guards that assert that sentence are part
of the round.
BODY
fi
FILES="$TEST scripts/round-$N-rating-counter-repin-apply.py scripts/round-$N-rating-counter-repin-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-rating-counter.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "patch /tmp/module-$N-rating-counter.py"
