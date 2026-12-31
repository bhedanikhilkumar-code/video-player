#!/bin/bash
# Round 14232 (w22) landing: a trail hole is named in the release summary. Foreground, one call, Pages watched.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=1200 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14232}
BASE=$(git rev-parse HEAD)
printf '%s\n' 'Round 14232 (w22): a trail hole is named in the release summary' > /tmp/msg$N
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: a hole in the release trail is named in the release run's summary. No user-facing change.

The release job already ran the check, so a hole made the run red - and the reason sat in a log a couple of hundred lines above
the red mark, which is not where anyone reads a release. The step now keeps the check's output and, when the check fails, writes
a section into the run's own summary: the round, the sentence that names the hole, and what a declared exception is, so the
reader knows the two kinds apart. The failing exit code is kept, so the run is red for the same reason the check was red.

Guard: tests/round14232-a-trail-hole-is-named-in-the-release-summary.test.cjs, two cases - a failing check writes the round
into the summary and leaves the step red; a clean trail writes nothing and leaves it green. The check is replaced by a fixture,
so the guard never asks GitHub anything.
BODY
python3 scripts/land.py --tooling --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files .github/workflows/package-release.yml tests/round$N-a-trail-hole-is-named-in-the-release-summary.test.cjs \
    tests/round$N-the-exception-list-holds-up.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round$N-a-trail-hole-is-named-in-the-release-summary.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
