#!/bin/sh
# Round 13720 (w11, tooling): the lane note closes the confirm survey.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-the-lane-note-closes-the-confirm-survey-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
BASE="$(git rev-parse HEAD)"
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<'LANENOTE'

## Round 13720 (w11, tooling): the lane note closes the confirm survey

Main asked for the survey's closing line in the note, so nobody re-runs it. What was measured, through the app's own controls,
with the dialog proved visible and every localStorage key diffed before and after:

- Import preview, "This backup file would add: ... Nothing changes until you confirm." Cancel changed no key; confirming imported
  what it named. Matches.
- Delete a playlist, "Delete the playlist "Study"? Your queue stays as it is." Cancel changed nothing; confirming changed only
  vp-playlists.v1 and left the queue alone. Matches.
- Forget a video, "Its saved moments, note, resume position, per-video memories and history rows go. Favourite, Watch later,
  queue and playlist spots, the star rating and watch stats stay." Cancel changed nothing; confirming took exactly the five things
  it named and kept the ones it named as staying. Matches.
- Clear the never-suggest list - broken, landed as 13708: the callback sat where the OK label goes, so the dialog printed the
  function body as a button and cleared nothing.
- Remove an EQ preset, "Remove this preset? Evening bass". Cancel changed no key; confirming changed only vp-eqcust.v1, removed
  that preset, kept the other, and toasted "Preset removed. Evening bass". Matches. Reached by loading a device file through
  #lpFile first, because the preset row lives in #lpCtl, which stays hidden until one is loaded.

And the sweep behind it: a balanced-paren argument splitter, checked against known-good call sites before its verdict was
believed, over all 24 vpConfirm and 24 vpAsk call sites - every second argument is a string or a label, so 13708 was the only
site of that shape.

Not measured, and named rather than assumed: the offline-copy removals. Their per-file rows only exist after a real offline save,
and the app's own "Save device files offline" produced no cache and no row with a generated 3 KB webm - caches stayed empty and
only "Remove all offline copies" was on the card. That needs a file the browser will actually store offline, which this harness
has not given me yet.

The survey's answer: where this app makes a promise in a dialog, the promise holds, with the one exception this lane found and
fixed. Tonight's other defects were in paths with no dialog at all - a backup card claiming a backup that never left, and a toast
announcing a download nobody asked for.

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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11, tooling): the lane note closes the confirm survey |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
printf '%s\n' "Round $N (w11, tooling): the lane note closes the confirm survey" > "/tmp/msg-$N.txt"
printf '%s\n' "Round $N (w11, tooling): the lane note closes the confirm survey" > "/tmp/title-$N.txt"
cat > "/tmp/body-$N.txt" <<'BODY'
The confirm survey is closed in docs/lane-notes/w11.md, with what was measured and what could not be.

Measured through the app's own controls, dialog proved visible, every localStorage key diffed before and after: the import
preview, delete-a-playlist, forget-a-video and remove-an-EQ-preset all do exactly what their sentences say, on both the cancel
and the confirm side. The clear-the-never-suggest chip did not, and that is round 13708.

Behind the survey, a balanced-paren sweep over all 24 vpConfirm and 24 vpAsk call sites, with the parser checked against
known-good call sites before its verdict was believed: every second argument is a string or a label, so 13708 was the only site
that passed a callback where its label belonged.

Not measured and named as such: the offline-copy removals, whose per-file rows only exist after a real offline save - the app's
own Save device files offline produced no cache and no row with a generated 3 KB webm, so the harness has not yet given this lane
a file the browser will store offline.

Tooling: nothing a person using the player can see.
BODY
FILES="docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md scripts/round-$N-the-lane-note-closes-the-confirm-survey-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-survey-close.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete"
echo "patch /tmp/module-$N-survey-close.py"
