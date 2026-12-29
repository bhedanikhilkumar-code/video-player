#!/bin/bash
# Round 14272 (w22) landing: the trail names one more round. Foreground, one call, Pages watched.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=1200 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14272}
BASE=$(git rev-parse HEAD)
printf '%s\n' 'Round 14272 (w22): the trail names one more round' > /tmp/msg$N
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: one more round named in the release-trail exception list. No user-facing change.

The trail check named round 14230 (eceada62): an app round that merged carrying 86.3.0, the version its base already carried,
so its landing said "this round publishes nothing" and nothing was tagged. The line says that, the same way the six before it
do. It is a record, not a repair - a tag cut on that merge now would be published as the newest version, and the download
would be older than the ones above it.

Guard: the exception-list audit that landed in 14211 runs on the list as it stands.
BODY
python3 scripts/land.py --tooling --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files rounds/release-trail-exceptions.txt \
    tests/round$N-the-exception-list-holds-up.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round14211-the-exception-list-holds-up.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
