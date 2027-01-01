#!/bin/bash
# Round 14734 (w22) landing: the first ledger writer corrects a "?" row too.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=900 VP_LAND_REEXEC=1 VP_LOCK_WAIT=600 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14734}
BASE=$(git rev-parse HEAD)
cat > /tmp/msg$N <<'MSG'
Round 14734 (w22): the first ledger writer corrects a row with no lane too
MSG
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: the first ledger writer corrects a row with no lane too. No user-facing change.

14726 added the correction to merge_ledger_with_tip, and it did not reach the file: the landing that carried it hit a moved base,
re-applied onto the new one, rebuilt rounds/NUMBERS.md from the tree the prep made, and came back through record_in_ledger - the
FIRST writer, the one that puts the round's own row in before the gate. That writer appended the row and nothing else, so the
corrections printed in the aborted attempt were gone by the commit, and 14576, 14605, 14642 and 14712 stayed "?" on main.

The correction now runs in both writers, through the same gap_row_fixes and the same lane_of_round. The guard drives
record_in_ledger in a throwaway repository - the re-apply writer's own situation, a file that carries the "?" row and nothing else
- and pins both halves: the row is corrected to the lane its round names, and the round's own row is still written beside it.

Red-first: the guard is red on the base (that writer appends the row and leaves the "?" alone) and green on this tree.
BODY
python3 scripts/land.py --tooling --no-guards --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files scripts/land.py \
    tests/round$N-the-first-ledger-writer-corrects-a-row-with-no-lane.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round$N-the-first-ledger-writer-corrects-a-row-with-no-lane.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
