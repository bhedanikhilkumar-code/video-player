#!/bin/sh
# 16111 (w11): the folder-card guard waits for the panel and asserts the offer the card actually makes.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-guard-folder-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  rm -f "$f"
done
BASE="$(git rev-parse HEAD)"
python3 "scripts/round-$N-apply.py" || exit $?
T1="tests/round12964-the-folder-card-stops-matching-a-file-that-is-not-in-front.browser.cjs"
[ -f "$T1" ] || { echo "prep: the guard is not in the tree: $T1" >&2; exit 4; }
grep -q "waitPanel" "$T1" || { echo "prep: $T1 does not wait for the panel" >&2; exit 5; }
grep -q 'film.hi.srt' "$T1" || { echo "prep: $T1 does not assert the sibling offer" >&2; exit 6; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the folder-card guard waits for the panel and asserts the offer the card makes

tests/round12964 picked its batch 2.4 s after a link was loaded, the same race round 16081 fixed in the two subtitle-row
guards, so it now waits for '#controls:not([hidden])' too. Under that wait its next step failed on its own premise: with
film.mp4 open and only film.srt in the batch it expected a chip reading 'film.srt', and measured "Matched subtitle
film.srt" with no chip at all.

That is not the app losing the offer. Round 12975 made an exact match load itself and left the row offering the
language-suffixed files beside it, which is what the card's own hint promises. The guard asserted the pre-12975 shape.
It now asserts the current one: one exact file means no chip, and film.srt beside film.hi.srt means the exact file loads
itself and film.hi.srt is the chip.

Same rule as 16081, from the other side: a guard that encodes a shape the app changed reads exactly like a defect, and
the fix is to measure the app's current promise rather than to re-assert the old one.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the folder-card guard waits for the panel |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
FILES="$T1 scripts/round-$N-apply.py scripts/round-$N-guard-folder-prep.sh docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-guard-folder.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete "
echo "patch /tmp/module-$N-guard-folder.py"
