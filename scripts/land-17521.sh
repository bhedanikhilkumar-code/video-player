#!/bin/bash
set -u
REPO=/downloads/vp
cd "$REPO" || exit 1
PREP_OUT=$(python3 scripts/prep-17521.py "$REPO") || { echo "PREP FAILED"; echo "$PREP_OUT"; exit 1; }
BASE=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^base //p' | tail -1)
FILES=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^files //p' | tail -1)
echo "base=$BASE"
[ -n "$BASE" ] || { echo "PREP OUTPUT UNREADABLE"; exit 1; }
PYTHONDONTWRITEBYTECODE=1 GIT_ASKPASS=/tmp/askpass.sh GIT_TERMINAL_PROMPT=0 VP_CALL_BUDGET=1800 setsid python3 scripts/land.py \
  --lane w15 --branch w15/round-17521 --base "$BASE" --tooling --contends --guards-subset --prep "python3 scripts/prep-17521.py $REPO" \
  --message-file .w15-msg-17521.txt --title-file .w15-title-17521.txt --body-file .w15-body-17521.txt \
  --files $FILES --patch patch-module-17521.py \
  --test tests/round573-discovery.browser.cjs --test tests/round595-discovery.browser.cjs --test tests/round640-discovery.browser.cjs --test tests/round685-discovery.browser.cjs --test tests/round901-whatsnew-pin.browser.cjs \
  --repo-dir "$REPO" > /tmp/w15-land-17521.out 2>&1 < /dev/null &
echo "launched pid $! - log /tmp/w15-land-17521.out"
