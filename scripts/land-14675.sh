#!/bin/bash
# Round 14675 (w22) landing: round 14663's ledger row names its lane, and every landed round is checked for a row. Foreground, one call, Pages watched.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=1200 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14675}
BASE=$(git rev-parse HEAD)
cat > /tmp/msg$N <<'MSG'
Round 14675 (w22): round 14663's ledger row names its lane, and every landed round is checked for a row
MSG
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Docs/tooling round: round 14663's ledger row names its lane, and every landed round is checked for a row. No user-facing change.

The ledger phase of 14670 reported 14663 with no row. The row existed by then, written by land.py's hole-filler, which writes the
number and the subject it can read and puts "?" where the subject carries no lane - the record said a round landed and could not
say who landed it. 14663 touched docs/lane-notes/w11.md, so its row now reads w11.

The audit that found the hole is a phase inside a landing, so the next hole waits for the next landing to notice and the landing
that notices fails after its merge. The new guard reads the landed rounds from the subjects on main the way that audit does and
asserts every one has a row; it also asserts that every row dated the day the ledger is in names its lane, so a hole filled from
now on cannot be nameless. Rows written before the guard are history and are left alone.

Red-first: the guard is red on the base on 14663's "?" row and green on this tree.
BODY
python3 scripts/land.py --tooling --guards-subset --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files rounds/NUMBERS.md \
    tests/round$N-every-landed-round-has-a-row.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round$N-every-landed-round-has-a-row.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
