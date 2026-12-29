#!/bin/bash
# Round 14798 (w22) landing: the re-apply writer keeps the tip's rows too.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=900 VP_LAND_REEXEC=1 VP_LOCK_WAIT=600 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14798}
BASE=$(git rev-parse HEAD)
cat > /tmp/msg$N <<'MSG'
Round 14798 (w22): the re-apply writer keeps the tip's rows too
MSG
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: the re-apply writer keeps the tip's rows too. No user-facing change.

14784 made merge_ledger_with_tip read its floor from the newest main this landing can name, and it was not enough: 14792 landed
WITH that code and deleted 14784's own row. That landing hit a moved base, so it came back through record_in_ledger - the FIRST
writer - and that one rebuilds rounds/NUMBERS.md from the tree the prep made. A row that landed after that tree's base was not in
the text, so the write dropped it. On a fleet that lands every two minutes most landings re-apply, so this was the commoner route
of the two.

record_in_ledger now takes the same floor: freshest_tip names the newest main, the tip's rows are the floor, this tree's own rows
are kept on top, and the corrections, the gap fill and this round's row all run on that text. The same no-loss check runs before
the write, so a row that was read cannot go missing quietly.

docs/guard-health.md also gains the environment note main asked for: after a sandbox restart /tmp/np is gone and every browser
guard fails in a fraction of a second with MODULE_NOT_FOUND 'playwright' - an environment red, cleared by
NODE_PATH=/tmp/pw/node_modules.

Red-first: the guard is red on the base (the re-apply write drops the rows that landed after the stale ref) and green on this tree.
BODY
python3 scripts/land.py --tooling --guards-subset --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files scripts/land.py docs/guard-health.md \
    tests/round$N-the-reapply-writer-keeps-the-tips-rows.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round$N-the-reapply-writer-keeps-the-tips-rows.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
