#!/bin/bash
# Round 13037 (w2, desk) landing: the tooling guards budget for the gate they run. Output to a file, never through tee.
# 300, not 105: the gate measured 100 s on a loaded box tonight, and a budget that cannot fit the gate is a landing with no
# verification.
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

node scripts/prep-13037.cjs "$REPO" > /tmp/prep13037.log 2>&1 || { tail -20 /tmp/prep13037.log; exit 1; }
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE (no bundle rename in this round)"

printf '%s\n' 'Round 13037 (w2, desk): the tooling guards budget for the gate they run' > /tmp/msg13037
cp /tmp/msg13037 /tmp/title13037
cat > /tmp/body13037 <<'BODY'
Desk round, no user-facing change.

round8545 and round8934 both spawn scripts/land.py, and neither named VP_CALL_BUDGET - so each inherited land.py's own default of
105 s. Tonight's numbers make that a defect rather than a preference: a prepared-tree gate on a loaded 1-CPU box measured 100 s
on its own, and round8545 measured 52.98 s alone, which is exactly what made its 60 s spawnSync wall look sufficient. Under the
sweep either guard can die of the budget or of the wall rather than of the thing it tests, and any round that touches
scripts/land.py then fails the sweep for a reason that has nothing to do with its change.

The repair names the budget in both files (VP_CALL_BUDGET = '300', the floor every land script carries) and lifts 8545's
spawnSync wall to 180000 ms, so the parent outlives the child's own budget instead of killing it early.

Evidence that the budget was the mechanism, measured rather than argued: run as shipped, round8934's probe printed land.py's own
floor line - "this call allows 105 s. A round of this shape has a floor of about 121 s of work (1 prep + 120 wall) plus up to
30 s waiting for the lock ... Give the shell more time or raise VP_CALL_BUDGET." With the change in the same tree, that line is
gone.

Guard: tests/round13037-the-tooling-guards-budget-for-the-gate.test.cjs - reads both files, requires each to name
VP_CALL_BUDGET at 300 or above in the env it hands land.py, and requires 8545's spawnSync wall to be at least 180000 ms. Red on
the base on "round8545 spawns land.py without naming VP_CALL_BUDGET", green with the repair.

Lane note: docs/lane-notes/w2.md.
BODY

python3 scripts/land.py --lane w2 --branch w2/round-13037 --base "$BASE" --with-load --no-watch --contends \
  --message-file /tmp/msg13037 --title-file /tmp/title13037 --body-file /tmp/body13037 \
  --files tests/round8545-a-resumed-landing-also-runs-mains-tooling.test.cjs \
    tests/round8934-a-stack-lands-two-rounds-with-one-gate.test.cjs \
    tests/round13037-the-tooling-guards-budget-for-the-gate.test.cjs docs/lane-notes/w2.md \
    scripts/land-13037.sh scripts/patch-13037.py \
  --patch scripts/patch-13037.py \
  --test tests/round13037-the-tooling-guards-budget-for-the-gate.test.cjs \
  --prep "node scripts/prep-13037.cjs '$REPO'" --repo-dir "$REPO" > /tmp/land13037.log 2>&1
STATUS=$?
tail -16 /tmp/land13037.log
GATEOK=$(grep -c '^land: gate OK' /tmp/land13037.log 2>/dev/null || true)
TESTRAN=$(grep -c 'test file(s) ran:' /tmp/land13037.log 2>/dev/null || true)
if [ "${GATEOK:-0}" -lt 1 ] || [ "${TESTRAN:-0}" -lt 1 ]; then
  echo "NOT VERIFIED: the gate and the round test did not both run (gate OK lines: ${GATEOK:-0}, test summaries: ${TESTRAN:-0})."
  echo "Read /tmp/land13037.log before you report this round as landed and verified."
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
