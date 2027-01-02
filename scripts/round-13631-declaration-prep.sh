#!/bin/sh
# Round 13631 (w9-notes): re-apply round8687's re-pin onto the base the lock holds.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
python3 scripts/round-13631-declaration-apply.py || exit $?
# Round 13624's lesson: the module must declare rounds/NUMBERS.md too, or the row is recorded in the tree and not carried.
python3 scripts/mkpatch.py /tmp/module-13631-decl.py "$BASE" tests/round8687-gate-only-gates-a-clean-tree.test.cjs scripts/round-13631-declaration-apply.py scripts/round-13631-declaration-prep.sh rounds/NUMBERS.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files tests/round8687-gate-only-gates-a-clean-tree.test.cjs scripts/round-13631-declaration-apply.py scripts/round-13631-declaration-prep.sh rounds/NUMBERS.md"
echo "patch /tmp/module-13631-decl.py"
