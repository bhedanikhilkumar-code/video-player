#!/bin/bash
set -u
REPO=/downloads/vp
cd "$REPO" || exit 1
PREP_OUT=$(python3 scripts/prep-17657.py "$REPO") || { echo "PREP FAILED"; echo "$PREP_OUT"; exit 1; }
BASE=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^base //p' | tail -1)
FILES=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^files //p' | tail -1)
echo "base=$BASE"
[ -n "$BASE" ] || { echo "PREP OUTPUT UNREADABLE"; exit 1; }
PYTHONDONTWRITEBYTECODE=1 GIT_ASKPASS=/tmp/askpass.sh GIT_TERMINAL_PROMPT=0 VP_CALL_BUDGET=1800 setsid python3 scripts/land.py \
  --lane w15 --branch w15/round-17657 --base "$BASE" --tooling --contends --guards-subset --prep "python3 scripts/prep-17657.py $REPO" \
  --message-file .w15-msg-17657.txt --title-file .w15-title-17657.txt --body-file .w15-body-17657.txt \
  --files $FILES --patch patch-module-17657.py \
  --test tests/round10276-the-shortcut-finder-shows-the-row-it-found.browser.cjs \
  --test tests/round13006-the-dock-strip-shows-whole-rows.browser.cjs \
  --repo-dir "$REPO" > /tmp/w15-land-17657.out 2>&1 < /dev/null &
echo "launched pid $! - log /tmp/w15-land-17657.out"
