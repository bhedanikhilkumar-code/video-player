#!/bin/bash
# Round 14681 (w15) landing: prep once, then land that same tree with --guards-subset.
set -u
REPO=/downloads/vp
cd "$REPO" || exit 1
PREP_OUT=$(python3 scripts/prep-14681.py "$REPO") || { echo "PREP FAILED"; echo "$PREP_OUT"; exit 1; }
BASE=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^base //p' | tail -1)
FILES=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^files //p' | tail -1)
DEL=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^delete //p' | tail -1)
echo "base=$BASE delete=$DEL"
[ -n "$BASE" ] || { echo "PREP OUTPUT UNREADABLE"; exit 1; }
GUARD=tests/round14681-ab-limit-rest-local.browser.cjs
GIT_ASKPASS=/tmp/askpass.sh GIT_TERMINAL_PROMPT=0 VP_CALL_BUDGET=1200 setsid python3 scripts/land.py \
  --lane w15 --branch w15/round-14681 --base "$BASE" --guards-subset --prep "python3 scripts/prep-14681.py $REPO" \
  --message-file .w15-msg-14681.txt --title-file .w15-title-14681.txt --body-file .w15-body-14681.txt \
  --files $FILES --delete "$DEL" --patch scripts/patch-14681.py --test "$GUARD" \
  --repo-dir "$REPO" \
  > /tmp/w15-land-14681.out 2>&1 < /dev/null &
echo "launched pid $! - log /tmp/w15-land-14681.out"
