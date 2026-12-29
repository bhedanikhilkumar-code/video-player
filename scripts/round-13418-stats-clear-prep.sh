#!/bin/sh
# Round 13418 (w11): the finish rate goes with the stats it was earned from.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-stats-clear-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  rm -f "$f"
done
BASE="$(git rev-parse HEAD)"
python3 "scripts/round-$N-stats-clear-apply.py" || exit $?
BASEVER=$(python3 -c "import json;print(json.load(open('package.json'))['version'])")
NEWVER=$(python3 - "$BASEVER" <<'PY'
import sys
major, minor, patch = [int(x) for x in sys.argv[1].split('.')]
print('%d.%d.%d' % ((major + 1, 0, 0) if minor >= 9 else (major, minor + 1, 0)))
PY
)
python3 - "$NEWVER" <<'PY'
import json, sys
p = 'package.json'
raw = open(p, encoding='utf8').read()
old = json.loads(raw)['version']
new = sys.argv[1]
if new == old:
    raise SystemExit('prep: the version is already ' + old)
if [int(x) for x in new.split('.')] <= [int(x) for x in old.split('.')]:
    raise SystemExit('prep: refusing to write a version that is not ahead of the base (' + old + ' -> ' + new + ')')
open(p, 'w', encoding='utf8').write(raw.replace('"version": "%s"' % old, '"version": "%s"' % new, 1))
now = json.load(open(p))['version']
if now != new:
    raise SystemExit('prep: wrote ' + now + ' but meant ' + new)
print('prep: version ' + old + ' -> ' + now)
PY
TEST="tests/round$N-the-finish-rate-goes-with-the-stats.browser.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the finish rate goes with the stats it was earned from

The Watch insights line drew its finish rate from the library's history, and the stats card's own Clear does not touch history.
So after Clear the panel read "Nothing counted yet. Watch a video and your stats appear here." directly over "Finish rate: 50% ·
4 started": one sentence saying nothing has been counted, the next one counting.

Measured through the app's own path (not a hand-seeded store): a real play writes the stats - totals "1 YouTube play" - the
insight line carries the rate, and the card's Clear empties the totals while the rate stayed. The rate is a record earned from
the watch data, so it goes with the data it was earned from - the rule round 7640 set for the best streak, which Clear takes
with it for the same reason - and it comes back with the next play, because the history it describes was never cleared.

Guard: tests/round$N-the-finish-rate-goes-with-the-stats.browser.cjs seeds three history rows (two done), plays a video so the
app writes its own stats, asserts the totals counted the play and the insight line carries the rate, clicks the card's Clear,
and asserts the totals say "Nothing counted yet" while the insight line no longer carries a finish rate - then plays again and
asserts the rate returns. Red on the base at "the insight line does not keep a finish rate over a panel that says nothing has
been counted ... It said: Finish rate: 50% · 4 started".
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the finish rate goes with the stats |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w11): the finish rate goes with the stats it was earned from" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the finish rate goes with the stats it was earned from" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
The Watch insights line drew its finish rate from the library's history, and the stats card's own Clear does not touch history.
So after Clear the panel read "Nothing counted yet. Watch a video and your stats appear here." directly over "Finish rate: 50% ·
4 started" - one sentence saying nothing has been counted, the next one counting.

Measured through the app's own path rather than a hand-seeded store: a real play writes the stats ("1 YouTube play"), the
insight line carries the rate, and the card's Clear empties the totals while the rate stayed.

The rate is a record earned from the watch data, so it goes with the data it was earned from - the rule round 7640 set for the
best streak, which Clear takes with it for the same reason - and it comes back with the next play, because the history it
describes was never cleared.

The guard seeds three history rows, plays a video so the app writes its own stats, asserts the totals counted the play and the
insight line carries the rate, clicks the card's Clear, and asserts the totals say "Nothing counted yet" while the insight line
no longer carries a finish rate - then plays again and asserts the rate returns. Red on the base at "the insight line does not
keep a finish rate over a panel that says nothing has been counted ... It said: Finish rate: 50% · 4 started".

User-facing: clearing your watch stats now clears the finish rate with them, instead of leaving a rate standing over a panel
that says nothing has been counted. It comes back as soon as you watch something.
BODY
fi
FILES="index.html package.json $TEST scripts/round-$N-stats-clear-apply.py scripts/round-$N-stats-clear-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-stats-clear.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "patch /tmp/module-$N-stats-clear.py"
