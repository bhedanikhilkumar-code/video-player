#!/bin/sh
# Round 14281 (w9-notes): re-apply the guard repair and the toast set-aside fix onto the base the lock holds.
set -e
cd /home/sandbox/work/video-player
git fetch --quiet origin main +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
for f in app-*.js; do git ls-files --error-unmatch "$f" >/dev/null 2>&1 || rm -f "$f"; done
OLD_B=$(git ls-files 'app-*.js' | xargs grep -l 'toastRestore9062(held9062)' | head -1)
python3 scripts/round-14281-toast-region-apply.py || exit $?
NEW_B=$(ls app-*.js | xargs grep -l 'toastRestore9062(nodes, words9062)' | head -1)
python3 scripts/mkpatch.py /tmp/module-14281-toast-region.py "$BASE" index.html "$NEW_B" "$OLD_B" scripts/bundles.manifest tests/round10045-a-key-press-confirmation-preempts-a-passive-note.browser.cjs scripts/round-14281-toast-region-apply.py scripts/round-14281-toast-region-prep.sh docs/lane-notes/coverage.md docs/lane-notes.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW_B scripts/bundles.manifest package.json tests/round10045-a-key-press-confirmation-preempts-a-passive-note.browser.cjs scripts/round-14281-toast-region-apply.py scripts/round-14281-toast-region-prep.sh docs/lane-notes/coverage.md docs/lane-notes.md"
echo "delete $OLD_B"
echo "patch /tmp/module-14281-toast-region.py"
