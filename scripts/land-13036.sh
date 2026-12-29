#!/bin/bash
# Round 13036 (w2, desk) landing: the ledger check matches a real declaration. The fix is inside land.py, so this script runs
# the prep BY HAND first (a --prep would run after land.py has already loaded the broken function), then lands from the patched
# tree with --no-prep. Output to a file, never through tee.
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

# 1. the prep, by hand, before land.py is loaded: this is the one round whose fix is inside land.py itself.
node /tmp/prep-13036.cjs "$REPO" > /tmp/prep13036.log 2>&1 || { tail -20 /tmp/prep13036.log; exit 1; }
tail -4 /tmp/prep13036.log
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE (no bundle rename in this round)"

printf '%s\n' 'Round 13036 (w2, desk): the ledger check matches a real declaration' > /tmp/msg13036
cp /tmp/msg13036 /tmp/title13036
cat > /tmp/body13036 <<'BODY'
Desk round, no user-facing change.

13032 added declares_ledger(module) so a module that lost rounds/NUMBERS.md's declaration is named instead of being reported by
the gate as an unauthored row. Its pattern was written r'^(?:BASEFILE|WHOLEFILE)_\\d+ = "%s ' - a double backslash inside a raw
string, so the regex asks for a literal backslash followed by "d" and can never match a line mkpatch writes.
declare_ledger_in_module, twenty lines up, uses \d+ and works, which is why land.py printed "now declares rounds/NUMBERS.md" and
then aborted on the very next check. It is called from _keep_ledger_row, both after --prep and after --reapply, so no landing
path avoided it: every lane on main was blocked from 19:12 until this landed.

One character, and the guard that would have caught it: tests/round13036-the-ledger-check-matches-a-real-module.test.cjs gives
the predicate a real module in both directions - BASEFILE_n and WHOLEFILE_n for rounds/NUMBERS.md (True), only the BASEFILE line
(True), a module declaring a different file (False), a missing path (False). A pattern that cannot match a real line is red by
name rather than green because it was never asked.

Landing shape: the prep is run by hand on the clean worktree first, and land.py then runs from that tree with --no-prep and
VP_LAND_REEXEC=1, which stops it re-exec'ing into main's still-broken copy. Everything after that is the normal landing: the
gate on the patched tree, the commit, the pull request and the merge.

Lane note: docs/lane-notes/w2.md.
BODY

python3 scripts/land.py --lane w2 --branch w2/round-13036 --base "$BASE" --with-load --no-watch --contends --no-prep \
  --message-file /tmp/msg13036 --title-file /tmp/title13036 --body-file /tmp/body13036 \
  --files scripts/land.py docs/lane-notes/w2.md scripts/land-13036.sh scripts/patch-13036.py \
    tests/round13036-the-ledger-check-matches-a-real-module.test.cjs \
  --patch scripts/patch-13036.py \
  --test tests/round13036-the-ledger-check-matches-a-real-module.test.cjs \
  --repo-dir "$REPO" > /tmp/land13036.log 2>&1
STATUS=$?
tail -16 /tmp/land13036.log
GATEOK=$(grep -c '^land: gate OK' /tmp/land13036.log 2>/dev/null || true)
TESTRAN=$(grep -c 'test file(s) ran:' /tmp/land13036.log 2>/dev/null || true)
if [ "${GATEOK:-0}" -lt 1 ] || [ "${TESTRAN:-0}" -lt 1 ]; then
  echo "NOT VERIFIED: the gate and the round test did not both run (gate OK lines: ${GATEOK:-0}, test summaries: ${TESTRAN:-0})."
  echo "Read /tmp/land13036.log before you report this round as landed and verified."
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
