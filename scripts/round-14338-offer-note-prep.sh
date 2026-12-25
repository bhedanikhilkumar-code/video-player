#!/bin/sh
# Round 14338 (w9-notes): re-apply the offer-note fix onto the base the lock holds.
set -e
cd /home/sandbox/work/video-player
git fetch --quiet origin main +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
git checkout -- package.json 2>/dev/null || true
for f in app-*.js; do git ls-files --error-unmatch "$f" >/dev/null 2>&1 || rm -f "$f"; done
OLD_B=$(git ls-files 'app-*.js' | xargs grep -l 'toastRestore9062(held9062, heldTxt9062)' | head -1)
python3 scripts/round-14338-offer-note-apply.py || exit $?
NEW_B=$(ls app-*.js | xargs grep -l 'heldOffer9062' | head -1)
python3 scripts/mkpatch.py /tmp/module-14338-offer-note.py "$BASE" index.html "$NEW_B" "$OLD_B" scripts/bundles.manifest tests/round14338-an-offer-note-is-not-read-without-its-chip.browser.cjs scripts/round-14338-offer-note-apply.py scripts/round-14338-offer-note-prep.sh docs/lane-notes/coverage.md docs/lane-notes.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW_B scripts/bundles.manifest package.json tests/round14338-an-offer-note-is-not-read-without-its-chip.browser.cjs scripts/round-14338-offer-note-apply.py scripts/round-14338-offer-note-prep.sh docs/lane-notes/coverage.md docs/lane-notes.md"
echo "delete $OLD_B"
echo "patch /tmp/module-14338-offer-note.py"
