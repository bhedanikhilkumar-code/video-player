#!/bin/bash
set -u
STAGE=${1:-full}
REPO=${2:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export PYTHONDONTWRITEBYTECODE=1
export VP_CALL_BUDGET=${VP_CALL_BUDGET:-1800}
export VP_NODE_PATH=${VP_NODE_PATH:-/downloads/vp/node_modules}
export NODE_PATH=${NODE_PATH:-/downloads/vp/node_modules}
GUARD=tests/round13447-the-history-list-keeps-its-day-headers.browser.cjs
SRC=/tmp
git fetch origin --quiet || exit 1
git checkout -f origin/main || exit 1
git clean -fdq -- tests docs scripts 2>/dev/null
cp "$SRC/w15-13447-guard.cjs" "$GUARD" || exit 1
cp "$SRC/w15-13447-note.md" .w15-note-13447.md || exit 1
cp "$SRC/w15-13447-prep.py" scripts/prep-13447.py || exit 1
cp "$SRC/w15-13447-land.sh" scripts/land-13447.sh || exit 1
PLANOUT=$(python3 scripts/prep-13447.py "$REPO") || exit 1
printf '%s\n' "$PLANOUT" | tail -6
BASE=$(printf '%s\n' "$PLANOUT" | sed -n 's/^base //p')
FILES=$(printf '%s\n' "$PLANOUT" | sed -n 's/^files //p')
DEL=$(printf '%s\n' "$PLANOUT" | sed -n 's/^delete //p')
VER=$(grep -m1 '"version"' package.json | sed 's/.*: "//; s/".*//')
echo "stage=$STAGE base=$BASE delete=$DEL version=$VER"
git diff --stat
PLAN=(--lane w15 --branch w15/round-13447 --base "$BASE"
  --message-file "$SRC/w15-msg-13447.txt" --title-file "$SRC/w15-title-13447.txt" --body-file "$SRC/w15-body-13447.txt"
  --files $FILES
  --delete "$DEL" --patch scripts/patch-13447.py --test "$GUARD"
  --prep "python3 scripts/prep-13447.py '$REPO'" --repo-dir "$REPO")
if [ "$STAGE" = full ]; then
  setsid env VP_CALL_BUDGET=${VP_CALL_BUDGET:-1200} python3 scripts/land.py "${PLAN[@]}" > /tmp/land13447.log 2>&1 < /dev/null &
  echo "launched: pid $! - log /tmp/w15-land-13447.out"
  exit 0
fi
python3 scripts/land.py "${PLAN[@]}" --gate-only --gate-report /tmp/w15-gate-13447.json 2>&1 | tail -6
