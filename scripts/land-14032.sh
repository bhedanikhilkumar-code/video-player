#!/bin/bash
# Round 14032 (w12): a rename on a row deleted in another tab says so.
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
# The guard sample and the page load run under the shared node_modules and the test tools beside them; a landing that
# cannot find playwright reports it as "the tree does not load cleanly" with nothing but a Node version, which is not
# evidence about the page. w4 owns the fix in land.py; this is the workaround until then.
OUT=/tmp/claim-14032
mkdir -p "$OUT"
for pair in msg:m title:t body:b; do
  src=${pair%%:*}; dst=${pair##*:}
  sed 's/__N__/14032/g' "/downloads/claim-14032/$src.txt" > "$OUT/$dst.txt" || exit 1
done
if [ "$PHASE" = gate ]; then
  PLAN=$(python3 scripts/prep-14032.py "$REPO") || { echo "landing: the prep failed"; printf '%s\n' "$PLAN"; exit 1; }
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
    python3 scripts/land.py --lane w12 --branch w12/round-14032 --base "$BASE" \
      --message-file "$OUT/m.txt" --title-file "$OUT/t.txt" --body-file "$OUT/b.txt" \
      --files $FILES --delete $DEL --patch scripts/patch-14032.py \
      --test tests/round14032-the-rename-prompt-says-the-row-was-removed.test.cjs tests/round14032-a-rename-on-a-row-deleted-elsewhere-says-so.browser.cjs \
      --prep "python3 scripts/prep-14032.py '$REPO'" \
      --gate-only --gate-report /tmp/gate-14032.json --repo-dir "$REPO"
    ;;
  finish)
    python3 scripts/land.py --lane w12 --branch w12/round-14032 \
      --message-file "$OUT/m.txt" --title-file "$OUT/t.txt" --body-file "$OUT/b.txt" \
      --prep "python3 scripts/prep-14032.py '$REPO'" \
      --test tests/round14032-the-rename-prompt-says-the-row-was-removed.test.cjs tests/round14032-a-rename-on-a-row-deleted-elsewhere-says-so.browser.cjs \
      --from-gate /tmp/gate-14032.json --repo-dir "$REPO"
    ;;
  *)
    echo "usage: land-14032.sh gate|finish [repo]"; exit 2 ;;
esac
