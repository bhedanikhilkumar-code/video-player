#!/bin/bash
# Round 14428 (w22) landing: the lane counter documents its two numbers. Foreground, one call, Pages watched.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=1200 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14428}
BASE=$(git rev-parse HEAD)
printf '%s\n' 'Round 14428 (w22): the lane counter documents its two numbers' > /tmp/msg$N
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: the lane counter's two numbers are written down where the next lane will find them. No user-facing change.

The lane reports main's size to the main agent every fifteen minutes, and the two numbers were being read as one. "commits" is
every commit reachable from main since local midnight, merges included - 45 on 2026-12-26 at 01:30. "merges" is how many of
those are merge commits, which on this repository is how many rounds landed - 23 at the same moment, the same as --first-parent,
because every round lands as a pull-request merge. 45 = 23 + 22 ordinary commits, so "45 commits" counts each round twice.

Until 2026-12-26 the Complete line carried commits, for continuity within the day; from 2026-12-27 it carries merges. Either
number is only true with its window beside it, which is why every report prints the sha and the --since value with it.
BODY
python3 scripts/land.py --tooling --guards-subset --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files docs/lane-notes/w22.md \
    tests/round$N-the-exception-list-holds-up.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
