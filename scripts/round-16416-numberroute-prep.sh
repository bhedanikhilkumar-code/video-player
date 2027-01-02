#!/bin/sh
# 16416 (w11): the lane note says how this lane claims a round number.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-numberroute-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
BASE="${VP_TREE_BASE:-${VP_BASE:-$(git rev-parse HEAD)}}"
if [ -z "${VP_TREE_BASE:-}" ]; then
  TIP=$(git rev-parse origin/main)
  if [ "$BASE" != "$TIP" ] && git merge-base --is-ancestor "$BASE" "$TIP" 2>/dev/null; then BASE="$TIP"; fi
fi
git reset --hard --quiet "$BASE"
BASE="$(git rev-parse HEAD)"
T1="tests/round$N-the-lane-note-says-how-to-claim-a-number.test.cjs"
[ -f "$T1" ] || { echo "prep: the guard is not in the tree: $T1" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): how this lane claims a round number

Three rounds were lost in one morning to a number that was already somebody else's: 16403 had merged under w2 while the
ledger still looked free, 16406 was claimed by w30 between the prep and the gate, and each abort cost a prep and a relaunch.
A number is not chosen by looking: picking is claiming, and the pick has to happen before the prep, not at the gate.

\`\`\`
python3 scripts/land.py --number --lane <lane> --why "<what the round does>"
\`\`\`

That prints the next free number on a line of its own and creates refs/claims/<number> in the same call, so the number is
held before a single file is touched and another lane is told who holds it instead of finding out at the merge. Read the
number from the last lines of that output, not from the first line: line one can be the notice that this copy of land.py
re-execs into the one on main, and a number read off that line is not a number at all. If a landing then refuses the number
anyway, the claim is the authority and the ledger row follows the landing that took it.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the lane note says how to claim a round number |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
FILES="docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md $T1 scripts/round-$N-numberroute-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-numberroute.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "patch /tmp/module-$N-numberroute.py"
