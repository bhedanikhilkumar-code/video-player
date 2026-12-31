#!/bin/sh
# 16496 (w11): the lane note records four local-player areas measured clean.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-seamclean-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
BASE="${VP_TREE_BASE:-${VP_BASE:-$(git rev-parse HEAD)}}"
if [ -z "${VP_TREE_BASE:-}" ]; then
  TIP=$(git rev-parse origin/main)
  if [ "$BASE" != "$TIP" ] && git merge-base --is-ancestor "$BASE" "$TIP" 2>/dev/null; then BASE="$TIP"; fi
fi
git reset --hard --quiet "$BASE"
BASE="$(git rev-parse HEAD)"
T1="tests/round$N-the-note-records-four-clean-areas.test.cjs"
[ -f "$T1" ] || { echo "prep: the guard is not in the tree: $T1" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): four local-player areas measured clean

Measured on the base of 30 Dec (app-3.46f1089448) with the thirty-second fixture, driving the card as a person would. Each
of these said what it did, and what it said matched the store and the player:

- The repeat row. A loop at 0:10-0:12 with 3x chosen showed "Pass 1 of 3", wrapped twice, showed "Pass 2 of 3" and
  "Pass 3 of 3", then "Practice loop finished: 3 passes." and paused - three passes for three, no off-by-one, and the
  chosen chip was the only one with aria-pressed true.
- Frame steps and the jump form. Step forward moved the file 0.033 s and 0.034 s at 30 fps, step back -0.034 s, and the
  hint said the steps are approximate and to choose the rate. "0:20" jumped to 20 s and the form said "0:20"; "9:99" was
  refused with "Use m:ss or h:mm:ss within this file." and left the playhead where it was.
- The equalizer. The four presets moved the three sliders and their readouts together (Bass boost 7/1/0, Vocal -2/5/2,
  Treble boost 0/1/7), the chosen chip was the only pressed one, and a hand drag cleared the preset when the values no
  longer matched it and restored it when they did again.
- Saved practice loops. Saving with no ends asked for them; saving with ends wrote the row "Chorus · 0:03 - 0:06" under the
  file's own key; the second press asked for a name because the save clears the field, which is what its sentence says.

Not finished: the trim chips and "Next end" / "Play once" were not measured - in two runs the card's controls were gone from
the document by the time the probe clicked them while the same steps in a third run worked, so that probe raced the app
rebuilding the card and its result says nothing either way. Measure those again on a fresh base before treating them as
clean.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): four local-player areas measured clean |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
FILES="docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md $T1 scripts/round-$N-seamclean-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-seamclean.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "patch /tmp/module-$N-seamclean.py"
