#!/bin/sh
# Round 13480 (w9): re-apply the status-line repair onto the base the lock holds, relink the bundle, and print the plan.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-sites-status-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
for f in app-2.*.js; do git cat-file -e "$BASE:$f" 2>/dev/null || { echo "prep: removing stray bundle $f" >&2; rm -f "$f"; }; done
OLDB=$(git ls-tree --name-only "$BASE" | grep '^app-2\.' | head -1)
[ -n "$OLDB" ] || { echo "prep: the base carries no app-2 bundle" >&2; exit 3; }
python3 "scripts/round-$N-sites-status-apply.py" "$OLDB" || exit $?
node scripts/vp-relink.cjs "$OLDB" >/dev/null
NEWB=$(ls app-2.*.js)
python3 scripts/mkpatch.py "/tmp/module-$N-sites-status.py" "$BASE" index.html "$OLDB" "$NEWB" scripts/bundles.manifest "scripts/round-$N-sites-status-apply.py" "scripts/round-$N-sites-status-prep.sh" >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEWB scripts/bundles.manifest scripts/round-$N-sites-status-apply.py scripts/round-$N-sites-status-prep.sh"
echo "delete $OLDB"
echo "patch /tmp/module-$N-sites-status.py"
