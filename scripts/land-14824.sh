#!/bin/bash
# Round 14824 (w22) landing: the merge refreshes the ledger once.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=900 VP_LAND_REEXEC=1 VP_LOCK_WAIT=600 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14824}
BASE=$(git rev-parse HEAD)
cat > /tmp/msg$N <<'MSG'
Round 14824 (w22): the merge refreshes the ledger once
MSG
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: the merge refreshes the ledger once. No user-facing change.

14810 derives the ledger text again just before the commit, which closed the gate, the sample and the round's own test. One window
was left: the commit to the merge - the pull request, the Pages check, the 405 retries. A row that lands in those thirty to sixty
seconds is in neither copy, and the merge deletes it. That is the window that took 14798's row.

Immediately before the first merge ask the text is derived once more, and when it changed the branch head is rebuilt with the fresh
record - the same shape as the version blob: a blob, a tree over the old one, a commit on the old head, and the branch moved to it.
The refresh runs once and never again: a merge refused after a refresh is refused for main's own reasons, and a second rebuild on a
fleet that lands every ninety seconds is a loop. A refresh that would drop a row stops the landing before anything is rebuilt, so
the record is never refreshed into a loss, and a refresh that raises is reported while the merge goes ahead.

Red-first: the guard is red on the base (the wrapper does not exist there) and green on this tree.
BODY
python3 scripts/land.py --tooling --guards-subset --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files scripts/land.py \
    tests/round$N-the-merge-refreshes-the-ledger-once.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round$N-the-merge-refreshes-the-ledger-once.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
