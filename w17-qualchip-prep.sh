#!/usr/bin/env bash
# Round ROUNDNNN (lane w17): prep a tree for the quality-chip guard, then write the patch module land.py reads.
# Put this file, w17-qualchip-apply.py and w17-qualchip-guard.cjs in the tree's root and run it from there.
#
# mkpatch writes the module itself, so its stdout must never be the module's path (the shell would truncate the module and
# then append the summary to it). The summary goes to a log, the apply script is a sed'ed copy in /tmp so ROUNDNNN is
# substituted there too, and the module is parsed before prep reports success.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$HERE"
BASE="${VP_TREE_BASE:-${VP_BASE:-$(git rev-parse HEAD)}}"
R=16580
GUARD="tests/round${R}-w17-the-quality-chips-say-the-quality.browser.cjs"
APPLY="/tmp/w17-qualchip-apply-${R}.py"
LOG="/tmp/w17-qualchip-mkpatch-${R}.log"

# a tree that still carries an older lane's bundle or guard must not hand the module a stale file list
git clean -fdq "app-*.*.js" "tests/round*" 2>/dev/null || true
git checkout -- "app-*.*.js" index.html scripts/bundles.manifest 2>/dev/null || true

sed -e "s/ROUNDNNN/${R}/g" -e "s/BUDGETNNN/25/g" w17-qualchip-guard.cjs > "$GUARD"
sed -e "s/ROUNDNNN/${R}/g" w17-qualchip-apply.py > "$APPLY"
OLDB="$(ls app-1.*.js)"
python3 "$APPLY"
NEWB="$(ls app-1.*.js)"
sh scripts/check-bundles.sh >/dev/null
# the module names the bundle that leaves the tree as an absent pair, so the gate authorises its removal
python3 scripts/mkpatch.py "patch-${R}.py" "$BASE" index.html scripts/bundles.manifest "$NEWB" "$OLDB" "$GUARD" > "$LOG"
tail -1 "$LOG"
python3 - "patch-${R}.py" <<'PY'
import ast, sys
src = open(sys.argv[1], encoding='utf-8').read()
ast.parse(src)
left = src.count('ROUNDNNN') + src.count('BUDGETNNN')
if left:
    sys.exit('prep: the module still carries %d placeholder(s)' % left)
print('prep: the module parses and carries no placeholder')
PY

echo "prep: base $BASE"
echo "prep: bundle $OLDB -> $NEWB"
echo "prep: guard  $GUARD"
echo "prep: module patch-${R}.py"
