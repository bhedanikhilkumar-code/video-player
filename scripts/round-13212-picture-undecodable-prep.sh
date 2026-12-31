#!/bin/sh
# Round NNNNN (w11): a local file whose video track this browser cannot decode says so instead of playing a black frame
# with sound. The prep re-applies the round onto the base the tree's own HEAD holds, takes the version strictly ahead of
# that base's package.json, writes the message files if they are not there, appends the lane note and the ledger row, and
# prints the plan land.py reads. It does NOT fetch.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-picture-undecodable-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
BASE="${1:-$(git rev-parse HEAD)}"
git reset --hard "$BASE" >/dev/null
# A relink this tree made on an earlier run leaves a bundle the page does not name, and the glob below would pick it.
git ls-files --others --exclude-standard | grep -E '^app-1\.[0-9a-f]{10}\.js$' | while read -r stray; do rm -f "$stray"; done
python3 "scripts/round-$N-picture-undecodable-apply.py" index.html || exit $?
# The sentence's Hindi and Gujarati rows live in the app's dictionary bundle, and a bundle edit renames the file: the page
# points at the new name and the old one goes in the same commit. Found by glob because other lanes relink app-1 too.
DICT=$(ls app-1.*.js 2>/dev/null | head -1)
[ -n "$DICT" ] || { echo "prep: no app-1 bundle in the tree" >&2; exit 6; }
python3 "scripts/round-$N-picture-undecodable-apply.py" --rows "$DICT" || exit $?
node scripts/vp-relink.cjs "$DICT" >/tmp/relink-$N.log 2>&1 || { cat /tmp/relink-$N.log >&2; exit 7; }
NEW=$(ls app-1.*.js 2>/dev/null | head -1)
[ -n "$NEW" ] && [ "$NEW" != "$DICT" ] || { echo "prep: the relink did not rename $DICT" >&2; exit 8; }
echo "prep: the dictionary bundle is now $NEW (was $DICT)"

# Version standard (main, 01:37): decide the version here, at the landing, from the base the landing is on - and refuse
# rather than write backwards. The base's package.json is the only version that matters; a number claimed an hour ago
# can be behind it.
BASEVER=$(python3 - <<'PY'
import json
print(json.load(open('package.json'))['version'])
PY
)
NEWVER=$(python3 - "$BASEVER" <<'PY'
import sys
major, minor, patch = [int(x) for x in sys.argv[1].split('.')]
print('%d.%d.%d' % ((major + 1, 0, 0) if minor >= 9 else (major, minor + 1, 0)))
PY
)
python3 - "$NEWVER" <<'PY'
import json, sys
p = 'package.json'
raw = open(p).read()
old = json.loads(raw)['version']
if old == sys.argv[1]:
    raise SystemExit('prep: the version is already ' + old)
if [int(x) for x in sys.argv[1].split('.')] <= [int(x) for x in old.split('.')]:
    raise SystemExit('prep: refusing to write a version that is not ahead of the base (' + old + ' -> ' + sys.argv[1] + ')')
raw = raw.replace('"version": "%s"' % old, '"version": "%s"' % sys.argv[1], 1)
open(p, 'w').write(raw)
now = json.load(open(p))['version']
if now != sys.argv[1]:
    raise SystemExit('prep: package.json reads ' + now + ' after the write, expected ' + sys.argv[1])
print('prep: version ' + old + ' -> ' + now)
PY

