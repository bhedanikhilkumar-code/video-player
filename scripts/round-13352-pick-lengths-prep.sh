#!/bin/sh
# Round 13352 (w11): "Pick for me" reads lengths from one store while every other length-aware path reads three.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-pick-lengths-prep\.sh$/\1/p')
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
VP_ROUND="$N" python3 "scripts/round-$N-pick-lengths-apply.py" || exit $?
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
TEST="tests/round$N-the-pick-knows-the-lengths.browser.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the picker knows the lengths the app already has

"Pick for me" takes the minutes you have and picks a saved video that fits. It asked one store for a length - the play
cache, which only a play in this session fills - while every other length-aware path asks queueRowDur, which reads the play
cache, then the history row, then the row's own dur. Measured with three saved videos carrying 720, 600 and 480 seconds and
a fourth saved video whose only length lives on its history row at 300: the library lists all four, and the click answers
"Lengths are not learned yet - play a saved video once, then Pick for me can fit it to your time." over rows that carry the
lengths. Round 13349 closed the same hole in "Line up my evening"; this is its twin, the last surface with its own reader.

The picker now asks queueRowDur like everything else and its sentences are unchanged: at 20 min it answers "Best fit for
your 20 min: Saved one · ~12 min" and shows the Play/Another row; at 5 min it answers "Best fit for your 5 min: Watched one
· ~5 min" - the video whose length only its history row knows.

Guard: tests/round$N-the-pick-knows-the-lengths.browser.cjs seeds those four saved videos and the history row, asserts the
library lists all four, clicks "Pick for me" at 20 min and at 5 min and asserts the two answers and that the Play/Another
row is shown, then asserts the picker's code asks queueRowDur and no longer reads the play cache alone. Red on the base at
the "not learned" sentence, quoted in the failure, green with this.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the picker knows the lengths |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w11): the picker knows the lengths the app already has" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the picker knows the lengths the app already has" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
"Pick for me" takes the minutes you have and picks a saved video that fits. It was asking one store for a length - the play
cache, which only a play in this session fills - while every other length-aware path in the app asks queueRowDur, which
reads the play cache, then the history row, then the row's own dur.

Measured: three saved videos carrying 720, 600 and 480 seconds, and a fourth saved video whose only length lives on its
history row at 300. The library lists all four, with their lengths. The click answers "Lengths are not learned yet - play a
saved video once, then Pick for me can fit it to your time." - a sentence telling a person to do what they have already
done, printed over rows the app can measure. Round 13349 closed the same hole in "Line up my evening"; this was its twin,
the last surface with a reader of its own.

The picker asks queueRowDur now and every sentence it prints is unchanged. At 20 min: "Best fit for your 20 min: Saved one ·
~12 min", with the Play/Another row shown. At 5 min: "Best fit for your 5 min: Watched one · ~5 min" - the video whose
length only its history row knows.

The guard seeds those four videos, asserts the library lists them, clicks "Pick for me" at 20 and at 5 minutes, asserts both
answers and that the Play/Another row is shown, then asserts the picker's code asks queueRowDur and no longer reads the play
cache alone. Red on the base at the "not learned" sentence, quoted in the failure; green with this.

User-facing: "Pick for me" now picks for videos the app already knows the length of, including ones watched in an earlier
session, instead of telling you to play one first.
BODY
fi
BUNDLE_OLD=$(sed -n '1p' "/tmp/round-$N-bundle.txt")
BUNDLE_NEW=$(sed -n '2p' "/tmp/round-$N-bundle.txt")
[ -n "$BUNDLE_OLD" ] && [ -n "$BUNDLE_NEW" ] || { echo "prep: the apply did not record the bundle names" >&2; exit 6; }
FILES="index.html scripts/bundles.manifest $BUNDLE_NEW package.json $TEST scripts/round-$N-pick-lengths-apply.py scripts/round-$N-pick-lengths-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-pick-lengths.py" "$BASE" $FILES "$BUNDLE_OLD" >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $BUNDLE_OLD"
echo "patch /tmp/module-$N-pick-lengths.py"
