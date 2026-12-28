#!/bin/bash
# Round 13329 (w12): the merged tip is re-tested only when the merge changed the tree.
set -u
PHASE=${1:-gate}
REPO=${2:-${VP_REPO:-/home/sandbox/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
# Round 13329/w12 note from main: the landing re-execs into origin/main's land.py, so it cannot pass --tooling
# until this round is on main; the prep is what makes the round tooling (no package.json, no version).
# Also from main: a finish samples guards, and one browser guard on main (round10776) exceeds its own
# GUARD-BUDGET and aborts a finish with BUDGET FAILURE. The caps below are the ones main measured to fit one call.
export VP_BROWSER_SAMPLE=${VP_BROWSER_SAMPLE:-0}
export VP_GUARD_SAMPLE=${VP_GUARD_SAMPLE:-6}
export VP_CALL_BUDGET=${VP_CALL_BUDGET:-400}
export VP_NODE_PATH=${VP_NODE_PATH:-$REPO/node_modules}
# land.py re-applies the round inside the lock and runs the round test before it resolves the node path.
export NODE_PATH=${NODE_PATH:-$REPO/node_modules}
OUT=/tmp/claim-13329
mkdir -p "$OUT"
for pair in msg:m title:t body:b; do
  src=${pair%%:*}; dst=${pair##*:}
  sed 's/__N__/13329/g' "/downloads/claim-13329/$src.txt" > "$OUT/$dst.txt" || exit 1
done
# The prep runs in the gate phase here, and land.py re-runs it inside its lock through --prep, which is how the version
# gets derived from the base the landing actually merges onto. Never edit the prep between the gate and the finish.
if [ "$PHASE" = gate ]; then
  PLAN=$(python3 scripts/prep-13329.py "$REPO") || { echo "landing: the prep failed"; printf '%s\n' "$PLAN"; exit 1; }
  printf '%s\n' "$PLAN"
  BASE=$(printf '%s\n' "$PLAN" | awk '$1=="base"{print $2}')
  FILES=$(printf '%s\n' "$PLAN" | awk '$1=="files"{$1="";sub(/^ /,"");print}')
  echo "landing: phase=gate base=$BASE (this round deletes nothing)"
else
  echo "landing: phase=finish - the tree is left exactly as the gate approved it"
fi
case "$PHASE" in
  gate)
    python3 scripts/land.py --lane w12 --branch w12/round-13329 --base "$BASE" \
      --message-file "$OUT/m.txt" --title-file "$OUT/t.txt" --body-file "$OUT/b.txt" \
      --files $FILES --patch scripts/patch-13329.py \
      --test tests/round13329-the-merged-tip-is-re-tested-only-when-its-tree-changed.test.cjs \
      --test tests/round13292-the-version-must-be-one-step-above-the-base.test.cjs \
      --test tests/round13292-a-taken-tag-is-a-caveat-not-a-failure.test.cjs \
      --prep "python3 scripts/prep-13329.py '$REPO'" \
      --gate-only --gate-report /tmp/gate-13329.json --repo-dir "$REPO"
    ;;
  finish)
    python3 scripts/land.py --lane w12 --branch w12/round-13329 \
      --message-file "$OUT/m.txt" --title-file "$OUT/t.txt" --body-file "$OUT/b.txt" \
      --prep "python3 scripts/prep-13329.py '$REPO'" \
      --from-gate /tmp/gate-13329.json --repo-dir "$REPO"
    ;;
  *)
    echo "usage: land-13329.sh gate|finish [repo]"; exit 2 ;;
esac
