#!/bin/bash
# Round 14670 (w22) landing: the 8578 gate-order guard finds the gate call by its name. Foreground, one call, Pages watched.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=1200 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14670}
BASE=$(git rev-parse HEAD)
printf '%s\n' 'Round 14670 (w22): the 8578 gate-order guard finds the gate call by its name' > /tmp/msg$N
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: the 8578 gate-order guard finds the gate call by its name, not by its argument tail. No user-facing change.

Red on main at the last check - the re-applied tree is gated after --reapply produced it. Both gate calls were found by a string
ending in the call's closing paren, and land.py's gate call has since grown an argument after the tree it names
(declare_version_fix=True). The paren moved, both lookups returned 0, and the ordering check failed on text rather than on order.

Each side is now found by the part that says what it is, so a further argument cannot move it and a real reordering still fails.
The comment beside it already said this for the re-apply call itself (round 13340 moved it off args.patch); the gate calls were
the half that had not been moved yet.

Red-first: the guard is red on the base and green on this tree.
BODY
python3 scripts/land.py --tooling --guards-subset --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files tests/round8578-the-gate-gates-the-tree-that-gets-committed.test.cjs \
    tests/round$N-the-exception-list-holds-up.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round8578-the-gate-gates-the-tree-that-gets-committed.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
