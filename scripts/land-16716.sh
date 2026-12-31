#!/bin/bash
set -u
REPO=/tmp/vbr4
cd "$REPO" || exit 1
PREP_OUT=$(python3 scripts/prep-16716.py "$REPO") || { echo "PREP FAILED"; echo "$PREP_OUT"; exit 1; }
BASE=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^base //p' | tail -1)
FILES=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^files //p' | tail -1)
DEL=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^delete //p' | tail -1)
echo "base=$BASE delete=$DEL"
[ -n "$BASE" ] || { echo "PREP OUTPUT UNREADABLE"; exit 1; }
VP_LOCK_WAIT=420 VP_LOCK_FIRST_WAIT=420 VP_CALL_BUDGET=1800 VP_NODE_PATH=/tmp/deps4/node_modules PYTHONDONTWRITEBYTECODE=1 \
  setsid python3 scripts/land.py --lane w29 --branch w29/round-16716 --base "$BASE" --prep "python3 scripts/prep-16716.py $REPO" \
  --message-file /tmp/m16716 --title-file /tmp/t16716 --body-file /tmp/b16716 \
  --files $FILES --delete "$DEL" --patch patch-module-16716.py \
  --test tests/round16716-playlists-wrong-shape-says-so.browser.cjs \
  --repo-dir "$REPO" > /tmp/land-16716.log 2>&1 < /dev/null &
echo "launched pid $! - log /tmp/land-16716.log"
