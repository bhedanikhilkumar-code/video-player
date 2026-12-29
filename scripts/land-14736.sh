#!/bin/bash
# Round 14736 (w22) landing: a lock delete recorded as an all-f value reads as gone.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=900 VP_LAND_REEXEC=1 VP_LOCK_WAIT=600 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14736}
BASE=$(git rev-parse HEAD)
cat > /tmp/msg$N <<'MSG'
Round 14736 (w22): a lock delete recorded as an all-f value reads as gone
MSG
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: a lock delete recorded as an all-f value reads as gone. No user-facing change.

The killed-landing guard failed twice in a row during a night of five and six lanes landing at once, on a store that read
{"locks/land":"ffffffffffffffffffffffffffffffffffffffff"} - the stub's record of a delete, which is not the same thing as the key
being absent. The guard's check only knew the absent shape, so a delete it had actually performed read as a lock still held; the
same test passed on an immediate re-run.

lockGone now answers the question the check was really asking: no locks/land key at all, or one whose value is all f's, is gone;
anything else is held. The store is read until the delete lands, because the stub writes it when the child's socket closes. The
guard pins both shapes directly as well as through the three signals.

Red-first: the guard is red on the base (lockGone does not exist there) and green on this tree.
BODY
python3 scripts/land.py --tooling --no-guards --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files tests/round12837-lane13-a-killed-landing-gives-its-lock-back.browser.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round12837-lane13-a-killed-landing-gives-its-lock-back.browser.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
