#!/bin/sh
# Round 13250 (w11): the queue's channel sort keeps half of round 5656's promise.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-guard-budget-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
# Main, 08:04: the prep fetches main itself, so a base that moves while the gate runs stops being a conflict - the
# re-apply inside the lock lands on whatever main is then. The reset is BEFORE the fix, never after, or the round is
# applied twice. Untracked bundles an earlier round left behind are dropped here; tracked ones are never touched, because
# they are the base's own bundles and deleting them is what made check-bundles report three missing.
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  rm -f "$f"
done
BASE="$(git rev-parse HEAD)"
VP_ROUND="$N" python3 "scripts/round-$N-guard-budget-apply.py" || exit $?
TEST="tests/round$N-the-guard-budget-shape.test.cjs"
SHAPE="tests/round$N-the-guard-budget-shape.test.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
[ -f "$SHAPE" ] || { echo "prep: the round's shape test is not in the tree: $SHAPE" >&2; exit 5; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the quiet-hours guard declares its own budget

tests/round13067-the-quiet-hours-alarm-leaves-a-record.browser.cjs declared no GUARD-BUDGET, so scripts/land.py's
guard_budget() gave it the 30 s default. It takes 38 s alone on an idle box - measured three times at 8e1ecc50, exit 0
each time - so a landing's sample killed it at 30 s, and because it names index.html and package.json it is sampled on
most rounds. That is the BUDGET FAILURE every lane has been paying.

The number was never the file's claim; it was the tool's default for a guard that declares nothing. The declaration is
now in the form land.py reads, sized for the sample's contention rather than the idle measurement, the way round 8501
went from 16.5 s alone to 60 s declared and round 11221 from 32.5 s to 65 s.

Two rules earned the hard way while measuring this, both now part of how I work:
- never remove a path in the worktree without git ls-files --error-unmatch on it first. I deleted a bundle I believed was
  untracked; it was tracked, because my own 13285 commit created it, and every measurement after that ran against a tree
  whose index.html named a file that was not there. The app threw, and I nearly reported it as an app defect.
- every diagnosis carries the differential: same tip, the standard harness (tests/round538-harness.cjs), does it boot?
  If the harness boots the tip and the guard does not, the fault is the guard's setup or the measurement, not the app.

Proof: land.py's guard_budget() reads 30.0 on the base and 100.0 on the tree, the apply script refuses unless its own
read-back is 100.0, and the guard itself passes with the declaration in place (39 s, its own PASS line).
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the Matroska reader |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w11): the quiet-hours guard declares its own budget" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the quiet-hours guard declares its own budget" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
tests/round13067-the-quiet-hours-alarm-leaves-a-record.browser.cjs declared no GUARD-BUDGET, so scripts/land.py gave it the
30 s default. It takes 38 s alone on an idle box - measured three times at 8e1ecc50, exit 0 each time - so a landing's
sample killed it at 30 s, and because it names index.html and package.json it is sampled on most rounds. Every lane landing
a round that touches either file has been paying those seconds.

The 30 s was never this guard's claim. It is land.py's guard_budget default for a guard that declares nothing, and the
declaration is the only place the number should live (round 8516's mechanism). This adds it, sized for the sample's
contention rather than for the idle measurement: 100 s, which is the margin round 8501 needed (16.5 s alone, 60 s
declared) and round 11221 needed (32.5 s alone, 65 s declared).

No behaviour changes. The guard is not skipped, its assertions are untouched, and the sampler learns nothing new to avoid -
the number it is given is now true.

Proof: land.py's own reader, guard_budget(), returns 30.0 on the base and 100.0 on the tree, and the apply script refuses
unless its read-back is 100.0. The guard passes with the declaration in place (39 s, its own PASS line), and the shape
test asserts the declaration in the form that reader matches and that it is at least twice the measured alone time.

Two lines in the lane note carry the rules this cost: never remove a path in the worktree without git ls-files
--error-unmatch on it first (I deleted a tracked bundle I believed was untracked, and every measurement after it ran
against a tree whose index.html named a missing file - I nearly reported the app as broken), and every diagnosis carries
the differential of the same tip under the standard harness before anything is called an app defect.
BODY
fi
FILES="tests/round13067-the-quiet-hours-alarm-leaves-a-record.browser.cjs $TEST scripts/round-$N-guard-budget-apply.py scripts/round-$N-guard-budget-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-guard-budget.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete "
echo "patch /tmp/module-$N-guard-budget.py"
