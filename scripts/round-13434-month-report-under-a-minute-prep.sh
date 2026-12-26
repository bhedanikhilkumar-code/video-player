#!/bin/sh
# Round 13434 (w11): the month report counts the watching it has.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-month-report-under-a-minute-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  rm -f "$f"
done
BASE="$(git rev-parse HEAD)"
OLD_BUNDLE=$(ls app-1.*.js | head -1)
python3 "scripts/round-$N-month-report-under-a-minute-apply.py" || exit $?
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
TEST="tests/round$N-the-month-report-counts-the-watching-it-has.browser.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the month report counts the watching it has

The Month report chip floored each day of the calendar month to whole seconds, summed them, and then refused outright:
"No watching this month yet." So a device holding 0.4 s this month was told nothing was watched, while the panel above it read
"Today: under a minute". Round 9606 put that rule on the panel, its chart, the calendar and the saved files, and rounds 13425
and 13427 gave it to the week and month cards - a surface that refuses to draw is worse than one that draws a zero.

Measured on the base through the app's own path (the app's own play counter and its own accrual, 0.4 s of watching): the
panel reads "Today: under a minute" and the chip answered with the toast "No watching this month yet." and no file at all.
The report's own raw sum decides now: it is saved, its total reads "under a minute", its week and day rows say "under a
minute" for that watching instead of "No watching", and the best-day line is left out when no day holds a whole second (it
named day zero as "Best day: 0 - 0 sec" once the month was no longer refused).

Guard: tests/round$N-the-month-report-counts-the-watching-it-has.browser.cjs plays a video, adds the sub-second watching,
asserts the panel calls that state "under a minute", clicks the chip, captures the saved Blob and the note, and asserts the
report is saved with "Total watched: under a minute" and no row saying "No watching" - then adds whole seconds and asserts
the report prints "Total watched: 3 sec". Red on the base at "the report does not deny a month it watched ... the chip
answered with its own words: \"No watching this month yet.\"".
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the month report counts the watching it has |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w11): the month report counts the watching it has" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the month report counts the watching it has" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
The Month report chip floored each day of the calendar month to whole seconds, summed them, and then refused outright:
"No watching this month yet." A device holding 0.4 s this month was told nothing was watched, while the panel above it read
"Today: under a minute".

Round 9606 put that rule on the panel, its chart, the calendar and the saved files, and rounds 13425 and 13427 gave it to the
week and month cards. A surface that refuses to draw is worse than one that draws a zero, so this one is the stronger case of
the three.

Measured through the app's own path - one play and 0.4 s of watching - the panel reads "Today: under a minute" and the chip
answered with "No watching this month yet." and no file at all. The report's own raw sum decides now: it is saved, its total
reads "under a minute", its week and day rows say "under a minute" for that watching instead of "No watching", and the
best-day line is left out when no day holds a whole second.

The guard plays a video, adds the sub-second watching, asserts the panel calls that state "under a minute", clicks the chip,
captures the saved Blob and the note, and asserts the report is saved with "Total watched: under a minute" and no row saying
"No watching" - then adds whole seconds and asserts the report prints "Total watched: 3 sec". Red on the base at "the report
does not deny a month it watched ... the chip answered with its own words: \"No watching this month yet.\"".

User-facing: the month report now saves for a month you watched a little, and says "under a minute" instead of refusing with
"No watching this month yet.".
BODY
fi
BUNDLE_NEW=$(sed -n '2p' "/tmp/round-$N-bundle.txt")
[ -n "$BUNDLE_NEW" ] || { echo "prep: the apply did not record the bundle names" >&2; exit 6; }
FILES="index.html scripts/bundles.manifest $BUNDLE_NEW package.json $TEST scripts/round-$N-month-report-under-a-minute-apply.py scripts/round-$N-month-report-under-a-minute-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-month-card.py" "$BASE" $FILES "$OLD_BUNDLE" >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $OLD_BUNDLE"
echo "patch /tmp/module-$N-month-card.py"
