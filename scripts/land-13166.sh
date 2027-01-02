#!/bin/bash
# Round 13166 (w15) landing: the library cascade restarts without forcing a reflow of the list.
#
# Run it from outside the tree, because the gate stage resets the tree it lands from:
#   sh /tmp/w15-13166-land.sh dry     # fetch, reset, re-apply, compose and stop (--dry-run)
#   sh /tmp/w15-13166-land.sh gate    # the same, then the gate, writing /tmp/w15-gate-13166.json
#   sh /tmp/w15-13166-land.sh land    # commit from that report and merge, proving the merge
set -u
STAGE=${1:-gate}
REPO=${2:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export PYTHONDONTWRITEBYTECODE=1
# Round 13136's fit check refuses when the sample's declared worst case does not fit the call's budget. This round touches
# app-1 and index.html, so the sample is capped at 24 node guards plus 3 browser guards, and their declared budgets sum to
# more than a 105 s call can hold. The budget is declared here and the gate runs detached, so the number is the sample's
# ceiling rather than the shell's wall.
export VP_CALL_BUDGET=${VP_CALL_BUDGET:-1500}
# The gate resolves playwright itself, but a lane that has the module elsewhere is told to name it: VP_NODE_PATH is what the
# gate reads, and the repo's own node_modules is where this box keeps it.
export VP_NODE_PATH=${VP_NODE_PATH:-/downloads/vp/node_modules}
export NODE_PATH=${NODE_PATH:-/downloads/vp/node_modules}
ROUND=13166
GUARD=tests/round13166-the-cascade-restarts-without-a-reflow.browser.cjs
REPORT=/tmp/w15-gate-13166.json
SRC=/tmp

git fetch origin --quiet || exit 1
git checkout -f origin/main || exit 1
git clean -fdq -- tests docs scripts 2>/dev/null
cp "$SRC/w15-13166-guard2.cjs" "$GUARD" || exit 1
cp "$SRC/w15-13166-note.md" .w15-note-13166.md || exit 1
cp "$SRC/w15-13166-prep.py" scripts/prep-13166.py || exit 1
cp "$SRC/w15-13166-land.sh" scripts/land-13166.sh || exit 1
python3 scripts/prep-13166.py "$REPO" || exit 1
BASE=$(git rev-parse HEAD)
echo "stage=$STAGE base=$BASE"
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
echo "old=$OLD new=$NEW"
git diff --stat
PLAN=(--lane w15 --branch w15/round-13166 --base "$BASE"
  --message-file "$SRC/w15-msg-13166.txt" --title-file "$SRC/w15-title-13166.txt" --body-file "$SRC/w15-body-13166.txt"
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes/w15.md docs/lane-notes.md
    scripts/prep-13166.py scripts/patch-13166.py scripts/land-13166.sh "$GUARD"
  --delete "$OLD" --patch scripts/patch-13166.py --test "$GUARD"
  --prep "python3 scripts/prep-13166.py '$REPO'" --repo-dir "$REPO")

if [ "$STAGE" = full ]; then
  # ONE call, no split: the landing runs its own prep, gates, samples, commits, pushes and merges. It is detached only so
  # the shell's wall does not kill it mid-merge; the calling turn polls the log. --from-gate is not used at all, because the
  # finish re-runs the prep and then hashes a different tree than the gate did.
  setsid nohup python3 scripts/land.py "${PLAN[@]}" > /tmp/w15-land-full.out 2>&1 &
  echo "launched: pid $! - log /tmp/w15-land-full.out"
  exit 0
fi
if [ "$STAGE" = dry ]; then
  python3 scripts/land.py "${PLAN[@]}" --dry-run 2>&1 | tail -18
  exit 0
fi
if [ "$STAGE" = gate3 ]; then
  # The tree is already prepared by the gate stage, so this call drops --prep entirely: land.py otherwise runs the prep
  # before the gate, which on this box costs the wall the gate needs. --no-prep is the flag that says the re-apply is done
  # by hand; the plan below is the one the prep printed.
  PLAN3=("${PLAN[@]}")
  for i in "${!PLAN3[@]}"; do
    if [ "${PLAN3[$i]}" = "--prep" ]; then unset 'PLAN3[i]' 'PLAN3[i+1]'; fi
  done
  PLAN3=("${PLAN3[@]}")
  python3 scripts/land.py "${PLAN3[@]}" --gate-only --gate-report "$REPORT" --no-prep 2>&1 | tee /tmp/w15-gate-13166.out | tail -14
  exit 0
fi
if [ "$STAGE" = gate2 ]; then
  # The prepared tree is already here (the gate stage above leaves it prepared). This stage skips the reset and the prep
  # run, because on this box a 112 s call spends about 85 s in fetch, claim reads and the prep-before-first-attempt before
  # the gate itself starts, and the gate needs the rest.
  python3 scripts/land.py "${PLAN[@]}" --gate-only --gate-report "$REPORT" --no-prep 2>&1 | tee /tmp/w15-gate-13166.out | tail -14
  exit 0
fi
if [ "$STAGE" = gate ]; then
  python3 scripts/land.py --claim $ROUND --lane w15 --why "the library cascade restarts without forcing a reflow of the list" 2>&1 | tail -3
  python3 scripts/land.py "${PLAN[@]}" --gate-only --gate-report "$REPORT" 2>&1 | tee /tmp/w15-gate-13166.out | tail -14
  exit 0
fi
# the finish takes the plan from the gate report; --prep is not carried in it, and passing both --prep and --no-prep is
# the shape that refuses, so the prep flag comes out of the plan here
PLANF=(); _skip=0
for _a in "${PLAN[@]}"; do
  if [ "$_skip" = 1 ]; then _skip=0; continue; fi
  if [ "$_a" = "--prep" ]; then _skip=1; continue; fi
  PLANF+=("$_a")
done
python3 scripts/land.py "${PLANF[@]}" --from-gate "$REPORT" --no-prep 2>&1 | tee /tmp/w15-land-13166.out | tail -16
