#!/bin/bash
# Round 13043 (w2, desk) landing: the tooling guards declare their own budget. Output to a file, never through tee.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=300 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

if [ -z "${VP_NODE_PATH:-}" ]; then
  for d in "$REPO/node_modules" "$HOME/node_modules" /tmp/pw/node_modules /downloads/pw/node_modules /tmp/*/node_modules; do
    if [ -d "$d/playwright" ]; then export VP_NODE_PATH="$d"; break; fi
  done
fi
echo "node modules: ${VP_NODE_PATH:-none found, land.py will search its own list}"

node /tmp/prep-13043.cjs "$REPO" > /tmp/prep13043.log 2>&1 || { tail -20 /tmp/prep13043.log; exit 1; }
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE (no bundle rename in this round)"

printf '%s\n' 'Round 13043 (w2, desk): the tooling guards declare their own budget' > /tmp/msg13043
cp /tmp/msg13043 /tmp/title13043
cat > /tmp/body13043 <<'BODY'
Desk round, no user-facing change.

13037 gave the two tooling guards' child (scripts/land.py) a 300 s call budget. Neither guard declared a budget for ITSELF, so the
sweep judged them at its default - and round8545's probe measures 52.98 s alone and goes over 60 s inside a 47-guard sweep. The
sweep's two failures were therefore the guard's own budget, not the change that touched scripts/land.py.

Both files now carry a declaration in the leading comment block, where the sweep reads it:

    // GUARD-BUDGET: 180 s - this guard spawns scripts/land.py, and that probe measured 52.98 s alone and goes over 60 s ...

180 is the measurement plus margin for a 47-guard sweep, not a round number: more than three times the alone-figure, with room
for the sweep's own parallel load.

Guard: tests/round13043-the-guards-declare-their-own-budget.test.cjs - reads both files with the sweep's own pattern, requires
each to declare one, requires at least 180 s, and requires more than twice the 52.98 s measurement so a later edit cannot shave it
back to the wall that failed. Red on the base on "round8545 declares no GUARD-BUDGET", green with the declarations.

Lane note: docs/lane-notes/w2.md.
BODY

python3 scripts/land.py --lane w2 --branch w2/round-13043 --base "$BASE" --with-load --no-watch --contends \
  --message-file /tmp/msg13043 --title-file /tmp/title13043 --body-file /tmp/body13043 \
  --files tests/round8545-a-resumed-landing-also-runs-mains-tooling.test.cjs \
    tests/round8934-a-stack-lands-two-rounds-with-one-gate.test.cjs \
    tests/round13043-the-guards-declare-their-own-budget.test.cjs docs/lane-notes/w2.md \
    scripts/land-13043.sh scripts/patch-13043.py \
  --patch scripts/patch-13043.py \
  --test tests/round13043-the-guards-declare-their-own-budget.test.cjs \
  --prep "node /tmp/prep-13043.cjs '$REPO'" --repo-dir "$REPO" > /tmp/land13043.log 2>&1
STATUS=$?
tail -16 /tmp/land13043.log
GATEOK=$(grep -c '^land: gate OK' /tmp/land13043.log 2>/dev/null || true)
TESTRAN=$(grep -c 'test file(s) ran:' /tmp/land13043.log 2>/dev/null || true)
if [ "${GATEOK:-0}" -lt 1 ] || [ "${TESTRAN:-0}" -lt 1 ]; then
  echo "NOT VERIFIED: the gate and the round test did not both run (gate OK lines: ${GATEOK:-0}, test summaries: ${TESTRAN:-0})."
  echo "Read /tmp/land13043.log before you report this round as landed and verified."
  STATUS=2
fi
echo "land.py exit: $STATUS"
LOCK=$(git ls-remote origin refs/locks/land 2>/dev/null | cut -f1)
if [ -n "${LOCK:-}" ]; then
  echo "lock still held: $LOCK"
  git fetch -q origin "$LOCK" 2>/dev/null && git cat-file -p "$LOCK" 2>/dev/null | head -5
else
  echo "no landing lock held"
fi
exit $STATUS
