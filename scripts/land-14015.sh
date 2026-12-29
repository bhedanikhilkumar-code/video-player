#!/bin/bash
# Round 14015 (w22) landing: a release says what landed.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=1200 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_TERMINAL_PROMPT=0
N=${LAND_NUMBER:-14015}
git fetch -q origin main || exit 1
git reset --hard -q origin/main
BASE=$(git rev-parse HEAD)
printf '%s\n' 'Round 14015 (w22): a release says what landed' > /tmp/msg$N
cp /tmp/msg$N /tmp/title$N
python3 - <<'BODY' > /tmp/body$N
print('Tooling round: the release body, no user-facing change.')
print('')
print('Every release this repository published carried one identical paragraph, so the Releases page showed that something')
print('shipped and never what. scripts/release-notes.py builds the body from the tag: the round and its lane, the row')
print('rounds/NUMBERS.md already carries for it, then the distribution paragraph publish-release.sh used to hardcode. It')
print('refuses a tag that names no round and a round with no row. Old releases are not rewritten.')
print('')
print('Guard: tests/round14015-the-release-says-what-landed.test.cjs, four cases, red on the base and green on the tree.')
BODY
python3 scripts/land.py --lane w22 --branch w22/round-$N --base "$BASE" --no-watch \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files scripts/release-notes.py scripts/publish-release.sh \
    tests/round$N-the-release-says-what-landed.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    rounds/NUMBERS.md scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round$N-the-release-says-what-landed.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
