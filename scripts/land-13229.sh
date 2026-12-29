#!/bin/bash
# Round 13229 (w12): the break timer's storage key stops reading like a secret.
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
OUT=/tmp/claim-13229
mkdir -p "$OUT"
for pair in msg:m title:t body:b; do
  src=${pair%%:*}; dst=${pair##*:}
  sed 's/__N__/13229/g' "/downloads/claim-13229/$src.txt" > "$OUT/$dst.txt" || exit 1
done
# The prep runs in the gate phase here, and land.py re-runs it inside its lock through --prep, which is how the version
# gets derived from the base the landing actually merges onto. Never edit the prep between the gate and the finish.
if [ "$PHASE" = gate ]; then
  PLAN=$(python3 scripts/prep-13229.py "$REPO") || { echo "landing: the prep failed"; printf '%s\n' "$PLAN"; exit 1; }
  printf '%s\n' "$PLAN"
  BASE=$(printf '%s\n' "$PLAN" | awk '$1=="base"{print $2}')
  FILES=$(printf '%s\n' "$PLAN" | awk '$1=="files"{$1="";sub(/^ /,"");print}')
  echo "landing: phase=gate base=$BASE (this round deletes nothing)"
else
  echo "landing: phase=finish - the tree is left exactly as the gate approved it"
fi
case "$PHASE" in
  gate)
    python3 scripts/land.py --lane w12 --branch w12/round-13229 --base "$BASE" \
      --message-file "$OUT/m.txt" --title-file "$OUT/t.txt" --body-file "$OUT/b.txt" \
      --files $FILES --patch scripts/patch-13229.py \
      --test tests/round10757-the-break-keeps-its-clock-across-a-reload.browser.cjs \
      --prep "python3 scripts/prep-13229.py '$REPO'" \
      --gate-only --gate-report /tmp/gate-13229.json --repo-dir "$REPO"
    ;;
  finish)
    python3 scripts/land.py --lane w12 --branch w12/round-13229 \
      --message-file "$OUT/m.txt" --title-file "$OUT/t.txt" --body-file "$OUT/b.txt" \
      --prep "python3 scripts/prep-13229.py '$REPO'" \
      --from-gate /tmp/gate-13229.json --repo-dir "$REPO"
    ;;
  *)
    echo "usage: land-13229.sh gate|finish [repo]"; exit 2 ;;
esac
