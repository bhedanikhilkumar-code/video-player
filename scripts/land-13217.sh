#!/bin/bash
# Round 13217 (w12): the sleep timer says what the player confirmed.
set -u
PHASE=${1:-gate}
REPO=${2:-${VP_REPO:-/home/sandbox/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
if [ "$PHASE" = finish ]; then export VP_CALL_BUDGET=${VP_CALL_BUDGET:-3000}; else export VP_CALL_BUDGET=${VP_CALL_BUDGET:-600}; fi
export VP_NODE_PATH=${VP_NODE_PATH:-$REPO/node_modules}
# land.py re-applies the round inside the lock and runs the round test before it resolves the node path, so the plain
# NODE_PATH has to be set too or that test dies with MODULE_NOT_FOUND for playwright and the abort blames the round.
export NODE_PATH=${NODE_PATH:-$REPO/node_modules}
OUT=/tmp/claim-13217
mkdir -p "$OUT"
for pair in msg:m title:t body:b; do
  src=${pair%%:*}; dst=${pair##*:}
  sed 's/__N__/13217/g' "/downloads/claim-13217/$src.txt" > "$OUT/$dst.txt" || exit 1
done
# The prep runs in the gate phase here, and land.py re-runs it inside its lock through --prep, which is how the version
# gets derived from the base the landing actually merges onto. Never edit the prep between the gate and the finish.
if [ "$PHASE" = gate ]; then
  PLAN=$(python3 scripts/prep-13217.py "$REPO") || { echo "landing: the prep failed"; printf '%s\n' "$PLAN"; exit 1; }
  printf '%s\n' "$PLAN"
  BASE=$(printf '%s\n' "$PLAN" | awk '$1=="base"{print $2}')
  FILES=$(printf '%s\n' "$PLAN" | awk '$1=="files"{$1="";sub(/^ /,"");print}')
  DEL=$(printf '%s\n' "$PLAN" | awk '$1=="delete"{print $2}')
  echo "landing: phase=gate base=$BASE deleting=$DEL"
else
  echo "landing: phase=finish - the tree is left exactly as the gate approved it"
fi
case "$PHASE" in
  gate)
    python3 scripts/land.py --lane w12 --branch w12/round-13217 --base "$BASE" \
      --message-file "$OUT/m.txt" --title-file "$OUT/t.txt" --body-file "$OUT/b.txt" \
      --files $FILES --delete "$DEL" --patch scripts/patch-13217.py \
      --test tests/round13217-the-sleep-sentence-waits-for-the-player.browser.cjs \
      --prep "python3 scripts/prep-13217.py '$REPO'" \
      --gate-only --gate-report /tmp/gate-13217.json --repo-dir "$REPO"
    ;;
  finish)
    python3 scripts/land.py --lane w12 --branch w12/round-13217 \
      --message-file "$OUT/m.txt" --title-file "$OUT/t.txt" --body-file "$OUT/b.txt" \
      --prep "python3 scripts/prep-13217.py '$REPO'" \
      --from-gate /tmp/gate-13217.json --repo-dir "$REPO"
    ;;
  *)
    echo "usage: land-13217.sh gate|finish [repo]"; exit 2 ;;
esac
