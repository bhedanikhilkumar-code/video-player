#!/bin/bash
# Round 14631 (w22) landing: the 8309 focus guard names the chip it measures. Foreground, one call, Pages watched.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=1200 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14631}
BASE=$(git rev-parse HEAD)
printf '%s\n' 'Round 14631 (w22): the 8309 focus guard names the chip it measures' > /tmp/msg$N
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: the 8309 focus guard names the chip it measures. No user-facing change.

The guard was red on main with "featNav: the control is not in the page", and the guard was wrong, not the app. It named its chip
by renaming "the first .feat in the strip" - but only when that chip had no id - and a control with its own id (secAllOpen, "All
21") had since been added at the head of the strip. The rename was skipped, the guard measured the name it never set, and reported
the row as missing.

Measured after the fix, both rows paint a closed ring: 3 px in light and 4 px in high contrast, the two edges 39-40 px apart on a
44 px control. The chip is now chosen by what the measurement needs - a chip the guard can name - and its id is read back from
the page, so a future control with its own id at the head of the strip cannot silence this row again.

Red-first: this file is red on the base and green on this tree.
BODY
python3 scripts/land.py --tooling --guards-subset --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files tests/round8309-row-edge-focus-guard.browser.cjs \
    tests/round$N-the-exception-list-holds-up.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round8309-row-edge-focus-guard.browser.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
