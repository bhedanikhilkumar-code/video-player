# 14899 (w11): a guard-only round - no bundle, no package.json.
# Template (w11, after main's 02:07 rule): cwd-relative, base from VP_BASE, no reset inside the lander.
set -e
cd "$(dirname "$0")/.."
if [ -z "$VP_BASE" ]; then git fetch --quiet origin main; git reset --hard --quiet origin/main; fi
BASE="${VP_BASE:-$(git rev-parse HEAD)}"
TEST=tests/round14899-the-export-buttons-name-the-filter-that-hid-the-rows.browser.cjs
# the guard is authored in the worktree; a checkout that took the untracked file away gets it back from the copy
if [ ! -f "$TEST" ]; then cp /tmp/t14899-guard.cjs "$TEST"; echo "prep: restored $TEST"; fi
python3 scripts/round-14899-apply.py || exit $?
FILES="docs/lane-notes/w11.md $TEST scripts/round-14899-apply.py scripts/round-14899-prep.sh"
python3 scripts/mkpatch.py scripts/patch-14899.py "$BASE" $FILES >/dev/null
FL=$(printf '%s\n' $FILES scripts/patch-14899.py | sort -u | tr '\n' ' ')
echo "base $BASE"
echo "patch scripts/patch-14899.py"
echo "files $FL"
