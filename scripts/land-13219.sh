#!/bin/bash
# Round 13219 (w12): the snoozed alarm rings, because the switch is asked as it was when the promise was made.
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
OUT=/tmp/claim-13219
mkdir -p "$OUT"
for pair in msg:m title:t body:b; do
  src=${pair%%:*}; dst=${pair##*:}
  sed 's/__N__/13219/g' "/downloads/claim-13219/$src.txt" > "$OUT/$dst.txt" || exit 1
done
# The prep runs in the gate phase here, and land.py re-runs it inside its lock through --prep, which is how the version
# gets derived from the base the landing actually merges onto. The one rule: never edit the prep between the gate and
# the finish - that is what changed the tree under 13175 first finish, not the re-run itself.
if [ "$PHASE" = gate ]; then
  PLAN=$(python3 scripts/prep-13219.py "$REPO") || { echo "landing: the prep failed"; printf '%s\n' "$PLAN"; exit 1; }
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
    python3 scripts/land.py --lane w12 --branch w12/round-13219 --base "$BASE" \
      --message-file "$OUT/m.txt" --title-file "$OUT/t.txt" --body-file "$OUT/b.txt" \
      --files $FILES --delete "$DEL" --patch scripts/patch-13219.py \
      --test tests/round10717-the-snoozed-alarm-rings-ten-minutes-later.browser.cjs \
      --prep "python3 scripts/prep-13219.py '$REPO'" \
      --gate-only --gate-report /tmp/gate-13219.json --repo-dir "$REPO"
    ;;
  finish)
    # --from-gate takes the branch, the base and the file list from the report, and still needs --prep: the report does
    # not carry the re-apply command, and without it the finish refuses.
    python3 scripts/land.py --lane w12 --branch w12/round-13219 \
      --message-file "$OUT/m.txt" --title-file "$OUT/t.txt" --body-file "$OUT/b.txt" \
      --prep "python3 scripts/prep-13219.py '$REPO'" \
      --from-gate /tmp/gate-13219.json --repo-dir "$REPO"
    ;;
  *)
    echo "usage: land-13219.sh gate|finish [repo]"; exit 2 ;;
esac
