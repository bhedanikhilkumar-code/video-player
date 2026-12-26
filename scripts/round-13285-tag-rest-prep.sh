#!/bin/sh
# Round 13250 (w11): the queue's channel sort keeps half of round 5656's promise.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-tag-rest-prep\.sh$/\1/p')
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
VP_ROUND="$N" python3 "scripts/round-$N-tag-rest-apply.py" || exit $?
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
TEST="tests/round$N-the-rest-of-the-tags.browser.cjs"
SHAPE="tests/round$N-the-rest-of-the-tags-shape.test.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
[ -f "$SHAPE" ] || { echo "prep: the round's shape test is not in the tree: $SHAPE" >&2; exit 5; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the tag breakdown names the time it leaves out

Round 13271 closed this hole in the channel list: the note under the column names the whole time it divides, and the
list draws only the channels with a minute or more, ten at most, so the column stopped short of the whole with nothing
saying why. The tag breakdown under it had the same hole and one difference: its shares can honestly pass 100%, because
a video with several tags counts in each of them, so the total a remainder row is the rest OF is the apportionment's own
total and not the number 100.

Measured in the app with four videos, one tag each (alpha 400 s, beta 300 s, gamma 100 s, tiny 30 s): the list read 48%,
36%, 12% and then the note "of time on tagged videos...", so the column added to 96% of the 830 s the note divides, and
the tag under a minute had no row.

The fix is the same remainder row in the same shape: "Other tags - 30 sec - 4%", its share taken as the rest of the
whole's rounded total after the rows already printed, and "<1%" when that rest rounds to nothing. The note is untouched,
including the sentence about passing 100%, because that sentence answers a different question. The tag rows also carry
the total time on every tag out of the row builder now, so the render can say how much of the whole it does not draw.

Guard: tests/round$N-the-rest-of-the-tags.browser.cjs seeds the four videos, their tags and their watch seconds, opens
the Stats card, opens the tag breakdown, asserts each row, asserts the remainder row, asserts the note still says the
shares can pass 100%, and adds the printed shares to require exactly 100 as its last case. Red on the base at the
remainder row, green with this.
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
  printf '%s\n' "Round $N (w11): the tag breakdown names the time it leaves out" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the tag breakdown names the time it leaves out" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
Round 13271 closed this hole in the channel list: the note under the column names the whole time it divides, and the list
draws only the entries with a minute or more, ten at most, so the column stopped short of the whole with nothing saying
why. The tag breakdown under it had the same hole, with one difference - its shares can honestly pass 100%, because a
video with several tags counts in each of them - so the total a remainder row is the rest OF is the apportionment's own
total, not the number 100.

Measured in the app with four videos, one tag each (alpha 400 s, beta 300 s, gamma 100 s, tiny 30 s): the list read 48%,
36%, 12% and then the note "of time on tagged videos...", so the column added to 96% of the 830 s that note divides, and
the tag under a minute had no row at all.

The fix is the same remainder row in the same shape: "Other tags - 30 sec - 4%", its share taken as the rest of the
whole's rounded total after the rows already printed, and "<1%" when that rest rounds to nothing, which is round 7517's
rule. The note is untouched, including its sentence about shares passing 100%, because that sentence answers a different
question. The row builder now hands the render the time on every tag, so it can say how much of the whole it does not
draw.

The guard seeds the four videos, their tags and their watch seconds, opens the Stats card, opens the tag breakdown,
asserts each row's name, time and share, asserts the remainder row, asserts the note still carries its over-100% sentence,
and adds the printed shares to require exactly 100 - that last case names the arithmetic when it fails, not a row. Red on
the base at the remainder row, green with this.
BODY
fi
BUNDLE_OLD=$(sed -n '1p' "/tmp/round-$N-bundle.txt")
BUNDLE_NEW=$(sed -n '2p' "/tmp/round-$N-bundle.txt")
[ -n "$BUNDLE_OLD" ] && [ -n "$BUNDLE_NEW" ] || { echo "prep: the apply did not record the bundle names" >&2; exit 6; }
FILES="index.html scripts/bundles.manifest $BUNDLE_NEW package.json $TEST $SHAPE scripts/round-$N-tag-rest-apply.py scripts/round-$N-tag-rest-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-tag-rest.py" "$BASE" $FILES "$BUNDLE_OLD" >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $BUNDLE_OLD"
echo "patch /tmp/module-$N-tag-rest.py"
