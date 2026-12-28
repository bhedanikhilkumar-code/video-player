#!/bin/sh
# Round 13250 (w11): the queue's channel sort keeps half of round 5656's promise.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-rb-counter-prep\.sh$/\1/p')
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
VP_ROUND="$N" python3 "scripts/round-$N-rb-counter-apply.py" || exit $?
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
TEST="tests/round$N-the-backlog-counter-counts-the-backlog.browser.cjs"
SHAPE="tests/round$N-the-backlog-counter-shape.test.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
[ -f "$SHAPE" ] || { echo "prep: the round's shape test is not in the tree: $SHAPE" >&2; exit 5; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the Rate backlog counter counts the backlog

The Rate backlog card carries a counter and a list. The list draws every favourite and history video with no rating; the
counter counted favourites only. Measured with one rated favourite and three unrated history videos: the card read "1/1 of
your favourite is rated" directly above three videos asking for stars - a sentence saying the backlog is clear, printed over
the backlog.

The counter names the pile the list draws now, and keeps the favourites figure beside it in its own words, so neither claim
is asked to describe the other's set: "3 videos have no rating yet - 1/1 of your favourite is rated". Rating one of them
takes it out of the list and the counter follows it down.

Guard: tests/round$N-the-backlog-counter-counts-the-backlog.browser.cjs seeds one rated favourite and three unrated history
videos, opens the card, asserts the list draws exactly those three, asserts the counter names the three first and still
carries the favourites figure, then rates the first row and asserts the count drops to two and the row leaves the list. Red
on the base at "the counter names the pile the list draws" with the old sentence quoted.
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
  printf '%s\n' "Round $N (w11): the backlog counter counts the backlog" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the backlog counter counts the backlog" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
The Rate backlog card carries a counter and a list, and the two were describing different sets. The list draws every
favourite and history video with no rating; the counter counted favourites only.

Measured in the app with one rated favourite and three unrated history videos: the card read "1/1 of your favourite is
rated" directly above three videos asking for stars. Read top to bottom that says the backlog is clear, over the backlog.

The counter names the pile the list draws now, and keeps the favourites figure beside it in its own words, so neither claim
is asked to describe the other's set: "3 videos have no rating yet - 1/1 of your favourite is rated". Rating one of them
takes it out of the list and the counter follows it down. Two new sentences, singular and plural, built from words the card
already uses, in Hindi and Gujarati.

The guard seeds one rated favourite and three unrated history videos, opens the card, asserts the list draws exactly those
three, asserts the counter names the three first and still carries the favourites figure, then rates the first row and
asserts the count drops to two and the row leaves the list. Red on the base at "the counter names the pile the list draws"
with the old sentence quoted.
BODY
fi
BUNDLE_OLD=$(sed -n '1p' "/tmp/round-$N-bundle.txt")
BUNDLE_NEW=$(sed -n '2p' "/tmp/round-$N-bundle.txt")
[ -n "$BUNDLE_OLD" ] && [ -n "$BUNDLE_NEW" ] || { echo "prep: the apply did not record the bundle names" >&2; exit 6; }
FILES="index.html scripts/bundles.manifest $BUNDLE_NEW package.json $TEST $SHAPE scripts/round-$N-rb-counter-apply.py scripts/round-$N-rb-counter-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-rb-counter.py" "$BASE" $FILES "$BUNDLE_OLD" >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $BUNDLE_OLD"
echo "patch /tmp/module-$N-rb-counter.py"
