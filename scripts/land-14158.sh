#!/bin/bash
# Round 14158 (w22) landing: the declared exceptions are named. Foreground, one call, Pages watched.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=1200 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14158}
BASE=$(git rev-parse HEAD)
printf '%s\n' 'Round 14158 (w22): the declared exceptions are named' > /tmp/msg$N
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: the release trail's declared exceptions, no user-facing change.

Round 14115 merged with no tag, and the honest fix is not a tag cut after the fact: the release workflow would publish it as
the newest version, and anyone downloading it would get a build older than the ones above it. So the fact is recorded instead,
in rounds/release-trail-exceptions.txt - one line per round: the round, the merge it landed as, and the reason.

scripts/check-release-trail.py reads that list. A declared round is not counted as a hole and is still named in the output with
its reason, so the record says what happened rather than hiding it. A line naming a merge the round did not land as is a hole,
and a line whose round has since been tagged is a hole too, because an exception list nobody re-reads is where holes go to be
forgotten.

Guard: tests/round14158-the-declared-exceptions-are-named.test.cjs, four cases, red on the base and green on the tree.
BODY
python3 scripts/land.py --tooling --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files scripts/check-release-trail.py rounds/release-trail-exceptions.txt \
    tests/round$N-the-declared-exceptions-are-named.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    rounds/NUMBERS.md scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round$N-the-declared-exceptions-are-named.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
