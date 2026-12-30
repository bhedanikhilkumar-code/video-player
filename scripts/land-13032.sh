#!/bin/bash
# Round 13032 (w2, desk) landing: a commit answer with "errors": null is a commit. Output to a file, never through tee.
# 300, not 105: the gate measured 100 s on a browser tree tonight, and a budget that cannot fit the gate is a landing with no
# verification.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=300 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

# The page-load guard and the --test file need playwright. land.py looks in the repo, ~/node_modules, /tmp/pw, /tmp/* and
# NODE_PATH, but a box that keeps it somewhere else aborts in seconds with "playwright is not loadable" and the window is gone.
if [ -z "${VP_NODE_PATH:-}" ]; then
  for d in "$REPO/node_modules" "$HOME/node_modules" /tmp/pw/node_modules /downloads/pw/node_modules /tmp/*/node_modules; do
    if [ -d "$d/playwright" ]; then export VP_NODE_PATH="$d"; break; fi
  done
fi
echo "node modules: ${VP_NODE_PATH:-none found, land.py will search its own list}"

node scripts/prep-13032.cjs "$REPO" > /tmp/prep13032.log 2>&1 || { tail -20 /tmp/prep13032.log; exit 1; }
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE (no bundle rename in this round)"

printf '%s\n' 'Round 13032 (w2, desk): a commit answer with "errors": null is a commit' > /tmp/msg13032
cp /tmp/msg13032 /tmp/title13032
cat > /tmp/body13032 <<'BODY'
Desk round, no user-facing change. Three faults in land.py, all of one family: land.py knowing something and then trusting a
copy of it that is no longer true.

1. The commit step decided with `if 'errors' in res:` - presence, not truthiness. GitHub answers a successful
   createCommitOnBranch with no errors key at all, but a response carrying an explicit null is still a success, and that test
   aborted a landing whose commit had already been created, printing json.dumps(None) = "null" as the only detail. w12 met it
   on 13020: a 20 MB mutation, the commit made, "ABORT: the commit for the round did not happen, so nothing was merged". Any
   lane whose commit came back with an explicit null lost a commit that had landed.
2. The same line cut a real server message at 400 characters, which can end it before its cause. It prints up to 2000 now.
3. declare_ledger_in_module appends rounds/NUMBERS.md's hashes to the module after the prep settles the file list; anything
   that regenerates that module afterwards drops the declaration, and the gate then refuses the row as unauthored. A refusal
   now names the cause and says what to do about it.

A real refusal behaves exactly as before: a truthy errors array still stops the landing before the merge, with the server's own
message printed. Only the null and empty cases change, from "lost commit" to "landed".

Guard: tests/round13032-a-null-errors-answer-is-not-a-refusal.test.cjs, a plain node test running land.py's own
commit_refused and commit_refusal_detail: errors null (False), no key (False), empty array (False), a real errors array (True),
and a message past 400 characters arriving whole within 2000. Red on the base on "land.py has no commit_refused(res) to decide
a commit answer", green with the repair.

Lane note: docs/lane-notes/w2.md.
BODY

python3 scripts/land.py --lane w2 --branch w2/round-13032 --base "$BASE" --with-load --no-watch --contends \
  --message-file /tmp/msg13032 --title-file /tmp/title13032 --body-file /tmp/body13032 \
  --files scripts/land.py docs/lane-notes/w2.md scripts/prep-13032.cjs scripts/land-13032.sh scripts/patch-13032.py \
    tests/round13032-a-null-errors-answer-is-not-a-refusal.test.cjs \
  --patch scripts/patch-13032.py \
  --test tests/round13032-a-null-errors-answer-is-not-a-refusal.test.cjs \
  --prep "node scripts/prep-13032.cjs '$REPO'" --repo-dir "$REPO" > /tmp/land13032.log 2>&1
STATUS=$?
tail -16 /tmp/land13032.log
# The landing is not reported as verified unless the gate and the round's test actually ran.
GATEOK=$(grep -c '^land: gate OK' /tmp/land13032.log 2>/dev/null || true)
TESTRAN=$(grep -c 'test file(s) ran:' /tmp/land13032.log 2>/dev/null || true)
if [ "${GATEOK:-0}" -lt 1 ] || [ "${TESTRAN:-0}" -lt 1 ]; then
  echo "NOT VERIFIED: the gate and the round test did not both run (gate OK lines: ${GATEOK:-0}, test summaries: ${TESTRAN:-0})."
  echo "Read /tmp/land13032.log before you report this round as landed and verified."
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
