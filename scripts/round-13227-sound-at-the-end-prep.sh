#!/bin/sh
# Round NNNNN (w11): a short file whose sound this browser cannot decode ends before the rule that names it can fire.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-sound-at-the-end-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
BASE="${1:-$(git rev-parse HEAD)}"
git reset --hard "$BASE" >/dev/null
python3 "scripts/round-$N-sound-at-the-end-apply.py" index.html || exit $?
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
TEST="tests/round$N-the-sound-at-the-end.browser.cjs"
SHAPE="tests/round$N-the-sound-at-the-end-shape.test.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
[ -f "$SHAPE" ] || { echo "prep: the round's shape test is not in the tree: $SHAPE" >&2; exit 5; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the sound at the end

The app knows a file's sound cannot be decoded and then loses that fact when the file ends. Measured on 66c99183 through
the app's own file input, on this box's Chrome: a 3 s H.264 + AC-3 .mkv plays, decodes 0 audio bytes, and ends saying
"Finished - press play to watch again." with nothing about the sound, because the rule that names it waits for
currentTime >= 3 while playing. A 6 s file with the same audio says "No sound: this file's audio is AC-3, which this
browser cannot play. Convert the audio to AAC, or open the file in Safari or Edge." while it plays - and the app's own
end-of-file line then replaces it, so the fact is gone at the moment the person is looking at the screen.

The fix is one ended handler beside the playing rule: the same conditions, the codec named again when this source already
had it, and info.audio still the thing that keeps a silent video - no sound track at all, by design - from being accused.

Guard: tests/round$N-the-sound-at-the-end.browser.cjs builds three real files with ffmpeg and drives each to its end - the
3 s AC-3, a 6 s AC-3 as the control that already worked, and a silent video of the same length as the file a careless rule
accuses. Red on the base at the short file, green with this. The silent control is the part that makes the guard
trustworthy: the tempting fix is "say it at the end regardless", and it would accuse every video that has no sound track,
which is why the guard drives one.

User-facing: a short clip whose sound this browser cannot decode now says so when it finishes, instead of only
"Finished - press play to watch again."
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the sound at the end |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w11): the sound at the end" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the sound at the end" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
The app knows a file's sound cannot be decoded and then loses that fact when the file ends. Measured on the tip through
the app's own file input: a 3 s H.264 + AC-3 .mkv plays, decodes 0 audio bytes, and ends saying "Finished - press play to
watch again." with nothing about the sound, because the rule that names it waits for currentTime >= 3 while playing. A 6 s
file with the same audio says "No sound: this file's audio is AC-3, which this browser cannot play. Convert the audio to
AAC, or open the file in Safari or Edge." while it plays - and the app's own end-of-file line then replaces it, so the fact
is gone at the moment the person is looking at the screen.

One ended handler beside the playing rule: the same conditions, the codec named again when this source already had it, and
info.audio still the thing that keeps a silent video from being accused. No new sentences, no new translation rows.

The guard builds three real files with ffmpeg and drives each to its end - the 3 s AC-3, a 6 s AC-3 as the control that
already worked, and a silent video of the same length as the file a careless rule accuses. Red on the base at the short
file, green with this.

User-facing: a short clip whose sound this browser cannot decode now says so when it finishes.
BODY
fi
python3 scripts/mkpatch.py "/tmp/module-$N-sound.py" "$BASE" index.html package.json "$TEST" "$SHAPE" "scripts/round-$N-sound-at-the-end-apply.py" "scripts/round-$N-sound-at-the-end-prep.sh" docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md >/dev/null
echo "base $BASE"
echo "files index.html package.json $TEST $SHAPE scripts/round-$N-sound-at-the-end-apply.py scripts/round-$N-sound-at-the-end-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
echo "patch /tmp/module-$N-sound.py"
