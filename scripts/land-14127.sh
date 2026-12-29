#!/bin/bash
# Round 14127 (w22) landing: the allowlist promises nothing it does not ship. Foreground, one call, Pages watched.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=1200 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14127}
BASE=$(git rev-parse HEAD)
printf '%s\n' 'Round 14127 (w22): the allowlist promises nothing it does not ship' > /tmp/msg$N
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: the release allowlist, no user-facing change.

The check added in round 14038 asked what the two archives carry; it never asked what package.json "files" promised.
_redirects had sat in that list while the repository carried only _headers, so the allowlist named a file the package does
not have and every release passed.

scripts/check-release-assets.py now refuses an entry that matches nothing in either archive, by name. Measured on the real
v75.4 artifacts it says: package.json "files" names _redirects, which neither archive carries. The entry is gone rather than
the file invented: the app is a static page with no rewrite rules, and an empty _redirects shipped to satisfy a list would be
a file nobody decided to add. Round 14068 (w4) added the landing rule that lets a tooling round drop a "files" entry without
a version, which is what makes this round possible.

Guard: tests/round14127-the-allowlist-promises-nothing-it-does-not-ship.test.cjs, six cases, red on the base and green on
the tree.
BODY
python3 scripts/land.py --tooling --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files scripts/check-release-assets.py package.json \
    tests/round$N-the-allowlist-promises-nothing-it-does-not-ship.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    rounds/NUMBERS.md scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round$N-the-allowlist-promises-nothing-it-does-not-ship.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
