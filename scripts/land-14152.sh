#!/bin/bash
# Round 14152 (w22) landing: the release trail runs on every release. Foreground, one call, Pages watched.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=1200 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14152}
BASE=$(git rev-parse HEAD)
printf '%s\n' 'Round 14152 (w22): the release trail runs on every release' > /tmp/msg$N
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: the release trail runs on every release, no user-facing change.

Round 14144 added the check and landed it with two columns that read "not asked" on every run: both lookups stayed None
unless a file handed them in, so the sentence in its own docstring - without the files the script asks GitHub and the registry
itself - was not true. --ask makes it true: gh release list for the releases, npm view for each tagged version, and anything
that is not a definite E404 reported as unknown rather than as a hole, because a token without packages:read is not evidence
about what was published.

The rule is enforced where a release runs: .github/workflows/package-release.yml now ends with a step that runs the check
over the last twenty-five app rounds. It runs after the publish, so a hole in an older round turns the run red with the round
named, and never blocks a release that has already been built. Measured on main today it names round 14115, which merged with
no tag at all.

Guard: tests/round14152-the-release-trail-runs-on-every-release.test.cjs, five cases, red on the base and green on the tree.
BODY
python3 scripts/land.py --tooling --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files scripts/check-release-trail.py .github/workflows/package-release.yml \
    tests/round$N-the-release-trail-runs-on-every-release.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    rounds/NUMBERS.md scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round$N-the-release-trail-runs-on-every-release.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
