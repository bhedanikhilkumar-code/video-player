#!/bin/bash
# Round 14211 (w22) landing: the exception list holds up. Foreground, one call, Pages watched.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=1200 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14211}
BASE=$(git rev-parse HEAD)
printf '%s\n' 'Round 14211 (w22): the exception list holds up' > /tmp/msg$N
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: the exception list is audited, and 14174 joins it. No user-facing change.

rounds/release-trail-exceptions.txt was read by the trail check and by nothing else. A line with a typo in the sha was silently
ignored, so the round it meant went back to being a hole with no explanation; a line naming the wrong round, or a round that
does have a tag, was a sentence in the record that was not true.

The guard audits the file against git: every line parses, the round has a row in the ledger, the merge is the one the round
landed as, and nothing points a tag at it. It also runs the trail check over a window given as an argument and prints that
window, because a green there means "nothing in this window", not "the trail is clean".

14174 (w6) joins the list here: it merged carrying 84.0.0, the version its base already carried, so its landing said "this round
publishes nothing" and nothing was released. Same cause as 14143, 14148 and 14159.
BODY
python3 scripts/land.py --tooling --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files rounds/release-trail-exceptions.txt tests/round$N-the-exception-list-holds-up.test.cjs \
    tests/round$N-the-exception-list-holds-up.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    rounds/NUMBERS.md scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round$N-the-exception-list-holds-up.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
