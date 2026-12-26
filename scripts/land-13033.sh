#!/bin/bash
# Round 13033 (w11): the workbench asks before the reader drops a typed edit.
#
# Two calls, because the gate does not fit inside one 120 s shell alongside the merge: `sh scripts/land-13033.sh gate` then
# `sh scripts/land-13033.sh finish`. Output goes to a file, never through a pipe (a piped landing outlives land.py and leaves
# the lock behind).
#
# Desk rule (18:34): a stale ADD is as bad as a stale delete, so neither list is typed here. The gate call takes --files and
# --delete from the plan the prep just printed on this tree, and the finish call takes them from the gate report, which is the
# plan the base that was really there produced.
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

TESTF=tests/round13033-the-workbench-asks-before-the-reader-drops-a-typed-edit.browser.cjs

# Window arithmetic in local time only: the scheduler fires this at 19:12 IST and the desk window opens at 19:15, so the minute
# is read from `date +%M` on this clock, never derived from an epoch (an epoch minute is UTC, which is 30 minutes wrong here).
TARGET=$(date -d "$(date +%Y-%m-%d) 19:15:00" +%H:%M:%S 2>/dev/null || echo '19:15:00')
echo "window: target $TARGET local, start $(date +%Y-%m-%d\ %H:%M:%S) local"

if [ "$MODE" = gate ]; then
  node scripts/prep-13033.cjs "$REPO" > /tmp/prep13033.log 2>&1 || { echo "prep failed:"; tail -20 /tmp/prep13033.log; exit 1; }
  tail -4 /tmp/prep13033.log
  BASE=$(awk '$1=="base"{print $2; exit}' /tmp/prep13033.log)
  PLANFILES=$(awk '$1=="files"{$1=""; sub(/^ /,""); print; exit}' /tmp/prep13033.log)
  PLANDEL=$(awk '$1=="delete"{$1=""; sub(/^ /,""); print; exit}' /tmp/prep13033.log)
  BASEDEL=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
  if [ -n "$PLANDEL" ] && [ "$PLANDEL" != "$BASEDEL" ]; then
    echo "refusing: the prep plans to delete $PLANDEL but HEAD names $BASEDEL"; exit 1
  fi
  if [ -z "$PLANFILES" ]; then echo "refusing: the prep printed no files line"; exit 1; fi
  echo "plan: base=$BASE delete=${PLANDEL:-none} (HEAD names ${BASEDEL:-none})"
  echo "plan files: $PLANFILES"
  python3 scripts/land.py --lane w11 --branch w11/round-13033 --base "$BASE" --repo-dir "$REPO" \
    --message-file /tmp/msg13033 --title-file /tmp/title13033 --body-file /tmp/body13033 \
    --files $PLANFILES --delete $PLANDEL --patch scripts/patch-13033.py --test "$TESTF" \
    --prep "node scripts/prep-13033.cjs '$REPO'" --no-watch --with-load --contends \
    --gate-only --gate-report /tmp/gate13033.json > /tmp/gate13033.out 2>&1
  STATUS=$?
  tail -18 /tmp/gate13033.out
  echo "gate exit: $STATUS"
  exit $STATUS
fi

python3 scripts/land.py --lane w11 --branch w11/round-13033 --repo-dir "$REPO" \
  --message-file /tmp/msg13033 --title-file /tmp/title13033 --body-file /tmp/body13033 \
  --patch scripts/patch-13033.py --test "$TESTF" \
  --prep "node scripts/prep-13033.cjs '$REPO'" --no-watch --with-load --contends \
  --from-gate /tmp/gate13033.json > /tmp/land13033.out 2>&1
STATUS=$?
tail -16 /tmp/land13033.out
echo "land.py exit: $STATUS"
LOCK=$(git ls-remote origin refs/locks/land 2>/dev/null | cut -f1)
if [ -n "${LOCK:-}" ]; then
  echo "lock still held: $LOCK"
  git fetch -q origin "$LOCK" 2>/dev/null && git cat-file -p "$LOCK" 2>/dev/null | head -5
else
  echo "no landing lock held"
fi
exit $STATUS
