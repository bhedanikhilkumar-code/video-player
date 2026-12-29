#!/bin/bash
# Round 14784 (w22) landing: the ledger is read from the tip it is written on.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=900 VP_LAND_REEXEC=1 VP_LOCK_WAIT=600 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14784}
BASE=$(git rev-parse HEAD)
cat > /tmp/msg$N <<'MSG'
Round 14784 (w22): the ledger is read from the tip it is written on
MSG
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: the ledger is read from the tip it is written on. No user-facing change.

rounds/NUMBERS.md is written as the tip's copy plus this round's row, and the tip it read was origin/main as this landing's own
fetch had left it. A round that merged after that fetch was not in the copy, so the write deleted its row - seven times in the
half hour before this round, once per landing: 14760 deleted 14773's and 14781's rows at 03:15:24, 14774 deleted 14775's, 14776
deleted 14772's, 14769 deleted 14764's, 14766 deleted 14713's, 14751 deleted 14732's. The next landing's gap fill restored most of
them, which is why it looked self-healing; the tail of a quiet fleet kept its holes, and 14773 and 14781 were still missing.

The floor is now read from the newest sha of origin's main this landing can name: ls-remote gives the name and the object comes
through a fetch into refs/vp/ledger-tip, so refs/remotes/origin/main is not moved - the base check reads that ref, and a ledger
read must not tell a landing its base has moved. The sha that was read is printed, so a landing's log names the copy it wrote. A
fetch that fails falls back to the ref already here and says so.

The write is also checked against what it read: every row in the floor, and every row this tree already had, is either in the text
or declared deleted. Anything else is a lossy write, and the landing refuses rather than commit a record with a row missing.

Red-first: the guard is red on the base (a stale ref drops the two rows that landed after it) and green on this tree.
BODY
python3 scripts/land.py --tooling --guards-subset --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files scripts/land.py \
    tests/round$N-the-ledger-is-read-from-the-tip-it-is-written-on.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round$N-the-ledger-is-read-from-the-tip-it-is-written-on.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
