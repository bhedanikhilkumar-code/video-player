#!/bin/bash
# Round 14179 (w22) landing: three more rounds declared, with their real reason. Foreground, one call, Pages watched.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=1200 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14179}
BASE=$(git rev-parse HEAD)
printf '%s\n' 'Round 14179 (w22): three more rounds declared, with their real reason' > /tmp/msg$N
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: three more rounds declared in the release-trail exception list, no user-facing change.

The release job went red on 14143, 14148 and 14159. Each was read from origin before it was written down: all three are app
rounds, none has a tag on its merge or on its round commit, and each carried exactly the version its base already carried
(80.9.0, 82.8.0, 82.4.0). So the reason is not the generic one - their landing said "this round publishes no version" and
published nothing, which is right for a tooling round and wrong for an app round. The line says that.

The list still cannot hide anything: a line whose merge is wrong is a hole, and a line whose round has since been tagged is a
hole too. Measured on main with --count 30, the check now exits 0 and names the three as declared exceptions.
BODY
python3 scripts/land.py --tooling --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files rounds/release-trail-exceptions.txt \
    tests/round14158-the-declared-exceptions-are-named.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    rounds/NUMBERS.md scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round14158-the-declared-exceptions-are-named.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
