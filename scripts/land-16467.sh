#!/bin/bash
set -u
REPO=/downloads/vp
cd "$REPO" || exit 1
PREP_OUT=$(python3 scripts/prep-16467.py "$REPO") || { echo "PREP FAILED"; echo "$PREP_OUT"; exit 1; }
BASE=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^base //p' | tail -1)
FILES=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^files //p' | tail -1)
DEL=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^delete //p' | tail -1)
echo "base=$BASE delete=$DEL"
[ -n "$BASE" ] || { echo "PREP OUTPUT UNREADABLE"; exit 1; }
PYTHONDONTWRITEBYTECODE=1 GIT_ASKPASS=/tmp/askpass.sh GIT_TERMINAL_PROMPT=0 VP_CALL_BUDGET=1800 setsid python3 scripts/land.py \
  --lane w15 --branch w15/round-16467 --base "$BASE" --guards-subset --prep "python3 scripts/prep-16467.py $REPO" \
  --message-file .w15-msg-16467.txt --title-file .w15-title-16467.txt --body-file .w15-body-16467.txt \
  --files $FILES --delete "$DEL" --patch patch-module-16467.py --commits .w15-plan-16467.json \
  --test tests/round8875-bulk-download-queue-paints-once.browser.cjs --test tests/round9408-the-downloader-refuses-youtube-and-nonsense-by-name.browser.cjs \
  --repo-dir "$REPO" > /tmp/w15-land-16467.out 2>&1 < /dev/null &
echo "launched pid $! - log /tmp/w15-land-16467.out"
