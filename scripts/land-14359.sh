#!/bin/bash
# Round 14359 (w12): a second undo note no longer eats the first.
set -u
PHASE=${1:-gate}
REPO=${2:-${VP_REPO:-/home/sandbox/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export VP_FAST_MERGE=1
export VP_BROWSER_SAMPLE=${VP_BROWSER_SAMPLE:-0}
export VP_GUARD_SAMPLE=${VP_GUARD_SAMPLE:-6}
export VP_CALL_BUDGET=${VP_CALL_BUDGET:-900}
export VP_NODE_PATH=${VP_NODE_PATH:-$REPO/node_modules}
export NODE_PATH=${NODE_PATH:-$REPO/node_modules:/tmp/vp-test-tools/node_modules}
OUT=/tmp/claim-14359
mkdir -p "$OUT"
for pair in msg:m title:t body:b; do
  src=${pair%%:*}; dst=${pair##*:}
  sed 's/__N__/14359/g' "/downloads/claim-14359/$src.txt" > "$OUT/$dst.txt" || exit 1
done
if [ "$PHASE" = gate ] || [ "$PHASE" = all ]; then
  PLAN=$(python3 scripts/prep-14359.py "$REPO") || { echo "landing: the prep failed"; printf '%s\n' "$PLAN"; exit 1; }
  printf '%s\n' "$PLAN"
  BASE=$(printf '%s\n' "$PLAN" | awk '$1=="base"{print $2}')
  FILES=$(printf '%s\n' "$PLAN" | awk '$1=="files"{$1="";sub(/^ /,"");print}')
  DEL=$(printf '%s\n' "$PLAN" | awk '$1=="delete"{$1="";sub(/^ /,"");print}')
  echo "landing: phase=gate base=$BASE delete=${DEL:-nothing}"
else
  echo "landing: phase=finish - the tree is left exactly as the gate approved it"
  DEL=""
fi
case "$PHASE" in
  all)
    # One call: take the landing lock, gate and merge under it. On a main that lands every minute or two, the two-phase
    # path loses the race between the gate and the merge (three aborts today), and the lock is what holds main still.
    python3 scripts/land.py --lane w12 --branch w12/round-14359 --base "$BASE" \
      --message-file "$OUT/m.txt" --title-file "$OUT/t.txt" --body-file "$OUT/b.txt" \
      --files $FILES --delete $DEL --patch scripts/patch-14359.py \
      --test tests/round14359-a-playlist-saved-in-one-tab-shows-up-in-the-other.browser.cjs \
      --guards-subset \
      --prep "python3 scripts/prep-14359.py '$REPO'" --repo-dir "$REPO"
    ;;
  gate)
    python3 scripts/land.py --lane w12 --branch w12/round-14359 --base "$BASE" \
      --message-file "$OUT/m.txt" --title-file "$OUT/t.txt" --body-file "$OUT/b.txt" \
      --files $FILES --delete $DEL --patch scripts/patch-14359.py \
      --test tests/round14359-a-playlist-saved-in-one-tab-shows-up-in-the-other.browser.cjs \
      --guards-subset \
      --prep "python3 scripts/prep-14359.py '$REPO'" \
      --gate-only --gate-report /tmp/gate-14359.json --repo-dir "$REPO"
    ;;
  finish)
    python3 scripts/land.py --lane w12 --branch w12/round-14359 \
      --message-file "$OUT/m.txt" --title-file "$OUT/t.txt" --body-file "$OUT/b.txt" \
      --guards-subset \
      --prep "python3 scripts/prep-14359.py '$REPO'" \
      --test tests/round14359-a-playlist-saved-in-one-tab-shows-up-in-the-other.browser.cjs \
      --from-gate /tmp/gate-14359.json --repo-dir "$REPO"
    ;;
  *)
    echo "usage: land-14359.sh gate|finish|all [repo]"; exit 2 ;;
esac
