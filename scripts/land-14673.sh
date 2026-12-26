#!/bin/bash
# Round 14673 (w22) landing: the 9351 source-reader rule knows the Python fixture writer. Foreground, one call, Pages watched.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=1200 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14673}
BASE=$(git rev-parse HEAD)
printf '%s\n' 'Round 14673 (w22): the 9351 source-reader rule knows the Python fixture writer' > /tmp/msg$N
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: the 9351 source-reader rule knows the Python fixture writer's shape too. No user-facing change.

Red on main on one offender: round14516-bundle-pointers-regenerated-from-the-tree.test.cjs:50. That file is not a source reader -
it builds a temporary repository, writes its own index.html into it and drives the bundle-pointer tool against that tree, which is
the shape round 8587 already exempts. The exemption was spelled in the language it was first needed in: mkdtempSync plus
writeFileSync. round14516 is a Python test, so its tempfile.mkdtemp and its own write() helper went unseen.

The shape now has its Python spelling too, so the rule stays a shape instead of growing a name.

Red-first: the guard is red on the base and green on this tree.
BODY
python3 scripts/land.py --tooling --guards-subset --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files tests/round9351-no-test-reads-index-html-directly.test.cjs \
    tests/round$N-the-exception-list-holds-up.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round9351-no-test-reads-index-html-directly.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
