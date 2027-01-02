#!/bin/bash
set -u
REPO=/downloads/vp
cd "$REPO" || exit 1
PREP_OUT=$(python3 scripts/prep-17557.py "$REPO") || { echo "PREP FAILED"; echo "$PREP_OUT"; exit 1; }
BASE=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^base //p' | tail -1)
FILES=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^files //p' | tail -1)
DEL=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^delete //p' | tail -1)
echo "base=$BASE deletes=$(printf '%s' "$DEL" | wc -w)"
[ -n "$BASE" ] || { echo "PREP OUTPUT UNREADABLE"; exit 1; }
[ -n "$DEL" ] || { echo "NO DELETE LIST"; exit 1; }
PYTHONDONTWRITEBYTECODE=1 GIT_ASKPASS=/tmp/askpass.sh GIT_TERMINAL_PROMPT=0 VP_CALL_BUDGET=1800 setsid python3 scripts/land.py \
  --lane w15 --branch w15/round-17557 --base "$BASE" --tooling --contends --prep "python3 scripts/prep-17557.py $REPO" \
  --message-file .w15-msg-17557.txt --title-file .w15-title-17557.txt --body-file .w15-body-17557.txt \
  --files $FILES --delete "$DEL" --patch patch-module-17557.py \
  --repo-dir "$REPO" > /tmp/w15-land-17557.out 2>&1 < /dev/null &
echo "launched pid $! - log /tmp/w15-land-17557.out"
