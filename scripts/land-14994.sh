#!/bin/bash
# Round 14994 (w15), guard only: prep once for the plan, then land that same tree.
set -u
REPO=/downloads/vp
cd "$REPO" || exit 1
PREP_OUT=$(python3 scripts/prep-14994.py "$REPO") || { echo "PREP FAILED"; echo "$PREP_OUT"; exit 1; }
BASE=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^base //p' | tail -1)
FILES=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^files //p' | tail -1)
echo "base=$BASE"
[ -n "$BASE" ] || { echo "PREP OUTPUT UNREADABLE"; exit 1; }
GUARD=tests/round14994-intro-mark-keeps-a-refused-clear.browser.cjs
GIT_ASKPASS=/tmp/askpass.sh GIT_TERMINAL_PROMPT=0 VP_CALL_BUDGET=1200 setsid python3 scripts/land.py \
  --lane w15 --branch w15/round-14994 --base "$BASE" --guards-subset --prep "python3 scripts/prep-14994.py $REPO" \
  --message-file .w15-msg-14994.txt --title-file .w15-title-14994.txt --body-file .w15-body-14994.txt \
  --files $FILES --patch scripts/patch-14994.py --test "$GUARD" \
  --repo-dir "$REPO" \
  > /tmp/w15-land-14994.out 2>&1 < /dev/null &
echo "launched pid $! - log /tmp/w15-land-14994.out"
