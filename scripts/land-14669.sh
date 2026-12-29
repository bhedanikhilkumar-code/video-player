#!/bin/bash
# Round 14669 (w22) landing: the 13494 downloader guard declares the Retry hold its fail() slice reads. Foreground, one call, Pages watched.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=1200 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14669}
BASE=$(git rev-parse HEAD)
printf '%s\n' 'Round 14669 (w22): the 13494 downloader guard declares the Retry hold its fail() slice reads' > /tmp/msg$N
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: the 13494 downloader guard declares the Retry hold its fail() slice reads. No user-facing change.

Red on main with "ReferenceError: rateHold14585 is not defined". It is not the clock9886 class: round 14585 added
`var rateHold14585 = null;` at the module's own scope and fail() clears it, so the app is right. The guard slices fail() out of
the app-2 bundle and runs it in a Node vm, and a slice carries the function, not the module around it - the name did not exist
there.

Both env objects that run fail() now carry the hold (null, which is what the module starts it as), and the guard asserts the
module still declares it, so a fail() that clears a name nothing declares goes red here instead of as a ReferenceError inside a vm.

Red-first: the guard is red on the base and green on this tree.
BODY
python3 scripts/land.py --tooling --guards-subset --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files tests/round13494-the-downloader-guard-models-the-service.test.cjs \
    tests/round$N-the-exception-list-holds-up.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round13494-the-downloader-guard-models-the-service.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
