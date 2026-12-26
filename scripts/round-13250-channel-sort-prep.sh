#!/bin/sh
# Round 13250 (w11): the queue's channel sort keeps half of round 5656's promise.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-channel-sort-prep\.sh$/\1/p')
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
python3 "scripts/round-$N-channel-sort-apply.py" || exit $?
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
TEST="tests/round$N-the-channel-sort.browser.cjs"
SHAPE="tests/round$N-the-channel-sort-shape.test.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
[ -f "$SHAPE" ] || { echo "prep: the round's shape test is not in the tree: $SHAPE" >&2; exit 5; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the channel sort remembers its direction

Round 5656 found this family: a chip that names the next direction instead of the order it applied, forgets that order on
reload, and leaves a pile it moved unexplained. The rating chip beside this one was fixed then. The queue's channel sort
was not, and it had both halves of the same defect.

Measured on the base, in a queue of four rows where two have a channel: after a tap the rows with no channel were moved to
the end and nothing said so - the rating chip beside it says "N unrated videos stayed at the end". And the direction lived
in a closure variable, var nextAz = true, while the order it applied was saved with the queue, so after a reload the
queue was still sorted Z to A and the chip read "Sort by channel" - the one thing it could not say was what the person
was looking at.

Now the direction is stored in a key of its own, vp-qchan5655.v1 - the rating chip's vp-qdir5655.v1 is not this chip's to
write - and the chip names the order it applied, both ways. The rows with no channel are still left at the end, because
that is where they belong, and the line beside the chip says how many and in which singular or plural. Both sentences
were already translated in Hindi and Gujarati; the three new ones come from words the app already has.

Guard: tests/round$N-the-channel-sort.browser.cjs drives a queue of four rows, two with a channel and two without, taps
the chip, and asserts the remembered direction after a reload FIRST - that is the half a future reader will not believe -
then the sentence about the rows it left behind, then the Z to A pass and the order it wrote. Red on the base at the
direction, green with this.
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
  printf '%s\n' "Round $N (w11): the channel sort remembers its direction" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the channel sort remembers its direction" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
Round 5656's family, one chip over. The queue's channel sort names the next direction instead of the order it applied,
forgets that order when the page reloads, and moves every row it cannot name to the end without saying so.

Measured on the base with a queue of four rows, two with a channel: after a tap the two rows with no channel sat at the
end and the only thing on screen was "Queue sorted by channel, A to Z". After a reload the queue was still sorted Z to A
and the chip read "Sort by channel" - it could not say what order the person was looking at, because the direction was a
closure variable while the order it applied was saved with the queue.

Now the direction is stored, in a key of its own (the rating chip's direction is not this chip's to write), and the chip
names the order it applied both ways. The rows with no channel are still left at the end - that is where they belong -
and the line beside the chip says "2 videos with no channel stayed at the end", the sentence the rating sort beside it
already had for its unrated pile. The new strings are built from words the app already has and are translated in Hindi
and Gujarati.

The guard drives a queue of four rows with a mix of known and unknown channels, sorts, reloads, and asserts the
remembered direction first, then the sentence, then the Z to A pass and the order it wrote. Red on the base at the
direction, green with this.
BODY
fi
BUNDLE_OLD=$(sed -n '1p' "/tmp/round-$N-bundle.txt")
BUNDLE_NEW=$(sed -n '2p' "/tmp/round-$N-bundle.txt")
[ -n "$BUNDLE_OLD" ] && [ -n "$BUNDLE_NEW" ] || { echo "prep: the apply did not record the bundle names" >&2; exit 6; }
FILES="index.html scripts/bundles.manifest $BUNDLE_NEW package.json $TEST $SHAPE scripts/round-$N-channel-sort-apply.py scripts/round-$N-channel-sort-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-channel-sort.py" "$BASE" $FILES "$BUNDLE_OLD" >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $BUNDLE_OLD"
echo "patch /tmp/module-$N-channel-sort.py"
