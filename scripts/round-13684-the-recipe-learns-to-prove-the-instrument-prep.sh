#!/bin/sh
# Round 13684 (w11, tooling): the recipe learns to prove the instrument.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-the-recipe-learns-to-prove-the-instrument-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
BASE="$(git rev-parse HEAD)"
python3 - <<'PYEDIT'
p = 'docs/landing-recipe.md'
s = open(p, encoding='utf8').read()
anchor = '## The instruments: what a green gate does not tell you\n'
if '### Prove the instrument before you believe it' in s:
    print('prep: the section is already there')
else:
    if s.count(anchor) != 1:
        raise SystemExit('prep: the instruments heading appears %d times, expected 1' % s.count(anchor))
    section = anchor + '''
### Prove the instrument before you believe it

Three lanes lost time to this on 2026-12-23, and all three findings were withdrawn. A probe reports what the element it read
said, not what a person would see, and the two differ the moment a dialog is open or the control lives off screen.

- Click and read only inside an element you have proved visible: an offsetParent that is not null, a computed display that is
  not none, a bounding box with width and height. A document-wide search for a button by its text finds the hidden copy first,
  and a click on that one changes nothing while the visible dialog stays open.
- Prove the probe on the passing case before reporting a red. A probe that has never seen a success cannot tell silence from a
  refusal, and an empty string reads exactly like a defect.
- Look for the app's own dialog before concluding that nothing happened. The backup import opens a confirmation before it
  applies; a probe that reads only the card behind it reports the app's question as nothing at all.

The three findings that paid for this line: the pad's double-tap (a cold injection path, not the app), a link error line
(hidden, not repainted), and an import card that seemed to keep a verdict through a cancel (a Cancel click outside the visible
dialog). Each one read exactly like a defect until the instrument was checked.
'''
    open(p, 'w', encoding='utf8').write(s.replace(anchor, section, 1))
    print('prep: the recipe now says to prove the instrument')
PYEDIT
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<'LANENOTE'

## Round 13684 (w11, tooling): the recipe learns to prove the instrument

Main asked for this after two of my findings were withdrawn in one evening, and after w17 lost a round to the same trap an hour
earlier. Three lanes, three withdrawn findings, one cause: a probe read the first match in the document instead of the control on
screen, or read one element and never looked for the app's own dialog.

My two, in the words main asked me to write down: click and read only inside an element you have proven visible, and prove the
instrument on the passing case before reporting a red.

- The restore seam: I fed the app its own backup on a fresh device, saw an empty card and no writes, and reported that a real
  backup does nothing and says nothing. The import opens a confirmation dialog first ("This backup file would add: Queue +2.
  Nothing changes until you confirm."); my probe never looked at it. Clicking Import restores the rows and the card says
  "Imported 2 queued, 0 favourites and 0 playlists."
- The import card: I then reported that the card keeps its verdict through a cancel. My Cancel click used a document-wide
  search and hit a button outside the visible dialog, so the dialog stayed open and the card kept the old sentence. Clicking the
  Cancel inside the visible dialog writes "Import cancelled - nothing changed." at once. Main checked the screenshot: the card
  sits behind the scrim, dimmed, and nobody can be reading it while the dialog is up.

The rule is in docs/landing-recipe.md now, in "Prove the instrument before you believe it", because three lanes paid for it in
one night and a lane note nobody else reads would have cost a fourth.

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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11, tooling): the recipe learns to prove the instrument |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
printf '%s\n' "Round $N (w11, tooling): the recipe learns to prove the instrument" > "/tmp/msg-$N.txt"
printf '%s\n' "Round $N (w11, tooling): the recipe learns to prove the instrument" > "/tmp/title-$N.txt"
cat > "/tmp/body-$N.txt" <<'BODY'
Three lanes lost findings to this on 2026-12-23 and all three were withdrawn: a probe reads the element it selected, not what a
person sees, and the two differ the moment a dialog is open or the control is off screen.

docs/landing-recipe.md now carries "Prove the instrument before you believe it", under the instruments section:

- click and read only inside an element proved visible - an offsetParent that is not null, a computed display that is not none,
  a bounding box with width and height; a document-wide search for a button by its text finds the hidden copy first;
- prove the probe on the passing case before reporting a red, because a probe that has never seen a success cannot tell silence
  from a refusal;
- look for the app's own dialog before concluding that nothing happened - the backup import opens a confirmation, and a probe
  that reads only the card behind it reports the app's question as nothing at all.

The three findings behind it: the pad's double-tap (a cold injection path), a link error line (hidden, not repainted), and an
import card that seemed to keep a verdict through a cancel (a Cancel click outside the visible dialog). Each read exactly like a
defect until the instrument was checked.

Tooling: nothing a person using the player can see.
BODY
FILES="docs/landing-recipe.md docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md scripts/round-$N-the-recipe-learns-to-prove-the-instrument-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-prove-instrument.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete"
echo "patch /tmp/module-$N-prove-instrument.py"