TEST="tests/round$N-the-picture-that-cannot-be-decoded.browser.cjs"
[ -f "$TEST" ] || { echo "prep: the round's test is not in the tree: $TEST" >&2; exit 4; }
[ -f "tests/vp-codec-fixtures.cjs" ] || { echo "prep: the codec fixtures are not in the tree" >&2; exit 5; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the picture that cannot be decoded says so

The app has no software decoder, so a file whose video track is HEVC plays as a black frame with sound and said nothing
about it. Measured on this box's Chrome (Linux, headless, no OS codecs) with real files opened through the app's own file
input: HEVC in .mkv reports its 3 s duration, plays, decodes 0 video bytes, videoWidth 0x0, and decodes 24,035 audio bytes;
the same file in H.264 decodes 36,887 video bytes and shows a picture. canPlayType agrees - "probably" for
video/x-matroska with avc1+mp4a, an empty string for MKV+HEVC, MP4+HEVC, and audio/mp4 with ac-3, ec-3 or dtsc.

This round is the sentence, not the decoder: while a local file plays with no picture and no video bytes decoded, and the
file is not an audio file, one line above the frame says "This file's picture can't be played here - its video format is
not supported by this browser. The sound still plays."

Two limits are deliberate and measured, not assumed. Nothing is said about sound: Chrome reports zero audio bytes for a
silent video exactly as it does for AC-3, and there is no portable way to tell them apart, so a rule that accused the
sound would be wrong about every silent video. And the line names no codec, because the app has not parsed the file.

The guard builds six real fixtures with ffmpeg - HEVC, AC-3, H.264/MKV, H.264/MP4, a silent video and an audio file - and
asserts the line appears for the HEVC file and for none of the other five. The audio file and the silent video are the two
that matter: they are the files a naive rule accuses.

The decoder itself is the next piece, and it is a budget decision rather than a coding one: the only free complete route
is ffmpeg's wasm core at 64.7 MB unpacked (65.7 MB multi-threaded, the JS wrapper 72 KB), and there is no published small
HEVC decoder - libde265 has no npm release, and a targeted build would add an emscripten step to a repo that has none.
LANENOTE
fi
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w11): the picture that cannot be decoded says so" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the picture that cannot be decoded says so" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
A local file whose video track this browser cannot decode played as a black frame with sound, and the app said nothing.

Measured on the base with real files opened through the app's own file input, on this box's Chrome (Linux, headless, no OS
codecs): HEVC in .mkv reports its 3 s duration, plays, decodes 0 video bytes, videoWidth 0x0, and decodes 24,035 audio
bytes. The same file in H.264 decodes 36,887 video bytes and shows a picture. canPlayType agrees: "probably" for
video/x-matroska with avc1+mp4a, an empty string for MKV+HEVC, MP4+HEVC and audio/mp4 with ac-3, ec-3 or dtsc.

This round is the sentence rather than the decoder. While a local file plays with no picture and no video bytes decoded,
and the file is not an audio file, one line above the frame says which half is missing: "This file's picture can't be
played here - its video format is not supported by this browser. The sound still plays."

Two deliberate limits, both measured: nothing is said about sound, because Chrome reports zero audio bytes for a silent
video exactly as for AC-3 and no portable check separates them; and the line names no codec, because the app has not
parsed the file.

Guard: tests/round$N-the-picture-that-cannot-be-decoded.browser.cjs builds six real fixtures with ffmpeg and asserts the
line appears for the HEVC file and for none of the five controls - H.264/MKV, H.264/MP4, AC-3, a silent video and an
audio file. Red on the base at "the HEVC file is told its picture cannot be played", green with this.

User-facing: a file you open whose picture this browser cannot decode now tells you so, and tells you the sound still
plays, instead of showing a black screen.
BODY
fi
# The index row counts the sections in the note file, and no landing touches the index: the prep that appends a section
# has to raise the row in the same commit, or the guard reads 130 sections against an index that says 129.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the picture that cannot be decoded says so |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
python3 scripts/mkpatch.py "/tmp/module-$N-picture.py" "$BASE" index.html package.json "$TEST" tests/vp-codec-fixtures.cjs "scripts/round-$N-picture-undecodable-apply.py" "scripts/round-$N-picture-undecodable-prep.sh" "tests/round$N-picture-undecodable-shape.test.cjs" docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md scripts/bundles.manifest "$DICT" "$NEW" >/dev/null
echo "base $BASE"
echo "files index.html package.json $TEST tests/vp-codec-fixtures.cjs scripts/round-$N-picture-undecodable-apply.py scripts/round-$N-picture-undecodable-prep.sh tests/round$N-picture-undecodable-shape.test.cjs docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md scripts/bundles.manifest $NEW"
echo "delete $DICT"
echo "patch /tmp/module-$N-picture.py"
