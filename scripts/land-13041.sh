#!/bin/bash
# Round 13041 (w2, desk) landing: the branch decides whether a commit happened. Output to a file, never through tee.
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

node scripts/prep-13041.cjs "$REPO" > /tmp/prep13041.log 2>&1 || { tail -20 /tmp/prep13041.log; exit 1; }
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE (no bundle rename in this round)"

printf '%s\n' 'Round 13041 (w2, desk): the branch decides whether a commit happened' > /tmp/msg13041
cp /tmp/msg13041 /tmp/title13041
cat > /tmp/body13041 <<'BODY'
Desk round, no user-facing change.

w12's 13020 got a truthy errors array from createCommitOnBranch - a server-side error on a 20 MB mutation - while the commit was
created anyway. land.py printed "the commit for the round did not happen, so nothing was merged" and threw away a verified
commit; the same payload replayed by curl at a quieter moment came back 200 with the commit. The tool believed an answer over the
repository.

The repair reads the repository: on a refused answer, land.py asks for refs/heads/<branch>; if the head is not the expected oid it
reads that commit and asks recovered_commit_sha(ref_sha, expected, commit_info), which returns the head only when the expected oid
is one of its parents. A commit on top of the expected head is the round's commit, and the landing prints what happened and
carries on from it. Only a branch still sitting on the expected head stops the landing, and then the answer really was the truth.

WHAT THIS ROUND DOES NOT PROVE: the end-to-end landing - a stub that creates a commit and then answers with an error - is not
reproducible on the fixture's API stub yet, because the stub models the GraphQL answer but not a commit on the branch. What is
proved is the predicate in both directions and the wiring that uses it. Treat the commit-then-error landing as unshown.

Guard: tests/round13041-the-branch-decides-not-the-answer.test.cjs - the predicate against a commit on top of the expected head
(the head), against a branch still on the expected head (None), against a commit whose parent is something else (None), and
against an unreadable branch (None); plus the wiring, that the commit step reads the ref, calls the predicate, and no longer
stops on the answer alone. Red on main's land.py on "land.py has no recovered_commit_sha()", green with the repair.

Lane note: docs/lane-notes/w2.md.
BODY

python3 scripts/land.py --lane w2 --branch w2/round-13041 --base "$BASE" --with-load --no-watch --contends \
  --message-file /tmp/msg13041 --title-file /tmp/title13041 --body-file /tmp/body13041 \
  --files scripts/land.py docs/lane-notes/w2.md scripts/land-13041.sh scripts/patch-13041.py \
    tests/round13041-the-branch-decides-not-the-answer.test.cjs \
  --patch scripts/patch-13041.py \
  --test tests/round13041-the-branch-decides-not-the-answer.test.cjs \
  --prep "node scripts/prep-13041.cjs '$REPO'" --repo-dir "$REPO" > /tmp/land13041.log 2>&1
STATUS=$?
tail -16 /tmp/land13041.log
GATEOK=$(grep -c '^land: gate OK' /tmp/land13041.log 2>/dev/null || true)
TESTRAN=$(grep -c 'test file(s) ran:' /tmp/land13041.log 2>/dev/null || true)
if [ "${GATEOK:-0}" -lt 1 ] || [ "${TESTRAN:-0}" -lt 1 ]; then
  echo "NOT VERIFIED: the gate and the round test did not both run (gate OK lines: ${GATEOK:-0}, test summaries: ${TESTRAN:-0})."
  echo "Read /tmp/land13041.log before you report this round as landed and verified."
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
