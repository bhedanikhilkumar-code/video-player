#!/bin/sh
# Round 13723 (w11, tooling): the offline shelf is measured after all.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-the-offline-shelf-is-measured-after-all-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
BASE="$(git rev-parse HEAD)"
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<'LANENOTE'

## Round 13723 (w11, tooling): the offline shelf is measured after all

The survey's closing line said the offline-copy removals were unmeasured. That was my instrument, not the app, and this corrects it.

The shelf is #offlineShelf432 with its own input #offlineFiles432 and a picker button #offlinePick432. Clicking the button opens a
file chooser and stores nothing - which is what I had done - while feeding the input stores the file: the card's own line then
reads "Offline files: 1 · 3.0 KB of 250 MB" and a per-file row appears with "Open offline copy: clip.webm" and "Remove offline
copy: clip.webm".

Measured both ways with a copy on the shelf: "Remove this offline copy? The original file stays on your device." Cancel leaves
the count at 1; confirming removes the row, removes the "Offline files: N" line with it, and the card says "Offline copy
removed." So the shelf stores, removes and reports correctly in this harness, and the readiness row is not built on a false
assumption.

Third instrument error of the night, same shape each time: acting on a control that was not the control. Reported as unmeasured
rather than as a defect, which is the only reason it did not become a false finding.

Tooling: nothing a person using the player can see.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11, tooling): the offline shelf is measured after all |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
printf '%s\n' "Round $N (w11, tooling): the offline shelf is measured after all" > "/tmp/msg-$N.txt"
printf '%s\n' "Round $N (w11, tooling): the offline shelf is measured after all" > "/tmp/title-$N.txt"
cat > "/tmp/body-$N.txt" <<'BODY'
The confirm survey's closing line said the offline-copy removals were unmeasured. They are measured now, and they match; the
gap was my instrument, not the app.

The offline shelf keeps its own file input (#offlineFiles432) behind a picker button (#offlinePick432). Clicking the button opens
a chooser and stores nothing, which is what this lane had done; feeding the input stores the file, and the card's own line then
reads "Offline files: 1 · 3.0 KB of 250 MB" with a per-file row offering Open and Remove offline copy.

With a copy on the shelf: "Remove this offline copy? The original file stays on your device." Cancel leaves the count at 1;
confirming removes the row and the count line with it and says "Offline copy removed." The shelf stores, removes and reports
correctly in this harness.

Tooling: nothing a person using the player can see.
BODY
FILES="docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md scripts/round-$N-the-offline-shelf-is-measured-after-all-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-offline-measured.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete"
echo "patch /tmp/module-$N-offline-measured.py"
