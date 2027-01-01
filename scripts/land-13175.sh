#!/bin/bash
# Round 13175 (w12): five labels that stayed English on a Hindi or Gujarati phone, applied on every language pass.
set -u
PHASE=${1:-gate}
REPO=${2:-${VP_REPO:-/home/sandbox/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
# The launch line's ceiling ("up to N s at the budgets they declare") is the SUM of each guard's own declared budget,
# not the wall time - measured tonight: 24 guards with 720 s declared ran all 25 in 97 s under the parallel runner. So a
# refusal that the sample does not fit is answered with a bigger budget, never with a skipped sample and never with
# --no-guards. 3000 s covers a declared sum well past anything this round's file list has produced.
if [ "$PHASE" = finish ]; then export VP_CALL_BUDGET=${VP_CALL_BUDGET:-3000}; else export VP_CALL_BUDGET=${VP_CALL_BUDGET:-600}; fi
# The gate loads playwright itself; the repo's own node_modules is where it lives on this box, and land.py resolves
# it there, but a lane that keeps its deps elsewhere has to say so or the gate aborts "playwright is not loadable".
export VP_NODE_PATH=${VP_NODE_PATH:-$REPO/node_modules}
OUT=/tmp/claim-13175
mkdir -p "$OUT"
for pair in msg:m title:t body:b; do
  src=${pair%%:*}; dst=${pair##*:}
  sed 's/__N__/13175/g' "/downloads/claim-13175/$src.txt" > "$OUT/$dst.txt" || exit 1
done
# The prep runs in the GATE phase only. The finish must not touch the tree before land.py does: --from-gate compares the
# tree hash with the one the gate approved, and a prep re-run here changes it (measured at 02:26 - the gate saw 19571e037f1b
# and the finish's own prep made it f6caf7dbb1a0, so the finish refused). land.py re-applies through --prep under its lock.
if [ "$PHASE" = gate ]; then
  PLAN=$(python3 scripts/prep-13175.py "$REPO") || { echo "landing: the prep failed"; printf '%s\n' "$PLAN"; exit 1; }
  printf '%s\n' "$PLAN"
  BASE=$(printf '%s\n' "$PLAN" | awk '$1=="base"{print $2}')
  FILES=$(printf '%s\n' "$PLAN" | awk '$1=="files"{$1="";sub(/^ /,"");print}')
  DEL=$(printf '%s\n' "$PLAN" | awk '$1=="delete"{print $2}')
  echo "landing: phase=gate base=$BASE deleting=$DEL"
else
  echo "landing: phase=finish - the tree is left exactly as the gate approved it"
fi

# Two-phase foreground, because a detached child does not reliably survive the call that launched it (w6's setsid died
# after the ledger row at 00:55; w17's lived at 21:35). Phase 1 gates and writes the report; phase 2 finishes from it.
case "$PHASE" in
  gate)
    python3 scripts/land.py --lane w12 --branch w12/round-13175 --base "$BASE" \
      --message-file "$OUT/m.txt" --title-file "$OUT/t.txt" --body-file "$OUT/b.txt" \
      --files $FILES --delete "$DEL" --patch scripts/patch-13175.py \
      --test tests/round13175-five-labels-never-translated.browser.cjs \
      --prep "python3 scripts/prep-13175.py '$REPO'" \
      --gate-only --gate-report /tmp/gate-13175.json --repo-dir "$REPO"
    ;;
  finish)
    # --from-gate takes the branch, the base and the file list from the report, and still needs --prep: the report does
    # not carry the re-apply command, and without it the finish refuses.
    python3 scripts/land.py --lane w12 --branch w12/round-13175 \
      --message-file "$OUT/m.txt" --title-file "$OUT/t.txt" --body-file "$OUT/b.txt" \
      --prep "python3 scripts/prep-13175.py '$REPO'" \
      --from-gate /tmp/gate-13175.json --repo-dir "$REPO"
    ;;
  *)
    echo "usage: land-13175.sh gate|finish [repo]"; exit 2 ;;
esac
