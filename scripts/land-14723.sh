#!/bin/bash
# Round 14723 (w22) landing: round 14692's ledger row names its lane.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=900 VP_LAND_REEXEC=1 VP_LOCK_WAIT=600 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14723}
BASE=$(git rev-parse HEAD)
cat > /tmp/msg$N <<'MSG'
Round 14723 (w22): round 14692's ledger row names its lane
MSG
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: round 14692's ledger row names its lane. No user-facing change.

14692 landed at 01:44:44 and its row was written with the lane "?", the same way 14663 and 14678 were: its subject carries no lane,
and by the time gap_rows could derive one from the lane note the round's own commit touched (docs/lane-notes/w15.md) the row was
already in the ledger - gap_rows fills holes, it does not rewrite a row.

The correction travels as REPLACED_ROWS in the patch module, which is the declaration land.py reads for a row it rewrites. The prep
also writes the row so the ledger guard is red on the base and green on this tree; the declaration is what lands, because the
lander rebuilds rounds/NUMBERS.md from its own base.
BODY
python3 scripts/land.py --tooling --guards-subset --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files rounds/NUMBERS.md docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round14708-the-ledger-fills-a-hole-with-its-lane.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
