#!/bin/bash
# Round 14708 (w22) landing: the ledger fills a hole with the lane the round itself names. Detached, gate+finish in one call.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=900 VP_LAND_REEXEC=1 VP_LOCK_WAIT=600 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14708}
BASE=$(git rev-parse HEAD)
cat > /tmp/msg$N <<'MSG'
Round 14708 (w22): the ledger fills a hole with the lane the round itself names
MSG
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: the ledger fills a hole with the lane the round itself names. No user-facing change.

land.py's gap_rows fills a row for every landed round the ledger has none of, and it wrote the lane "?" whenever the subject
carried none - "Round 14678: the storage card's sentence follows a language switch" has no lane in it, so the record said a round
landed and could not say who landed it. Two rows on main are in that state (14663, 14678) and 14683 had no row at all.

The lane is not missing from the record, only from the subject: every lane writes its own note under docs/lane-notes/, and the
round's own commit lists the one it touched. gap_rows now asks the commit when the subject does not say, through lane_of_round,
and a round that touched no lane note still gets "?" rather than a guess.

This round also corrects the two "?" rows through REPLACED_ROWS, the declaration land.py reads for a row it rewrites, because a
diff of rounds/NUMBERS.md does not survive a landing - the lander rebuilds that file from its own base. 14683 gets its row from
gap_rows at this landing, with the lane its subject already names.

Red-first: the guard drives land.py's own gap_rows against this repository and is red on the base (gap_rows takes no lane_for)
and green on this tree.
BODY
python3 scripts/land.py --tooling --guards-subset --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files scripts/land.py \
    tests/round$N-the-ledger-fills-a-hole-with-its-lane.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round$N-the-ledger-fills-a-hole-with-its-lane.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
