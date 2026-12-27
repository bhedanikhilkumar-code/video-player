#!/bin/bash
# Round 13055 (w4) landing: the landing machinery - lines not paths, and a guard that can run in a landing. Output to a file.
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

node /tmp/prep-13055.cjs "$REPO" > /tmp/prep13055.log 2>&1 || { tail -20 /tmp/prep13055.log; exit 1; }
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE"

printf '%s\n' 'Round 13055 (w4): the landing machinery - lines, not paths, and a guard that can run in a landing' > /tmp/msg13055
cp /tmp/msg13055 /tmp/title13055
cat > /tmp/body13055 <<'BODY'
Tooling round, no user-facing change. Two halves of one subject: the landing machinery.

1. THE MOVE TEST ASKS ABOUT LINES. It compared PATHS: if origin/main moved a path this round also touches, the landing
refused and the lane lost its five-minute window. Git merges lines. index.html carries one script tag per bundle (app-1 ..
app-5), so two rounds relinking different bundles edit different lines of one file and merge cleanly - w4 measured that in
11618 and round_units already treats the bundle as the exclusive unit - but the move test did not use the measurement.
Tonight that is w3's lost window at 21:47: two commits landed between its gate and its finish, and its finish refused on a
path collision git would have merged.

move_touches_ours now delegates to move_overlaps_ours: both diffs are taken against the SAME base (the tip's base..upstream
and this tree's own base), so their base-side line ranges are comparable, and a moved path blocks only when a range overlaps.
Anything unreadable - a binary, a file created on one side, a git that fails - still blocks, because the refusal is the cheap
side of that uncertainty. A pure insertion counts as the gap it sits in, so two insertions at one anchor still conflict. The
ledger stays exempt, and a real conflict, the same line on both sides, or a bundle file (one line, so wholly overlapping by
construction) still refuses.

2. THE GUARD THAT DRIVES A LANDING DRIVES IT IN THE FIXTURE REPO. round11315 ran a whole landing in the live tree, so the gate
saw whatever the caller had uncommitted - for this round it was "unauthored removal in scripts/land.py ... a removed line is
not authored by any patch script". A landing's own tree is never clean, so that guard could never pass the sample of a round
that touches scripts/land.py: it was measuring the caller's hygiene rather than the thing it names. It now lands in the
fixture repo (12818) - a repository of its own, on origin/main, with the network stubbed - and the fixture itself is repaired
for the same reason: ROOT/.git/objects does not exist in a worktree, so its alternates line pointed at a directory that was
not there and every guard that used the fixture failed inside a landing. It now asks git for the common dir.

Guards: tests/round13055-the-move-test-asks-about-lines.test.cjs builds a real repository with a two-tag index.html, moves one
tag on a branch while the tree changes the other, and asks the real function: the disjoint move is safe, the same-line move and
the single-line bundle still refuse, the ledger stays exempt, and the call site at the re-apply branch is asserted so the test
cannot go green unwired. Red on the base on "move_touches_ours refuses a moved index.html line that cannot conflict". And
round11315 itself now passes in a dirty tree instead of only in a clean one. 11501, 11503, 11603, 11607, 11608 and 8980 all
still pass with the change applied.

Lane note: docs/lane-notes/w4.md.
BODY

python3 scripts/land.py --lane w4 --branch w4/round-13055 --base "$BASE" --with-load --no-watch --contends \
  --message-file /tmp/msg13055 --title-file /tmp/title13055 --body-file /tmp/body13055 \
  --files scripts/land.py tests/fixture-repo.cjs \
    tests/round11315-a-whole-landing-runs-without-the-network.test.cjs \
    tests/round13055-the-move-test-asks-about-lines.test.cjs docs/lane-notes/w4.md \
    scripts/land-13055.sh scripts/patch-13055.py \
  --patch scripts/patch-13055.py \
  --test tests/round13055-the-move-test-asks-about-lines.test.cjs \
  --prep "node /tmp/prep-13055.cjs '$REPO'" --repo-dir "$REPO" > /tmp/land13055.log 2>&1
STATUS=$?
tail -16 /tmp/land13055.log
GATEOK=$(grep -c '^land: gate OK' /tmp/land13055.log 2>/dev/null || true)
TESTRAN=$(grep -c 'test file(s) ran:' /tmp/land13055.log 2>/dev/null || true)
if [ "${GATEOK:-0}" -lt 1 ] || [ "${TESTRAN:-0}" -lt 1 ]; then
  echo "NOT VERIFIED: the gate and the round test did not both run (gate OK lines: ${GATEOK:-0}, test summaries: ${TESTRAN:-0})."
  echo "Read /tmp/land13055.log before you report this round as landed and verified."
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
