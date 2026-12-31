#!/bin/sh
# Round NNNNN (w11): a short file whose sound this browser cannot decode ends before the rule that names it can fire.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-mkv-reader-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
BASE="${1:-$(git rev-parse HEAD)}"
git reset --hard "$BASE" >/dev/null
python3 "scripts/round-$N-mkv-reader-apply.py" index.html || exit $?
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
TEST="tests/round$N-the-matroska-reader.browser.cjs"
SHAPE="tests/round$N-the-matroska-reader-shape.test.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
[ -f "$SHAPE" ] || { echo "prep: the round's shape test is not in the tree: $SHAPE" >&2; exit 5; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the Matroska reader

The app has no demuxer. A .mkv reaches the page as a Blob and the page can only sniff its first bytes, so even if a
decoder were ever added there would be nothing to hand it. This reads a real file: the track list with its codec ids, the
frame payloads, and the track's CodecPrivate.

That last part is the piece's reason for existing. Measured with real files: the first frame of an HEVC .mkv is an IDR
(NAL type 20) and carries no parameter sets, because Matroska keeps VPS/SPS/PPS in the track's CodecPrivate (an hvcC box),
not in the stream. A decoder handed only the frames could never be configured - and that would have been discovered three
rounds later by whoever tried to attach one. So the reader returns the CodecPrivate, and the guard proves the parameter
sets come back out of it with NAL types 32, 33 and 34.

No decoder, no dependency, and no licence question: this is an EBML walk, which is why it can land under the repo's own
terms while libde265, liba52 and ffmpeg cannot.

Guard: tests/round$N-the-matroska-reader.browser.cjs builds a 3 s HEVC .mkv and a 3 s H.264 .mkv with ffmpeg, reads each
through window.vpMkvRead in the page, and asserts the track ids, at least 30 frames, no laced blocks dropped, a
CodecPrivate on the track, and VPS/SPS/PPS inside it - on both files. Red on the base at "the page has a Matroska reader",
green with this.

Landing note: the in-call guard sample could not finish inside a call, so the guards ran by hand on the prepped tree (134
naming index.html, rounds/NUMBERS.md or package.json: 119 green, 15 red and all 15 red on the untouched base too) and the
merge body carries the numbers. One of the sampled guards is the budget hole this fleet has been collecting all night:
tests/round10277-the-queue-fits-the-smallest-phone.browser.cjs declares a 30 s budget and cannot meet it even alone on a
1-CPU box, so it fails twice - once in the parallel pass and once on the retry - and eats the call. It is not this round's
to fix and it is named here so it is not left as "one of the sampled guards".

User-facing: nothing changes on screen yet. This is the piece that decides whether a decoder could ever be added, and it
is proved on real files with no decoder anywhere.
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
  printf '%s\n' "Round $N (w11): the Matroska reader" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the Matroska reader" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
The app has no demuxer: a .mkv reaches the page as a Blob and the page can only sniff its first bytes, so nothing it holds
could be handed to a decoder even if one were ever added. This adds the reader - track list with codec ids, frame
payloads, and the track's CodecPrivate - and proves it on real files with no decoder anywhere.

The CodecPrivate is the point. Measured with real files: the first frame of an HEVC .mkv is an IDR (NAL type 20) and
carries no parameter sets, because Matroska keeps VPS/SPS/PPS in the track's CodecPrivate (the hvcC box), not in the
stream. A decoder handed bare frames could never be configured, and that would have surfaced three rounds later by whoever
tried to attach one. The guard asserts the parameter sets come back out of CodecPrivate with NAL types 32, 33 and 34.

No decoder, no dependency, no licence question: an EBML walk, which is why it can land under the repo's own terms while
libde265 (LGPL-3.0), liba52 (GPL-2.0) and ffmpeg (GPL-2.0) cannot.

The guard builds a 3 s HEVC .mkv and a 3 s H.264 .mkv with ffmpeg, reads each through window.vpMkvRead in the page, and
asserts the track ids, at least 30 frames, no laced blocks dropped, a CodecPrivate on the track and VPS/SPS/PPS inside it -
on both files. Red on the base at "the page has a Matroska reader", green with this.

User-facing: nothing changes on screen yet; this is the piece that decides whether a decoder could ever be added.
BODY
fi
python3 scripts/mkpatch.py "/tmp/module-$N-mkv.py" "$BASE" index.html package.json "$TEST" "$SHAPE" "scripts/round-$N-mkv-reader-apply.py" "scripts/round-$N-mkv-reader-prep.sh" docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md >/dev/null
echo "base $BASE"
echo "files index.html package.json $TEST $SHAPE scripts/round-$N-mkv-reader-apply.py scripts/round-$N-mkv-reader-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
echo "patch /tmp/module-$N-mkv.py"
