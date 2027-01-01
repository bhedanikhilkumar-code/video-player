#!/bin/bash
# Round 14348 (w15, notes): prep once, then land that same tree with --no-prep --guards-subset.
set -u
REPO=/downloads/vp
cd "$REPO" || exit 1
PREP_OUT=$(python3 scripts/prep-14348.py "$REPO") || { echo "PREP FAILED"; echo "$PREP_OUT"; exit 1; }
BASE=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^base //p' | tail -1)
FILES=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^files //p' | tail -1)
echo "base=$BASE files=$FILES"
[ -n "$BASE" ] || { echo "PREP OUTPUT UNREADABLE"; exit 1; }
GUARD=tests/round14348-open-a-card-measurements.test.cjs
VP_CALL_BUDGET=1200 setsid python3 scripts/land.py \
  --lane w15 --branch w15/round-14348 --base "$BASE" --guards-subset --prep "python3 scripts/prep-14348.py $REPO" \
  --message-file .w15-msg-14348.txt --title-file .w15-title-14348.txt --body-file .w15-body-14348.txt \
  --files $FILES --patch scripts/patch-14348.py --test "$GUARD" \
  --repo-dir "$REPO" \
  > /tmp/w15-land-14348.out 2>&1 < /dev/null &
echo "launched pid $! - log /tmp/w15-land-14348.out"
