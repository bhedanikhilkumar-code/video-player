#!/bin/bash
# Round 13770 (w12): no prep writes the version or the ledger row, and the lane note says why.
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
export VP_CALL_BUDGET=${VP_CALL_BUDGET:-400}
export VP_NODE_PATH=${VP_NODE_PATH:-$REPO/node_modules}
export NODE_PATH=${NODE_PATH:-$REPO/node_modules}
OUT=/tmp/claim-13770
mkdir -p "$OUT"
for pair in msg:m title:t body:b; do
  src=${pair%%:*}; dst=${pair##*:}
  sed 's/__N__/13770/g' "/downloads/claim-13770/$src.txt" > "$OUT/$dst.txt" || exit 1
done
if [ "$PHASE" = gate ]; then
  PLAN=$(python3 scripts/prep-13770.py "$REPO") || { echo "landing: the prep failed"; printf '%s\n' "$PLAN"; exit 1; }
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
  gate)
    python3 scripts/land.py --lane w12 --branch w12/round-13770 --base "$BASE" \
      --message-file "$OUT/m.txt" --title-file "$OUT/t.txt" --body-file "$OUT/b.txt" \
      --files $FILES --delete $DEL --patch scripts/patch-13770.py \
      --test tests/round13763-the-fast-merge-verdict-prints-before-the-post-merge-work.test.cjs \
      --prep "python3 scripts/prep-13770.py '$REPO'" \
      --gate-only --gate-report /tmp/gate-13770.json --repo-dir "$REPO"
    ;;
  finish)
    python3 scripts/land.py --lane w12 --branch w12/round-13770 \
      --message-file "$OUT/m.txt" --title-file "$OUT/t.txt" --body-file "$OUT/b.txt" \
      --prep "python3 scripts/prep-13770.py '$REPO'" \
      --test tests/round13763-the-fast-merge-verdict-prints-before-the-post-merge-work.test.cjs \
      --from-gate /tmp/gate-13770.json --repo-dir "$REPO"
    ;;
  *)
    echo "usage: land-13770.sh gate|finish [repo]"; exit 2 ;;
esac
