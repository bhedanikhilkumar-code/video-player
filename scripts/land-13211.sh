#!/bin/bash
# Round 13211 (w15) landing: the sort row registers a chip once, not on every repaint.
#   bash /tmp/w15-13211-land.sh full      # reset, re-apply, then one landing call, detached and polled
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
GUARD=tests/round13211-the-sort-row-does-not-register-a-chip-per-repaint.browser.cjs
SRC=/tmp

git fetch origin --quiet || exit 1
git checkout -f origin/main || exit 1
git clean -fdq -- tests docs scripts 2>/dev/null
cp "$SRC/w15-13211-guard.cjs" "$GUARD" || exit 1
cp "$SRC/w15-13211-note.md" .w15-note-13211.md || exit 1
cp "$SRC/w15-13211-prep.py" scripts/prep-13211.py || exit 1
cp "$SRC/w15-13211-land.sh" scripts/land-13211.sh || exit 1
python3 scripts/prep-13211.py "$REPO" || exit 1
BASE=$(git rev-parse HEAD)
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
VER=$(grep -m1 '"version"' package.json | sed 's/.*: "//; s/".*//')
echo "stage=$STAGE base=$BASE old=$OLD new=$NEW version=$VER"
git diff --stat
PLAN=(--lane w15 --branch w15/round-13211 --base "$BASE"
  --message-file "$SRC/w15-msg-13211.txt" --title-file "$SRC/w15-title-13211.txt" --body-file "$SRC/w15-body-13211.txt"
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes/w15.md docs/lane-notes.md rounds/NUMBERS.md package.json
    scripts/prep-13211.py scripts/patch-13211.py scripts/land-13211.sh "$GUARD"
  --delete "$OLD" --patch scripts/patch-13211.py --test "$GUARD"
  --prep "python3 scripts/prep-13211.py '$REPO'" --repo-dir "$REPO")
if [ "$STAGE" = full ]; then
  setsid nohup python3 scripts/land.py "${PLAN[@]}" > /tmp/w15-land-13211.out 2>&1 &
  echo "launched: pid $! - log /tmp/w15-land-13211.out"
  exit 0
fi
python3 scripts/land.py "${PLAN[@]}" --gate-only --gate-report /tmp/w15-gate-13211.json 2>&1 | tail -6
