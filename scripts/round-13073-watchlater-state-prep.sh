#!/bin/sh
# Round 13073 (w11): the mini player's Watch later chip shows whether the playing video is already in Watch later.
# The prep re-applies the round onto the base the tree's own HEAD holds, relinks the bundle, writes the message files
# if they are not there, appends the lane note and the ledger row, and prints the plan land.py reads. It does NOT fetch.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-watchlater-state-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
BASE="${1:-$(git rev-parse HEAD)}"
git reset --hard "$BASE" >/dev/null
for f in app-1.*.js; do git cat-file -e "$BASE:$f" 2>/dev/null || { echo "prep: removing stray bundle $f" >&2; rm -f "$f"; }; done
OLDB=$(git ls-tree --name-only "$BASE" | grep '^app-1\.' | head -1)
[ -n "$OLDB" ] || { echo "prep: the base carries no app-1 bundle" >&2; exit 3; }
python3 "scripts/round-$N-watchlater-state-apply.py" "$OLDB" || exit $?
node scripts/vp-relink.cjs "$OLDB" >/dev/null
NEWB=$(ls app-1.*.js)
TEST="tests/round$N-the-watch-later-chip-shows-whether-it-is-saved.browser.cjs"
[ -f "$TEST" ] || { echo "prep: the round's test is not in the tree: $TEST" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the Watch later chip says whether the video is already saved

The mini player's Watch later chip wore the same clock glyph and said "Save the playing video to Watch later" whether or not
the playing video was already parked there. Saving the video from the card's own chip left the card reading "In watch later"
and the dock still saying "Save ..."; tapping the dock chip then took the video OUT. The words promised a save and did the
opposite - and the favourites chip beside it reads a star and says "Remove the playing video from favourites", so the dock
disagreed with the card and with itself.

The chip now takes its state from the card's chip, which is the surface the favourites chip already reads, so the two cannot
disagree: text "In watch later" / "Watch later", aria-pressed, and an accessible name that says which way the tap goes. It
repaints when the card chip repaints (MutationObserver), on the dock's own 5 s tick, and on a language switch, with a new
Hindi and Gujarati string for the removal.

The state has to come from one place, and no path may leave the dock showing the wrong word for a tick while the card catches
up. So the chip keeps a third state: until the card's chip has painted, it wears the bare clock and claims neither - no state
word, no aria-pressed - with the feature's own name as its accessible name, rather than saying "Watch later" about a saved
video and correcting itself a frame later. It stays in that third state only until the card answers once; after that a
language switch repainting the two in either order cannot be read as a change of state.

Two instrument notes, both of which cost time here. The dock yields to the gesture pad (round 10037), so a scroll that lands
the pad on screen measures a dock with visibility:hidden - the first red proof was read through \`element.click()\` on a chip
nobody could see. And the dock flies in (r34MiniIn, 0.35 s), so a rect read inside the animation is the animation's size: the
first guard reading came back 481 tall with a 42 px chip and settled at 504 with 44, which is not the round's doing.

The cost, stated: the state word makes the chip 104 -> 116 px wide, which moves one chip onto a ninth row inside the tool tray
that already scrolls (24 chips, 239 px). Nothing outside the tray moves; the dock measures 504 tall before and after.
LANENOTE
fi
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w11): the mini player's Watch later chip says whether the video is already saved" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the mini player's Watch later chip says whether the video is already saved" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
The docked mini player's Watch later chip said "Save the playing video to Watch later" and wore a bare clock glyph whether or
not the playing video was already in Watch later, and tapping it while saved took the video OUT - the card went back to
"Watch later". The words promised a save and did the opposite, and the favourites chip in the same row reads a star and says
"Remove the playing video from favourites", so the dock disagreed with the card and with itself.

Measured on main (a51b2e2f) at 1280x900, video open, player docked: chip "🕒", aria-label "Save the playing video to Watch
later", no aria-pressed, while the card read "In watch later"; tapping the chip removed the video.

The chip now takes its state from the card's own chip - the surface the favourites chip already reads - so the two cannot
disagree. It reads "In watch later" / "Watch later", carries aria-pressed and the active mark the card chip carries, and its
accessible name says which way the tap goes ("Remove the playing video from Watch later" when saved). It repaints when the
card chip repaints, on the dock's own 5 s tick, and on a language switch; the removal string has Hindi and Gujarati.

The cost, stated: the state word makes the chip 104 -> 116 px, which moves one chip onto a ninth row inside the tool tray that
already scrolls. Nothing outside the tray moves - the dock measures 504 tall before and after, and the chip is reachable at
the tray's end.

User-facing: on the docked player the Watch later chip now tells you whether the video is already saved, and the tap goes the
way the words say.
BODY
fi
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the mini player's Watch later chip says whether the video is already saved |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
python3 scripts/mkpatch.py "/tmp/module-$N-watchlater.py" "$BASE" index.html "$OLDB" "$NEWB" scripts/bundles.manifest "$TEST" "scripts/round-$N-watchlater-state-apply.py" "scripts/round-$N-watchlater-state-prep.sh" docs/lane-notes/w11.md rounds/NUMBERS.md >/dev/null
echo "base $BASE"
echo "files index.html $NEWB scripts/bundles.manifest $TEST scripts/round-$N-watchlater-state-apply.py scripts/round-$N-watchlater-state-prep.sh docs/lane-notes/w11.md rounds/NUMBERS.md"
echo "delete $OLDB"
echo "patch /tmp/module-$N-watchlater.py"
