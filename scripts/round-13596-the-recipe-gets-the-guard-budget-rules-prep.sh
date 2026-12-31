#!/bin/sh
# Round 13596 (w11, tooling): the landing recipe gets the guard-budget rules.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-the-recipe-gets-the-guard-budget-rules-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
BASE="$(git rev-parse HEAD)"
if ! grep -q '^### A declaration is for the worst box' docs/landing-recipe.md; then
  cat >> docs/landing-recipe.md <<'SEC'

### A declaration is for the worst box, and the wall must be named

Two rules from 2026-12-23, the same lesson as the loop status and the starved box: the number you measure under ideal
conditions is not the number the tool holds you to.

- A guard's declared budget is a budget for the worst box, not the best one. Measure it with one other browser guard
  running, because a landing's sample kills at the declaration. w6 measured all 294 guards: the only two close to their
  declarations, 8476 at 85 per cent and 13343 at 83, were fine alone and became 118 and 85 per cent the moment one
  concurrent guard shared the one-core box. 13343 now declares 150 against 68.4 s alone and 96.9 s under load.
- A sweep whose wall is shorter than a guard's declaration turns a legitimate guard into a TIME reading. w6 measured
  round13358 at 111 s against its 180 s declaration, and the sweep's 100 s wall made it look killed - and the overrun rule
  cannot catch it, because the kill happens inside the declaration. So the wall has to sit above the largest declaration,
  or a wall-kill has to be reported as unmeasured with that reason rather than as a result. Either way the number a lane
  reads depends on the wall, so the wall must be named in the output.
SEC
fi
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<'LANENOTE'

## Round 13596 (w11): the recipe gets the guard-budget rules

The recipe now says what a declared budget is for: the worst box, measured with one other browser guard running, with w6's
census behind it (only 8476 and 13343 were close; 13343 went 83 per cent alone to 85 under load and now declares 150 against
68.4 s alone and 96.9 s loaded). And it says what a sweep wall does to a reading: a wall shorter than a declaration turns a
legitimate guard into a TIME reading that looks like a kill, and the overrun rule cannot see it because the kill is inside the
declaration - so the wall sits above the largest declaration or the kill is reported as unmeasured with that reason, and the
wall is named in the output.

My own day is the evidence for the second rule: 13488 was refused four times, once with "this round's own sample does not fit
this call: 9 guards about to run, up to 390 s" at VP_CALL_BUDGET 600, and landed at 1500. The number I read was a function of
the wall I gave it.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the recipe gets the guard-budget rules |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
printf '%s\n' "Round $N (w11): the recipe gets the guard-budget rules" > "/tmp/msg-$N.txt"
printf '%s\n' "Round $N (w11): the recipe gets the guard-budget rules" > "/tmp/title-$N.txt"
cat > "/tmp/body-$N.txt" <<'BODY'
docs/landing-recipe.md now says what a declared budget is for and what a wall does to a reading, both measured today.

A guard's declared budget is a budget for the worst box, not the best: measure it with one other browser guard running,
because a landing's sample kills at the declaration. w6's census of all 294 guards found only 8476 (85 per cent) and 13343
(83 per cent) close to their declarations, both fine alone and 118 and 85 per cent with one concurrent guard on the one-core
box; 13343 now declares 150 against 68.4 s alone and 96.9 s under load.

A sweep whose wall is shorter than a guard's declaration turns a legitimate guard into a TIME reading: round13358 ran 111 s
against its 180 s declaration and the sweep's 100 s wall made it look killed, and the overrun rule cannot catch it because the
kill is inside the declaration. So the wall sits above the largest declaration, or a wall-kill is reported as unmeasured with
that reason rather than as a result - and the wall is named in the output, because the number a lane reads depends on it.

Tooling: nothing a person using the player can see.
BODY
FILES="docs/landing-recipe.md docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md scripts/round-$N-the-recipe-gets-the-guard-budget-rules-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-recipe3.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete"
echo "patch /tmp/module-$N-recipe3.py"
