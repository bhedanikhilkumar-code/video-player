#!/bin/bash
# Round 14781 (w22) landing: a failing guard says how long it has been failing.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=900 VP_LAND_REEXEC=1 VP_LOCK_WAIT=600 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14781}
BASE=$(git rev-parse HEAD)
cat > /tmp/msg$N <<'MSG'
Round 14781 (w22): a failing guard says how long it has been failing
MSG
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: a failing guard says how long it has been failing. No user-facing change.

docs/sweeps/<date>.json says what ran and what it said, but one day cannot tell a guard that went red this morning from one that
has been red for a week - and the week-old one is the fleet's most expensive item: it blocks a landing every time a lane's slice
picks it up, and nobody is looking at it any more.

Every failing row now carries red_since, the first day of the run of failures it is in, read from the earlier day files in the same
directory. A day the guard did not run is not evidence either way and the walk steps over it; a day it ran and passed ends the run,
so a fixed guard is not called red for ever. The guard pins both cases.

Red-first: the guard is red on the base (no red_since there) and green on this tree.
BODY
python3 scripts/land.py --tooling --guards-subset --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files scripts/sweep-record.py \
    tests/round$N-a-failing-guard-says-how-long-it-has-been-failing.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round$N-a-failing-guard-says-how-long-it-has-been-failing.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
