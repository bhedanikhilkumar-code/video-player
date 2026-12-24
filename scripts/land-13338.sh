#!/bin/bash
# Round 13338 (playlists lane) landing: UI round, bundle renamed, old bundle deleted.
# ONE call: prep, gate and finish in a single land.py process, so the base the gate read is the base the merge lands on.
# Main moves every couple of minutes tonight; a gate in one call and a finish in the next loses the window.
set -u
REPO=${1:-${VP_REPO:-/home/sandbox/vp}}
cd "$REPO" || exit 1
export VP_NODE_PATH=${VP_NODE_PATH:-/tmp/gatedeps/node_modules}
export NODE_PATH=${NODE_PATH:-/tmp/gatedeps/node_modules}
export PYTHONDONTWRITEBYTECODE=1
export VP_CALL_BUDGET=${VP_CALL_BUDGET:-400}
export VP_GUARD_SAMPLE=${VP_GUARD_SAMPLE:-6}
export VP_BROWSER_SAMPLE=${VP_BROWSER_SAMPLE:-0}
N=13338
T="tests/round$N-the-playlists-card-offers-the-way-to-name-one.browser.cjs"
PLAN=$(node scripts/prep-$N.cjs "$REPO") || { echo "landing: the prep failed"; exit 1; }
BASE=$(printf '%s\n' "$PLAN" | awk '$1=="base"{print $2}')
FILES=$(printf '%s\n' "$PLAN" | awk '$1=="files"{$1="";sub(/^ /,"");print}')
DELETE=$(printf '%s\n' "$PLAN" | awk '$1=="delete"{print $2}')
echo "landing: base=$BASE delete=$DELETE"
exec python3 scripts/land.py --lane queue --branch "queue/round-$N" --base "$BASE" --no-prep \
  --files $FILES --delete "$DELETE" --patch scripts/patch-$N.py \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --test "$T" --with-load --no-watch
