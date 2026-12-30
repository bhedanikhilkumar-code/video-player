#!/bin/bash
set -u
REPO=/downloads/vp
cd "$REPO" || exit 1
PREP_OUT=$(python3 scripts/prep-16061.py "$REPO") || { echo "PREP FAILED"; echo "$PREP_OUT"; exit 1; }
BASE=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^base //p' | tail -1)
FILES=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^files //p' | tail -1)
DEL=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^delete //p' | tail -1)
echo "base=$BASE delete=$DEL"
[ -n "$BASE" ] || { echo "PREP OUTPUT UNREADABLE"; exit 1; }
GUARD=tests/round16061-the-second-tabs-remove-takes-the-row-out.browser.cjs
PYTHONDONTWRITEBYTECODE=1 GIT_ASKPASS=/tmp/askpass.sh GIT_TERMINAL_PROMPT=0 VP_CALL_BUDGET=1200 setsid python3 scripts/land.py \
  --lane w15 --branch w15/round-16061 --base "$BASE" --guards-subset --prep "python3 scripts/prep-16061.py $REPO" \
  --message-file .w15-msg-16061.txt --title-file .w15-title-16061.txt --body-file .w15-body-16061.txt \
  --files $FILES --delete "$DEL" --patch patch-module-16061.py --test "$GUARD" \
  --repo-dir "$REPO" > /tmp/w15-land-16061.out 2>&1 < /dev/null &
echo "launched pid $! - log /tmp/w15-land-16061.out"
