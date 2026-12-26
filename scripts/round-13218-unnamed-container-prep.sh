#!/bin/sh
# Round NNNNN (w11): a video whose container the app does not know is called "This file is not a video or audio file".
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-unnamed-container-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
BASE="${1:-$(git rev-parse HEAD)}"
git reset --hard "$BASE" >/dev/null
git ls-files --others --exclude-standard | grep -E '^app-[0-9]+\.[0-9a-f]{10}\.js$' | while read -r stray; do rm -f "$stray"; done
DICT=$(ls app-3.*.js 2>/dev/null | head -1)
[ -n "$DICT" ] || { echo "prep: no app-3 bundle in the tree" >&2; exit 6; }
python3 "scripts/round-$N-unnamed-container-apply.py" "$DICT" || exit $?
node scripts/vp-relink.cjs "$DICT" >/tmp/relink-$N.log 2>&1 || { cat /tmp/relink-$N.log >&2; exit 7; }
NEW=$(ls app-3.*.js 2>/dev/null | head -1)
[ -n "$NEW" ] && [ "$NEW" != "$DICT" ] || { echo "prep: the relink did not rename $DICT" >&2; exit 8; }
echo "prep: the bundle is now $NEW (was $DICT)"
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
TEST="tests/round$N-the-container-nobody-named.browser.cjs"
SHAPE="tests/round$N-the-container-nobody-named-shape.test.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
[ -f "$SHAPE" ] || { echo "prep: the round's shape test is not in the tree: $SHAPE" >&2; exit 5; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the container nobody named

A video file the browser cannot open was described as "This file is not a video or audio file. Choose a media file." when
its container was not one the app knew. Measured on 59025cfd through the app's own file input, on this box's Chrome: .wmv
(ASF, 30 26 B2 75 8E 66 CF 11), .flv (FLV) and .vob (MPEG-PS, 00 00 01 BA) all got that sentence; a .txt got it and should;
an .avi already got "This AVI file uses a format this browser cannot play. Convert it to an H.264 MP4 with AAC audio." and
an H.264 MP4 played. So three real video containers were called not-video - a false sentence that blames the person who
chose the file, and one that hid the sentence that would actually help them.

The sentence is not decided where it looks like it is. The page's sniffer (window.vpSniffMedia in index.html) names a
container, but the "not a video or audio file" line comes from app-3's first-bytes media test, which sets
vid.dataset.notMedia5737, and that test's list stopped at AVI. A fix in the sniffer alone would pass a check that never
asked the question - which is what the first version of this round did, and what the guard caught: it was red on the
patched tree, and that is how the real decision point was found.

Two lists, then, and both are extended here: app-3's media test gains the three signatures, and the page's sniffer and the
branch that picks the named-container sentence (previously MKV and AVI only) learn WMV, FLV and MPEG-PS. The sentence
itself already existed with its Hindi and Gujarati rows, so nothing new is translated.

Guard: tests/round$N-the-container-nobody-named.browser.cjs builds a .wmv, a .flv, a .vob and a .txt with ffmpeg, opens
each through the app's own file input, and asserts the three videos are named by their container and never called "not a
video or audio file", and that the .txt keeps that sentence. Red on the base at the first video, green with this.

User-facing: a .wmv, .flv or .vob you open is now named as the kind of file it is, with the sentence that says what to
convert it to, instead of being called "not a video or audio file".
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the container nobody named |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w11): the container nobody named" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the container nobody named" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
A .wmv, .flv or .vob opened in the player was answered with "This file is not a video or audio file. Choose a media file."
It is a video; the app's first-bytes media test simply did not know those three containers, and that false sentence hid
the one that would help - "This WMV file uses a format this browser cannot play. Convert it to an H.264 MP4 with AAC
audio.", which .avi and .mkv already got.

Measured on 59025cfd through the app's own file input: .wmv (ASF), .flv and .vob (MPEG-PS) all got the not-media
sentence; a .txt got it and should; .avi and .mkv were named; an H.264 MP4 played. The guard builds all four files with
ffmpeg, opens each through the app, and asserts the three videos are named by container and never called not-media, and
that the .txt keeps that sentence. Red on the base, green with this.

The decision point is app-3's first-bytes test, not the page's sniffer: the sniffer names a container, but
vid.dataset.notMedia5737 (which chooses the sentence) is set by app-3. The first version of this round patched only the
sniffer, and the guard was red on the patched tree - which is how the real decision point was found. Both lists are
extended here, and the sentence and its Hindi and Gujarati rows already existed.

User-facing: a file you open that this browser cannot play is named as the kind of file it is, with the sentence that says
what to convert it to, instead of being called "not a video or audio file".
BODY
fi
python3 scripts/mkpatch.py "/tmp/module-$N-container.py" "$BASE" index.html package.json "$TEST" "$SHAPE" "scripts/round-$N-unnamed-container-apply.py" "scripts/round-$N-unnamed-container-prep.sh" docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md scripts/bundles.manifest "$DICT" "$NEW" >/dev/null
echo "base $BASE"
echo "files index.html package.json $TEST $SHAPE scripts/round-$N-unnamed-container-apply.py scripts/round-$N-unnamed-container-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md scripts/bundles.manifest $NEW"
echo "delete $DICT"
echo "patch /tmp/module-$N-container.py"
