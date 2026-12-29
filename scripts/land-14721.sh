#!/bin/bash
# Round 14721 (w22) landing: the lane note carries the rule for a shared file's guard sample.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=900 VP_LAND_REEXEC=1 VP_LOCK_WAIT=600 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14721}
BASE=$(git rev-parse HEAD)
cat > /tmp/msg$N <<'MSG'
Round 14721 (w22): the lane note carries the rule for a shared file's guard sample
MSG
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Docs round: the lane note carries the rule for a shared file's guard sample. No user-facing change.

A round that touches scripts/land.py pulls 356 guards that name it - 8 sampled by the gate plus a browser guard, about 79 s,
which does not fit the 120 s a landing call has. Dropping the sample is not the answer on a shared file, so the rule is: land with
the sample that fits, run the rest on main in a separate call the moment the merge is up, and a red there is that lane's first
work before any other round. Written in docs/lane-notes/w22.md so no lane has to work it out again.
BODY
python3 scripts/land.py --tooling --guards-subset --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
