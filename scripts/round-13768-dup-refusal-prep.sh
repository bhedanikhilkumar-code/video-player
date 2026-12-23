#!/bin/sh
# Round 13768 (w11): one refused action says the same warning three times.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
# Round 13768: the landing runs this prep inside its own lock, after it has written the round's ledger row and its
# version into the tree - so the reset belongs only to a standalone run, where the row is not there yet.
if ! grep -q '^13768' rounds/NUMBERS.md 2>/dev/null; then
  git reset --hard --quiet origin/main
fi
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  rm -f "$f"
done
python3 scripts/round-13768-dup-refusal-apply.py || exit $?
TEST="tests/round13768-dup-refusal.browser.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round 13768 (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<'LANENOTE'

## Round 13768 (w11): one refused action says the same warning three times

With every write refused, one press of "+ Add to queue" put the app's one refusal sentence on the line, said it again
900 ms later as the storage warning behind it, and then put the line it displaced back on the queue - so the same
sentence came round a third time six seconds later. Measured on the base: paints at 4.0 s, 4.9 s and 11.0 s, one
distinct sentence. The fail path's requeue now skips a sentence identical to the one replacing it, ignoring the
invisible character round 11202 appends to a repeated sentence, because the copy taken off the line carries it. A
displaced note with different words still comes back, which is what round 8725 asked for.

This came out of the storage-failure sweep of the prefs surface: every control that writes refuses honestly (the Speed
chip, the queue, the vinyl look), and the one thing wrong was the warning being read three times. The sweep's other
note, for the record: a selector that grabs the page's global buttons measures the same control three times and
reports it as three, so the first two passes of the sweep were thrown away.

Guard: tests/round13768-dup-refusal.browser.cjs refuses every write, presses the queue control, and asserts (a) a
displaced note with different words is still read again, (b) no paint of the refusal sentence later than 3 s after the
press. Red on the base at (b) with the paints above.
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
