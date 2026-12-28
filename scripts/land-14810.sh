#!/bin/bash
# Round 14810 (w22) landing: the ledger text is derived again before the commit.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=900 VP_LAND_REEXEC=1 VP_LOCK_WAIT=600 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14810}
BASE=$(git rev-parse HEAD)
cat > /tmp/msg$N <<'MSG'
Round 14810 (w22): the ledger text is derived again before the commit
MSG
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: the ledger text is derived again before the commit. No user-facing change.

14784 made the ledger writer read the newest main, and 14798 made the re-apply writer do the same, and rows still went missing:
14798's own row was deleted two minutes after it merged, by 14783, whose floor was read before my merge. The window is the
landing itself - the text is derived once, early, before the gate, the sample and the round's own test, and the commit carries
that text, so a row that lands anywhere in that stretch is in neither the floor nor the gap fill's subjects, and the merge
deletes it.

The text is now derived a second time at the last moment before the commit is built, and the refresh is checked before it is
used: every number the earlier text had must still be there. A refresh that would drop one is refused, and the landing stops
instead of committing a record with a row missing - a refresh must never trade one lost row for another.

What this does not close: the stretch between the commit and the merge. That one needs the blob refreshed at merge time, and it
is the next round rather than this one.

Red-first: the guard is red on the base (the refresh does not exist there) and green on this tree.
BODY
python3 scripts/land.py --tooling --guards-subset --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files scripts/land.py \
    tests/round$N-the-ledger-is-derived-again-before-the-commit.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round$N-the-ledger-is-derived-again-before-the-commit.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
