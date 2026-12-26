#!/bin/bash
# Round 13927 (w22) landing: a patch module carries the change, not a copy of the file. Output to a file; run detached.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=1200 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-13927}
export GIT_TERMINAL_PROMPT=0
git fetch -q origin main || exit 1
git reset --hard -q origin/main
BASE=$(git rev-parse HEAD)
printf '%s\n' 'Round 13927 (w22): a patch module carries the change, not a copy of the file' > /tmp/msg$N
cp /tmp/msg$N /tmp/title$N
python3 - <<'BODY' > /tmp/body$N
print('Tooling round, no user-facing change.')
BODY
python3 scripts/land.py --lane w22 --branch w22/round-$N --base "$BASE" --no-watch \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files scripts/mkpatch.py tests/round$N-a-patch-module-carries-its-diff.test.cjs docs/lane-notes/w22.md \
    docs/lane-notes.md rounds/NUMBERS.md scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round$N-a-patch-module-carries-its-diff.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
