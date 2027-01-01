#!/bin/bash
# Round 14144 (w22) landing: the release trail checks itself. Foreground, one call, Pages watched.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=1200 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14144}
BASE=$(git rev-parse HEAD)
printf '%s\n' 'Round 14144 (w22): the release trail checks itself' > /tmp/msg$N
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: the release trail, no user-facing change.

Every app round is supposed to cut a tag, a release and a package version, and nothing checked that the three exist. The
audit found 13940 with no tag at all, and the same check run on main today found three of the last twelve app rounds
untagged - 14115 (w14), 14091 (w17) and 14101 - with neither the merge nor the round commit carrying one. A rule nobody
enforces is a rule that is broken quietly.

scripts/check-release-trail.py asks the three questions per app round: is there a tag on the commit that landed it, does that
tag have a release, does the registry hold that version. It prints a table and names every hole in a sentence with the round
in it, and skips rounds that carry no app code. The lookups can be handed in as files, so the guard drives it offline, and a
registry it cannot read is reported as unknown rather than as a hole - a token without packages:read is not evidence about
what was published.

Guard: tests/round14144-the-release-trail-checks-itself.test.cjs, four cases - a whole trail passes, an untagged app round is
named, a tag with no release is named, a docs round is skipped - red on the base and green on the tree.

Wiring it into the release workflow is the round after this one.
BODY
python3 scripts/land.py --tooling --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files scripts/check-release-trail.py \
    tests/round$N-the-release-trail-checks-itself.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    rounds/NUMBERS.md scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round$N-the-release-trail-checks-itself.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
