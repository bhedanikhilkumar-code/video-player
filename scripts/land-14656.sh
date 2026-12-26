#!/bin/bash
# Round 14656 (w22) landing: the 443 subtitle-race guard asserts the off state. Foreground, one call, Pages watched.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=1200 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14656}
BASE=$(git rev-parse HEAD)
printf '%s\n' 'Round 14656 (w22): the 443 subtitle-race guard asserts the off state' > /tmp/msg$N
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: the 443 subtitle-race guard asserts the off state, not a sentence of copy. No user-facing change.

The guard was red on main where the note reads "Captions are off. The Subtitles chip turns them back on." and it wanted "turned
off". The app is right: round 5957 made "Subtitles off" a toggle that keeps the file loaded, and the note has said the captions
are off and named the way back since then. The guard's own comment already described that toggle - this one assertion was missed.

Two more assertions pinned an empty note, and the note is not empty in either place any more: a source with no subtitles carries
the standing hint, and the closed player clears the line. Those now assert the claim they were always making - the discarded file
is not spoken about - by name.

The race the guard exists for still holds, and every other check passed: a stale read after a newer pick is ignored, the track
stays after Off and is hidden rather than removed, the chip reads "Subtitles: off", the second tap shows the same file, and a
source switch and Close still discard a pending read. Each assertion now asks what the check is for instead of pinning the
sentence or the emptiness that carried it.

Red-first: the guard is red on the base and green on this tree.
BODY
python3 scripts/land.py --tooling --guards-subset --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files tests/round443-subtitle-race.browser.cjs \
    tests/round$N-the-exception-list-holds-up.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round443-subtitle-race.browser.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
