#!/bin/sh
# Round 13250 (w11): the queue's channel sort keeps half of round 5656's promise.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-channel-rest-prep\.sh$/\1/p')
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
VP_ROUND="$N" python3 "scripts/round-$N-channel-rest-apply.py" || exit $?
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
TEST="tests/round$N-the-rest-of-the-channel-time.browser.cjs"
SHAPE="tests/round$N-the-rest-of-the-channel-time-shape.test.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
[ -f "$SHAPE" ] || { echo "prep: the round's shape test is not in the tree: $SHAPE" >&2; exit 5; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the channel breakdown names the time it leaves out

The note under the channel breakdown's column says it divides the time on videos whose channel is known. The list draws
only the channels with a minute or more, ten at most, so a channel under a minute left the column adding to 97% under a
note that named the whole, and the 3% it did not hold had no line at all. Round 10060 named the count past ten; the
channels under a minute were never named, so the person reading the list had to guess where their time went.

Measured in the app with six videos across four known channels (Alpha 600 s, Beta 400 s, Gamma 120 s, Delta 30 s): the
line read "Top channels: Alpha 10 min - Beta 6 min - Gamma 2 min", the breakdown read 52%, 35%, 10% and then the note,
so the column added to 97% of the time the note divides.

The fix is one more row in the same shape, after the tenth, for the time the list does not draw: "Other channels - 30 sec
- 3%". Its share is the rest of 100 after the rows already printed, never a second apportionment, so the row can never
disagree with the column above it; a rest under half a percent says "<1%" (round 7517's rule). One mechanism covers both
holes: the channel under a minute and the channels past the tenth. The label stays the plural category because the app's
singular "Other channel" means a channel it does not know yet, so borrowing it would change what it says.

Guard: tests/round$N-the-rest-of-the-channel-time.browser.cjs seeds the six videos, their channels and their watch
seconds, opens the Stats card, reads the three-channel line, opens the breakdown, asserts each row's name, time and
share, asserts the remainder row, and adds the printed shares to require exactly 100 as its last case. Red on the base at
the remainder row, green with this.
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
  printf '%s\n' "Round $N (w11): the channel breakdown names the time it leaves out" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the channel breakdown names the time it leaves out" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
The note under the channel breakdown's column says it divides the time on videos whose channel is known. The list draws
only the channels with a minute or more, ten at most, so a channel under a minute left the column adding to 97% under a
note that named the whole - and the time it did not hold had no line at all. Round 10060 made the tenth-channel cut name
its count; the channels under a minute were never named, so the person reading the list had to guess where the rest went.

Measured in the app with six videos across four known channels (Alpha 600 s, Beta 400 s, Gamma 120 s, Delta 30 s): the
line read "Top channels: Alpha 10 min - Beta 6 min - Gamma 2 min", the breakdown read 52%, 35%, 10% and then the note
"of time on videos with a known channel". The column added to 97% of the time that note divides, and Delta's 30 s - a
channel the app knows - had no row.

One more row in the same shape, after the tenth, now holds the time the list does not draw: "Other channels - 30 sec -
3%". Its share is the rest of 100 after the rows already printed, never a second apportionment of its own, so the row can
never drift from the column above it; a rest under half a percent says "<1%" rather than "0%", which is round 7517's
rule. One mechanism covers both holes: the channel under a minute and the channels past the tenth. The label stays the
plural category, because the app's singular "Other channel" means a channel it does not know yet and borrowing it here
would change what it says.

The guard seeds the six videos, their channels and their watch seconds, opens the Stats card, reads the three-channel
line, opens the breakdown, asserts each row's name, time and share, asserts the remainder row, and adds the printed
shares to require exactly 100 - that last assertion is what makes the column's arithmetic permanent, so a failure names
the arithmetic rather than a row. Red on the base at the remainder row, green with this.
BODY
fi
BUNDLE_OLD=$(sed -n '1p' "/tmp/round-$N-bundle.txt")
BUNDLE_NEW=$(sed -n '2p' "/tmp/round-$N-bundle.txt")
[ -n "$BUNDLE_OLD" ] && [ -n "$BUNDLE_NEW" ] || { echo "prep: the apply did not record the bundle names" >&2; exit 6; }
FILES="index.html scripts/bundles.manifest $BUNDLE_NEW package.json $TEST $SHAPE scripts/round-$N-channel-rest-apply.py scripts/round-$N-channel-rest-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-channel-rest.py" "$BASE" $FILES "$BUNDLE_OLD" >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $BUNDLE_OLD"
echo "patch /tmp/module-$N-channel-rest.py"
