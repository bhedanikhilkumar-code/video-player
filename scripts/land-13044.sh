#!/bin/bash
# Round 13044 (w4) landing: the stack guard asks the code, not the box. Output to a file, never through tee.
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

node /tmp/prep-13044.cjs "$REPO" > /tmp/prep13044.log 2>&1 || { tail -20 /tmp/prep13044.log; exit 1; }
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE"

printf '%s\n' 'Round 13044 (w4): the stack guard asks the code, not the box' > /tmp/msg13044
cp /tmp/msg13044 /tmp/title13044
cat > /tmp/body13044 <<'BODY'
Desk round, no user-facing change.

round8934 was red on main for two of its own checks, and neither was the budget this desk fixed in 13043. Both are the same
mistake in two places: the check asked the machine instead of asking the code.

"two rounds may share a file when each carries its own prep" drove a whole landing and accepted whichever refusal happened to
fire. In a clean tree none of them fired; on a box with no vault token it died in claim_check before reaching one; with a token
the base-behind check fired because origin/main had moved four commits past the tree's HEAD. Its verdict was a reading of the
box. The property lives in two functions - shared_round_files names the file two rounds share, and check_round_blobs refuses
that stack only when the finish has no bytes to attribute - so the check now asks them, with the refusal's own sentence
asserted.

"the commits stack on each other rather than collapsing into one" pinned `for path, blob in args.round_blobs[n]`, the inline
loop round 12829 moved into round_steps_from. The property is intact and now asked of the helper: a round whose file changed on
disk after its prep still commits the bytes its prep produced, and the disk is read only when there are no snapshots at all -
the --from-gate path, safe because that finish has recomputed the tree hash and check_round_blobs has refused the one case a
tree hash cannot attribute.

Both checks run land.py's functions through one python harness in a temp dir, so neither needs a token, a git identity or a
particular origin/main.

Guard: tests/round13044-the-stack-guard-reads-the-code-that-is-there.test.cjs - requires the dead line to be gone, requires the
two checks to ask the functions, then runs round8934 itself and requires it to pass, so the repair is proved by the guard it
repairs.

Lane note: docs/lane-notes/w4.md.
BODY

python3 scripts/land.py --lane w4 --branch w4/round-13044 --base "$BASE" --with-load --no-watch --contends \
  --message-file /tmp/msg13044 --title-file /tmp/title13044 --body-file /tmp/body13044 \
  --files tests/round8934-a-stack-lands-two-rounds-with-one-gate.test.cjs \
    tests/round13044-the-stack-guard-reads-the-code-that-is-there.test.cjs docs/lane-notes/w4.md \
    scripts/land-13044.sh scripts/patch-13044.py \
  --patch scripts/patch-13044.py \
  --test tests/round13044-the-stack-guard-reads-the-code-that-is-there.test.cjs \
  --prep "node /tmp/prep-13044.cjs '$REPO'" --repo-dir "$REPO" > /tmp/land13044.log 2>&1
STATUS=$?
tail -16 /tmp/land13044.log
GATEOK=$(grep -c '^land: gate OK' /tmp/land13044.log 2>/dev/null || true)
TESTRAN=$(grep -c 'test file(s) ran:' /tmp/land13044.log 2>/dev/null || true)
if [ "${GATEOK:-0}" -lt 1 ] || [ "${TESTRAN:-0}" -lt 1 ]; then
  echo "NOT VERIFIED: the gate and the round test did not both run (gate OK lines: ${GATEOK:-0}, test summaries: ${TESTRAN:-0})."
  echo "Read /tmp/land13044.log before you report this round as landed and verified."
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
