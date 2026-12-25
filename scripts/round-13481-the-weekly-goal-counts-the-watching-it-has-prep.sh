#!/bin/sh
# Round 13481 (w11): the weekly goal counts the watching it has.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-the-weekly-goal-counts-the-watching-it-has-prep\.sh$/\1/p')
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
python3 "scripts/round-$N-the-weekly-goal-counts-the-watching-it-has-apply.py" || exit $?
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
TEST="tests/round$N-the-weekly-goal-counts-the-watching-it-has.browser.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the weekly goal counts the watching it has

The weekly goal line floored each day of the week before adding the days up, so a week holding 0.4 s of watching summed to
nothing and the line said "This week: No watching / 3 hr (0%)" while the panel a few lines above it read "This week: under a
minute" about the same watching. Round 9606's rule - watching that floors to no whole second is "under a minute", never
"No watching" - reached the panel, its chart, the calendar and the saved files, and rounds 13425, 13427, 13434 and 13456 gave
it to the week card, the month card, the Month report and the Data estimate. This was the last line that prints a week's
watching and it was left behind.

Measured on the base through the app's own path (the app's own play counter and its own accrual, 0.4 s of watching): the
panel reads "This week: under a minute" and the goal line read "This week: No watching / 3 hr (0%)". The week is summed in
raw seconds now and floored once for the figure, so a part-second week says "under a minute", and a week of whole seconds
still prints its time.

The same per-day floor sits on the daily goal line ("Today's goal: No watching / 15 min (0%)" for a day holding 0.4 s). That
is a separate surface with its own sentence, so it is its own round and this one does not touch it.

A box restart takes the token file with it: the vault materialises in the box that runs the landing (git, node_modules), not
in the small tools box, and reading it from there reads as a lost token. Check the landing box before reporting it missing.

Guard: tests/round$N-the-weekly-goal-counts-the-watching-it-has.browser.cjs sets a 3 hr weekly goal, plays a video, adds the
sub-second watching through the app's own accrual, repaints through the app's own language registry and asserts the panel
calls that state "under a minute" while the goal line does not deny it - then adds whole seconds and asserts the line reads
"This week: 3 sec / 3 hr (0%)". Red on the base at "the weekly goal does not deny a week it watched ... It read: \"This week:
No watching / 3 hr (0%)\"".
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the weekly goal counts the watching it has |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w11): the weekly goal counts the watching it has" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the weekly goal counts the watching it has" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
The weekly goal line floored each day of the week before adding the days up, so a week holding 0.4 s of watching summed to
nothing and the line said "This week: No watching / 3 hr (0%)" while the panel above it read "This week: under a minute"
about the same watching.

Round 9606's rule - watching that floors to no whole second is "under a minute", never "No watching" - reached the panel, its
chart, the calendar and the saved files, and rounds 13425, 13427, 13434 and 13456 gave it to the week card, the month card,
the Month report and the Data estimate. This was the last line that prints a week's watching and it was left behind.

Measured through the app's own path - one play and 0.4 s of watching - the panel reads "This week: under a minute" and the
goal line read "This week: No watching / 3 hr (0%)". The week is summed in raw seconds now and floored once for the figure,
so a part-second week says "under a minute" and a week of whole seconds still prints its time.

The guard sets a 3 hr weekly goal, plays a video, adds the sub-second watching, repaints through the app's own language
registry and asserts the panel calls that state "under a minute" while the goal line does not deny it - then adds whole
seconds and asserts the line reads "This week: 3 sec / 3 hr (0%)". Red on the base at "the weekly goal does not deny a week
it watched ... It read: \"This week: No watching / 3 hr (0%)\"".

User-facing: the weekly goal now says "under a minute" for a week you watched a little, instead of "No watching".
BODY
fi
BUNDLE_NEW=$(sed -n '2p' "/tmp/round-$N-bundle.txt")
[ -n "$BUNDLE_NEW" ] || { echo "prep: the apply did not record the bundle names" >&2; exit 6; }
FILES="index.html scripts/bundles.manifest $BUNDLE_NEW package.json $TEST scripts/round-$N-the-weekly-goal-counts-the-watching-it-has-apply.py scripts/round-$N-the-weekly-goal-counts-the-watching-it-has-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-weekly-goal.py" "$BASE" $FILES "$OLD_BUNDLE" >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $OLD_BUNDLE"
echo "patch /tmp/module-$N-weekly-goal.py"
