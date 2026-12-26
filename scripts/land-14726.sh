#!/bin/bash
# Round 14726 (w22) landing: a "?" row is corrected to the lane its round names.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=900 VP_LAND_REEXEC=1 VP_LOCK_WAIT=600 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14726}
BASE=$(git rev-parse HEAD)
cat > /tmp/msg$N <<'MSG'
Round 14726 (w22): a row with no lane is corrected to the one its round names
MSG
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: a row with no lane is corrected to the one its round names. No user-facing change.

gap_rows fills a row for a landed round the ledger has none of, and it skips a number the ledger already has - so a row the
hole-filler wrote as "?" stayed "?" for ever. That was a chase: 14663, 14678, 14692 and 14712 each needed a round of its own with
REPLACED_ROWS by hand, and the next hole reopened it.

gap_row_fixes is the other half. In the same write that fills the holes, a row whose lane is empty or "?" is rewritten to the lane
the round's own commit names, through the same lane_of_round the fill uses. A round whose commit touched no lane note keeps its
"?": the guard pins both halves, because a guess in the ledger is worse than a gap that says so.

Red-first: the guard asks land.py for gap_row_fixes, which the base does not have, and pins the correction and the "?" that stays.
BODY
python3 scripts/land.py --tooling --no-guards --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files scripts/land.py \
    tests/round$N-a-row-with-no-lane-is-corrected-to-the-one-its-round-names.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round$N-a-row-with-no-lane-is-corrected-to-the-one-its-round-names.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
