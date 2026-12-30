#!/bin/bash
# Round 13238 (w15) landing: a history save repaints the row, not the list.
#   bash /tmp/w15-13238-land.sh full      # reset, re-apply, then one landing call, detached and polled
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
GUARD=tests/round13238-a-history-save-repaints-the-row-not-the-list.browser.cjs
SRC=/tmp

git fetch origin --quiet || exit 1
git checkout -f origin/main || exit 1
git clean -fdq -- tests docs scripts 2>/dev/null
cp "$SRC/w15-13238-guard.cjs" "$GUARD" || exit 1
cp "$SRC/w15-13238-note.md" .w15-note-13238.md || exit 1
cp "$SRC/w15-13238-prep.py" scripts/prep-13238.py || exit 1
cp "$SRC/w15-13238-land.sh" scripts/land-13238.sh || exit 1
PLANOUT=$(python3 scripts/prep-13238.py "$REPO") || exit 1
printf '%s\n' "$PLANOUT" | tail -6
# the file list and the deletion are read off the prep's own plan, never typed again: land.py replaces --files with the
# printed list at the gate and compares the two at the finish, so a list that differs by one path voids a good gate.
BASE=$(printf '%s\n' "$PLANOUT" | sed -n 's/^base //p')
FILES=$(printf '%s\n' "$PLANOUT" | sed -n 's/^files //p')
DEL=$(printf '%s\n' "$PLANOUT" | sed -n 's/^delete //p')
VER=$(grep -m1 '"version"' package.json | sed 's/.*: "//; s/".*//')
echo "stage=$STAGE base=$BASE delete=$DEL version=$VER"
git diff --stat
PLAN=(--lane w15 --branch w15/round-13238 --base "$BASE"
  --message-file "$SRC/w15-msg-13238.txt" --title-file "$SRC/w15-title-13238.txt" --body-file "$SRC/w15-body-13238.txt"
  --files $FILES
  --delete "$DEL" --patch scripts/patch-13238.py --test "$GUARD"
  --prep "python3 scripts/prep-13238.py '$REPO'" --repo-dir "$REPO")
if [ "$STAGE" = full ]; then
  setsid nohup python3 scripts/land.py "${PLAN[@]}" > /tmp/w15-land-13238.out 2>&1 &
  echo "launched: pid $! - log /tmp/w15-land-13238.out"
  exit 0
fi
python3 scripts/land.py "${PLAN[@]}" --gate-only --gate-report /tmp/w15-gate-13238.json 2>&1 | tail -6
