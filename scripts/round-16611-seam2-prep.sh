#!/bin/sh
# 16611 (w11): eight local-player measurements, and a correction to 16496.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-seam2-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
BASE="${VP_TREE_BASE:-${VP_BASE:-$(git rev-parse HEAD)}}"
if [ -z "${VP_TREE_BASE:-}" ]; then
  TIP=$(git rev-parse origin/main)
  if [ "$BASE" != "$TIP" ] && git merge-base --is-ancestor "$BASE" "$TIP" 2>/dev/null; then BASE="$TIP"; fi
fi
git reset --hard --quiet "$BASE"
BASE="$(git rev-parse HEAD)"
# any app-<n>.*.js the page does not name is a leftover from an earlier attempt: the page can only point at one
for f in app-*.*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  grep -q "$f" index.html || rm -f "$f"
done
T1="tests/round$N-the-note-records-eight-clean-areas.test.cjs"
[ -f "$T1" ] || { echo "prep: the guard is not in the tree: $T1" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): eight local-player measurements, and a correction to 16496

Measured on the base of 30 Dec (local player, thirty-second fixture), each driven as a person would. All eight said what they
did, and what they said matched the store and the player:

- Gain: 150% readout matches the slider and the warning stays hidden; 250% and 210% show it.
- Chapters: "Add chapter here" at 0:03 and 0:09 made "0:03 · Chapter 1" and "0:09 · Chapter 2"; tapping the first row
  jumped to 0:03.48.
- Subtitles: no file gives "This file has no subtitles. Load a subtitle file with the button below."; cues9527.vtt gives
  "Subtitles loaded: cues9527.vtt (4 lines)" with the chip reading "Subtitles: on", aria-pressed true and the track showing;
  one press gives "Subtitles: off", pressed false, the track hidden; the next press brings both back.
- Practice ladder: +10% a pass, cap 2x, hold 1 - the file played pass 1 at 1.0x and the next at 1.1x, and the line read
  "Ladder: +10% a pass, up to 2x · now 1x" then "now 1.1x".
- Sleep timer, armed from the sheet's own chips: "Pauses in 5:00 (11:29 AM)" and "Sleep: 5 min" in the dock; six seconds of
  playing made it 4:54; the pill's "+10 min" took it to 14:59 with the toast "+10 min - Pauses in 15:00"; "-10 min" took it
  back to 4:58. It counts down while paused, which is the default and what the "Count down only while playing" pref exists to
  change.
- Remember this loop: on, the loop came back after a reload and an open; off, the same open came back with no loop.
- The practice-loop cap: twelve saves made twelve rows and the store held twelve; the thirteenth and fourteenth were refused
  with "You can save 12 loops per video. Remove one first." and the count stayed at twelve.
- Trim chips, Next end and Play once: measured after 16496 and reported in 16539, 16518 and 16471.

Correction to 16496: that note says the trim chips, "Next end" and "Play once" were not measured because the card's controls
were gone from the document while the same steps worked in another run. That was this lane's own probe, not the app: a browser
guard without the chdir line (process.chdir(path.join(__dirname, '..'))) makes the harness serve a different tree, so `#lpSetA` came back
null while `#lpLoopMsg` existed. With the chdir in place the card and its controls are present through load, seek and playback,
and all three controls are measured now (16539, 16518).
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
PYIDX
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): eight local-player measurements, and a correction to 16496 |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
FILES="docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md $T1 scripts/round-$N-seam2-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-seam2.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "patch /tmp/module-$N-seam2.py"
