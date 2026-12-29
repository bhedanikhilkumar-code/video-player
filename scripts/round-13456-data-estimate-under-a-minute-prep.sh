#!/bin/sh
# Round 13456 (w11): the data estimate counts the watching it has.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-data-estimate-under-a-minute-prep\.sh$/\1/p')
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
python3 "scripts/round-$N-data-estimate-under-a-minute-apply.py" || exit $?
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
TEST="tests/round$N-the-data-estimate-counts-the-watching-it-has.browser.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the data estimate counts the watching it has

The Data estimate card summed the month's raw seconds and then printed the time through the app's floor, so a month holding
0.4 s read "This month: about 1 MB (0 sec watched)" - the "0 sec" round 9606 called false - while the panel above it read
"Today: under a minute". Round 9606 put that rule on the panel, its chart, the calendar and the saved files, and rounds 13425,
13427 and 13434 gave it to the week card, the month card and the Month report; this is the card that names the month's
watching and was left behind.

Measured on the base through the app's own path (the app's own play counter and its own accrual, 0.4 s of watching): the panel
reads "Today: under a minute" and the card read "This month: about 1 MB (0 sec watched)". The time follows the panel's rule
now, and the estimate keeps its own 1 MB floor - that is a guess about data, not a time.

This round also carries the 13386 guard's fix: that assertion pinned the refusal's exact wording ("placeholder, not a path")
and went red when a later land.py round made the sentence clearer ("a dash is a placeholder for an empty list, not a path").
It asserts the two ideas separately now, so the sentence can keep improving without the guard falling behind.

Guard: tests/round$N-the-data-estimate-counts-the-watching-it-has.browser.cjs plays a video, adds the sub-second watching,
asserts the panel calls that state "under a minute", opens the card through its own toggle and paint registry and asserts it
reads "under a minute" and not "0 sec" - then adds whole seconds and asserts it reads "(3 sec watched)". Red on the base at
"the Data estimate does not call a month it watched '0 sec' ... It read: \"This month: about 1 MB (0 sec watched)\"".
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the data estimate counts the watching it has |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w11): the data estimate counts the watching it has" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the data estimate counts the watching it has" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
The Data estimate card summed the month's raw seconds and then printed the time through the app's floor, so a month holding
0.4 s read "This month: about 1 MB (0 sec watched)" while the panel above it read "Today: under a minute".

Round 9606 put that rule on the panel, its chart, the calendar and the saved files, and rounds 13425, 13427 and 13434 gave it
to the week card, the month card and the Month report. This is the card that names the month's watching and was left behind.

Measured through the app's own path - one play and 0.4 s of watching - the panel reads "Today: under a minute" and the card
read "This month: about 1 MB (0 sec watched)". The time follows the panel's rule now; the estimate keeps its own 1 MB floor,
because that is a guess about data rather than a time.

This round also carries the 13386 guard's fix: it pinned the refusal's exact wording and went red when a later land.py round
made the sentence clearer. It asserts the two ideas separately now, so the sentence can keep improving.

The guard plays a video, adds the sub-second watching, asserts the panel calls that state "under a minute", opens the card
through its own toggle and paint registry and asserts it reads "under a minute" and not "0 sec" - then adds whole seconds and
asserts it reads "(3 sec watched)". Red on the base at "the Data estimate does not call a month it watched '0 sec' ... It
read: \"This month: about 1 MB (0 sec watched)\"".

User-facing: the Data estimate now says "under a minute watched" for a month you watched a little, instead of "0 sec".
BODY
fi
BUNDLE_NEW=$(sed -n '2p' "/tmp/round-$N-bundle.txt")
[ -n "$BUNDLE_NEW" ] || { echo "prep: the apply did not record the bundle names" >&2; exit 6; }
FILES="index.html scripts/bundles.manifest $BUNDLE_NEW package.json $TEST tests/round13386-the-tag-comes-before-the-bookkeeping.test.cjs scripts/round-$N-data-estimate-under-a-minute-apply.py scripts/round-$N-data-estimate-under-a-minute-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-month-card.py" "$BASE" $FILES "$OLD_BUNDLE" >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $OLD_BUNDLE"
echo "patch /tmp/module-$N-month-card.py"
