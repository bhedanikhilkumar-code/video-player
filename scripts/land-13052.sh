#!/bin/bash
# Round 13052 (w11): the sleep pill's controls sit by the player's in the tab order.
#
# Two calls: `sh scripts/land-13052.sh gate` then `... finish`. Output to a file, never piped.
# Neither list is typed here: the gate call takes --files/--delete from the plan the prep just printed on this tree, and the
# finish call takes them from the gate report.
set -u
MODE=${1:-gate}
REPO=${2:-${VP_REPO:-/tmp/vp}}
cd "$REPO" || exit 1
export VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
if [ -z "${VP_NODE_PATH:-}" ]; then
  for d in "$REPO/node_modules" "$HOME/node_modules" /tmp/pw/node_modules /tmp/vp-test-tools/node_modules /tmp/*/node_modules; do
    if [ -d "$d/playwright" ]; then export VP_NODE_PATH="$d"; break; fi
  done
fi
echo "node modules: ${VP_NODE_PATH:-none found, land.py will search its own list}"
TARGET=$(date -d "$(date +%Y-%m-%d) 21:45:00" +%H:%M:%S 2>/dev/null || echo '21:45:00')
echo "window: target $TARGET local, start $(date +%Y-%m-%d\ %H:%M:%S) local"
TESTF=tests/round13052-the-sleep-pills-controls-sit-by-the-players.browser.cjs

if [ "$MODE" = gate ]; then
  node scripts/prep-13052.cjs "$REPO" > /tmp/prep13052.log 2>&1 || { echo "prep failed:"; tail -20 /tmp/prep13052.log; exit 1; }
  tail -4 /tmp/prep13052.log
  BASE=$(awk '$1=="base"{print $2; exit}' /tmp/prep13052.log)
  PLANFILES=$(awk '$1=="files"{$1=""; sub(/^ /,""); print; exit}' /tmp/prep13052.log)
  PLANDEL=$(awk '$1=="delete"{$1=""; sub(/^ /,""); print; exit}' /tmp/prep13052.log)
  BASEDEL=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
  PLANDEL1=$(echo "$PLANDEL" | tr ' ' '\n' | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
  if [ -n "$PLANDEL1" ] && [ "$PLANDEL1" != "$BASEDEL" ]; then
    echo "refusing: the prep plans to delete $PLANDEL1 but HEAD names $BASEDEL"; exit 1
  fi
  [ -z "$PLANFILES" ] && { echo "refusing: the prep printed no files line"; exit 1; }
  echo "plan: base=$BASE delete=${PLANDEL:-none} (HEAD names ${BASEDEL:-none})"
  python3 scripts/land.py --lane w11 --branch w11/round-13052 --base "$BASE" --repo-dir "$REPO" \
    --message-file /tmp/msg13052 --title-file /tmp/title13052 --body-file /tmp/body13052 \
    --files $PLANFILES ${PLANDEL:+--delete $PLANDEL} --patch scripts/patch-13052.py --test "$TESTF" \
    --prep "node scripts/prep-13052.cjs '$REPO'" --no-watch --with-load --contends \
    --gate-only --gate-report /tmp/gate13052.json > /tmp/gate13052.out 2>&1
  STATUS=$?
  tail -14 /tmp/gate13052.out
  echo "gate exit: $STATUS"
  exit $STATUS
fi

python3 scripts/land.py --lane w11 --branch w11/round-13052 --repo-dir "$REPO" \
  --message-file /tmp/msg13052 --title-file /tmp/title13052 --body-file /tmp/body13052 \
  --patch scripts/patch-13052.py --test "$TESTF" \
  --prep "node scripts/prep-13052.cjs '$REPO'" --no-watch --with-load --contends \
  --from-gate /tmp/gate13052.json > /tmp/land13052.out 2>&1
STATUS=$?
tail -16 /tmp/land13052.out
echo "land.py exit: $STATUS"
LOCK=$(git ls-remote origin refs/locks/land 2>/dev/null | cut -f1)
if [ -n "${LOCK:-}" ]; then echo "lock still held: $LOCK"; fi
exit $STATUS
