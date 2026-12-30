#!/bin/bash
set -u
REPO=/downloads/vp
cd "$REPO" || exit 1
PREP_OUT=$(python3 scripts/prep-16390.py "$REPO") || { echo "PREP FAILED"; echo "$PREP_OUT"; exit 1; }
BASE=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^base //p' | tail -1)
FILES=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^files //p' | tail -1)
DEL=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^delete //p' | tail -1)
echo "base=$BASE delete=$DEL"
[ -n "$BASE" ] || { echo "PREP OUTPUT UNREADABLE"; exit 1; }
G1=tests/round9304-the-skipped-link-is-reported.browser.cjs
G2=tests/round9307-the-clear-finished-note-is-one-sentence.browser.cjs
G3=tests/round9308-two-faults-two-sentences.browser.cjs
PYTHONDONTWRITEBYTECODE=1 GIT_ASKPASS=/tmp/askpass.sh GIT_TERMINAL_PROMPT=0 VP_CALL_BUDGET=1800 setsid python3 scripts/land.py \
  --lane w15 --branch w15/round-16390 --base "$BASE" --guards-subset --prep "python3 scripts/prep-16390.py $REPO" \
  --message-file .w15-msg-16390.txt --title-file .w15-title-16390.txt --body-file .w15-body-16390.txt \
  --files $FILES --delete "$DEL" --patch patch-module-16390.py --commits .w15-plan-16390.json \
  --test "$G1" --test "$G2" --test "$G3" \
  --repo-dir "$REPO" > /tmp/w15-land-16390.out 2>&1 < /dev/null &
echo "launched pid $! - log /tmp/w15-land-16390.out"
