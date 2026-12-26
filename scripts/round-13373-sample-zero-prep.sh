#!/bin/sh
# Round 13373 (w11): VP_GUARD_SAMPLE=0 samples almost every node guard - the opposite of what a cap of zero means.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-sample-zero-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  rm -f "$f"
done
BASE="$(git rev-parse HEAD)"
VP_ROUND="$N" python3 "scripts/round-$N-sample-zero-apply.py" || exit $?
TEST="tests/round$N-a-sample-of-zero-runs-nothing.test.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): a sample of zero samples nothing

VP_GUARD_SAMPLE and VP_BROWSER_SAMPLE are caps on a landing's guard sample, not switches. Zero is the obvious way to say "run
none", and for the node sample it meant the opposite: with limit 0 the name room floored at 1, the rotation room went to -1,
and ordered[:-1] is every candidate but the last. A lane that set 0 to save time got 41 guards and 1,310 s of declared
budgets, and the finish refused. That is a bug that punishes the person using it by intuition.

Measured on the base (bbf56100) by calling sample_guards directly: VP_GUARD_SAMPLE=0 chose 29 of 30 candidates. With the
clamp it chooses none, and reports all 30 as left. A cap of one is exactly one - the guard whose name mentions the touched
file, which was already never sampled away. The default 24 still fills 24.

The browser cap already read 0 as none (ordered[:0]); it now clamps the same way, so the two flags finally mean the same
thing at 0, and docs/guard-discipline.md carries the sentence: "0 is not off: for guards it is the worst case, for browser
guards it is none" - with the shape that actually fits a 120 s call, VP_GUARD_SAMPLE=1 VP_BROWSER_SAMPLE=0.

Guard: tests/round$N-a-sample-of-zero-runs-nothing.test.cjs calls scripts/land.py's sample_guards three times - 0, 1 and the
default - and asserts none, exactly the name-matching one, and 24 of 30. Red on the base at "VP_GUARD_SAMPLE=0 must sample
no node guards - it chose 29 of 30", green with this. Tooling round: no player source, so no version bump and no release.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): a sample of zero samples nothing |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w11): a sample of zero samples nothing" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): a sample of zero samples nothing" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
VP_GUARD_SAMPLE and VP_BROWSER_SAMPLE are caps on a landing's guard sample, not switches. Zero is the obvious way to say "run
none" and for the node sample it meant the opposite: with limit 0 the name room floored at 1, the rotation room went to -1,
and ordered[:-1] is every candidate but the last. A lane that set 0 to save time got 41 guards and 1,310 s of declared
budgets, and the finish refused - a bug that punishes the person using it by intuition.

Measured on the base (bbf56100) by calling sample_guards directly: VP_GUARD_SAMPLE=0 chose 29 of 30 candidates. With the
clamp it chooses none and reports all 30 as left. A cap of one is exactly one - the guard whose name mentions the touched
file, which was already never sampled away - and the default 24 still fills 24.

The browser cap already read 0 as none; it clamps the same way now, so both flags mean the same thing at 0, and
docs/guard-discipline.md carries the sentence with the shape that fits a 120 s call: VP_GUARD_SAMPLE=1 VP_BROWSER_SAMPLE=0.

The guard calls sample_guards three times - 0, 1 and the default - and asserts none, exactly the name-matching one, and 24 of
30. Red on the base at "VP_GUARD_SAMPLE=0 must sample no node guards - it chose 29 of 30"; green with this.

User-facing: nothing changes on screen. This is the desk's own flag behaving the way its name says.
BODY
fi
FILES="scripts/land.py docs/guard-discipline.md $TEST scripts/round-$N-sample-zero-apply.py scripts/round-$N-sample-zero-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-sample-zero.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "patch /tmp/module-$N-sample-zero.py"
