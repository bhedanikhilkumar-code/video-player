#!/bin/bash
# Round 13068 (w4) landing: the version the tool claims is in the commit. Output to a file; never run outside a booked slot.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=300 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

N=${LAND_NUMBER:-13068}
PREP=${LAND_PREP:-/downloads/prep-13068.cjs}

if [ -z "${VP_NODE_PATH:-}" ]; then
  for d in "$REPO/node_modules" "$HOME/node_modules" /tmp/pw/node_modules /downloads/pw/node_modules /tmp/*/node_modules; do
    if [ -d "$d/playwright" ]; then export VP_NODE_PATH="$d"; break; fi
  done
fi
echo "node modules: ${VP_NODE_PATH:-none found, land.py will search its own list}"

node "$PREP" "$REPO" > /tmp/prep$N.log 2>&1 || { tail -20 /tmp/prep$N.log; exit 1; }
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE"

printf '%s\n' 'Round 13068 (w4): the version the tool claims is in the commit' > /tmp/msg$N
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round, no user-facing change.

13057 claimed v36.8 and landed with package.json at 36.6.0. land.py asked the lane for the bump at claim time and then let
the prep's reset take it, and nothing put it back; 13065 repaired that one round by carrying package.json in its module as a
whole-file pair. That is the lane doing the landing's job, and only because w6 knew to. From main: "the ledger row and the
version are the tool's to write and to declare; a lane does not bump package.json to a number other than the one it was
given."

1. KEPT. claim_version stores what it claimed in _CLAIMED_VERSION. A landing is a different process from the --number call,
so version_for_number reads it back from the version claim refs - each ref's commit message names the round it was claimed
with - and that read is a git fetch of refs/versions/*, not one API call per ref.

2. RE-ESTABLISHED AFTER THE PREP. put_version_in_tree runs inside _keep_ledger_row, the one place that runs after the prep
and after a re-apply on a moved base, which is the only moment the tree the commit is built from exists. It writes only when
the tree still carries the base's version: a round that already carries the claimed version keeps its own bytes, a round
that set a version of its own (13065's shape) is left alone, and a tree ahead of its claim is never written backwards.

3. DECLARED. declare_ledger_in_module became declare_in_module(module, relpath, base, root) with the ledger as a one-line
wrapper, so there is still one reader of the module's declaration format. The version is declared the same way, and a module
that drops the declaration after land.py wrote it refuses before the gate, the same refusal the row has had since 13032.
The declaration cannot be the row's shape exactly: a row is only appended, a version line is replaced, and 13102's check
(merge 8cf0e96f) refuses a whole-file copy that drops a line no patch accounts for - so declare_in_module carries the
line its own write dropped under REMOVED_BY_LANDING, the way mkpatch carries a lane's.

Guard: tests/round13068-the-version-the-tool-claims-is-in-the-commit.test.cjs drives three whole landings in the fixture repo
with the network stubbed and asserts the package.json addition in the commit rather than the sentence the tool printed. Red on
the base on "the commit carries package.json" - the 13057 shape, where the commit carries no package.json at all.

Lane note: docs/lane-notes/w4.md.
BODY

python3 scripts/land.py --lane w4 --branch w4/round-$N --base "$BASE" --with-load --no-watch --contends \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files scripts/land.py tests/round13068-the-version-the-tool-claims-is-in-the-commit.test.cjs \
    docs/lane-notes/w4.md scripts/land-13068.sh scripts/patch-13068.py \
  --patch scripts/patch-13068.py \
  --test tests/round13068-the-version-the-tool-claims-is-in-the-commit.test.cjs \
  --prep "VP_NUM=$N node $PREP '$REPO'" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
STATUS=$?
tail -16 /tmp/land$N.log
GATEOK=$(grep -c '^land: gate OK' /tmp/land$N.log 2>/dev/null || true)
TESTRAN=$(grep -c 'test file(s) ran:' /tmp/land$N.log 2>/dev/null || true)
if [ "${GATEOK:-0}" -lt 1 ] || [ "${TESTRAN:-0}" -lt 1 ]; then
  echo "NOT VERIFIED: the gate and the round test did not both run (gate OK lines: ${GATEOK:-0}, test summaries: ${TESTRAN:-0})."
  echo "Read /tmp/land$N.log before you report this round as landed and verified."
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
