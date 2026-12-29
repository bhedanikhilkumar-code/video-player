# 15495 (w11): the Skip parts card says skip parts are for YouTube videos when a local file is open.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin main
BASE=$(git rev-parse HEAD)
TIP=$(git rev-parse origin/main)
if [ "$BASE" != "$TIP" ] && git merge-base --is-ancestor "$BASE" "$TIP" 2>/dev/null; then BASE="$TIP"; fi
git reset --hard --quiet "$BASE"
OLDB=$(git show "$BASE":index.html | grep -o 'app-1\.[0-9a-f]\{10\}\.js' | head -1)
TEST=tests/round15495-the-skip-card-says-which-videos-take-skip-parts.browser.cjs
if [ ! -f "$TEST" ]; then cp /tmp/t15495-guard.cjs "$TEST"; echo "prep: restored $TEST"; fi
for f in app-*.js; do
  [ -e "$f" ] || continue
  if git ls-files --error-unmatch "$f" >/dev/null 2>&1; then continue; fi
  if grep -q "$f" index.html; then continue; fi
  echo "prep: removing stray $f, which index.html does not name"
  rm -f "$f"
done
python3 scripts/round-15495-apply.py 15495 || exit $?
NEWB=$(grep -o 'app-1\.[0-9a-f]\{10\}\.js' index.html | head -1)
MOD=/tmp/module-15495-skip.py
python3 scripts/mkpatch.py "$MOD" "$BASE" \
  index.html "$NEWB" "$OLDB" scripts/bundles.manifest \
  docs/lane-notes.md docs/lane-notes/w11.md "$TEST" scripts/round-15495-apply.py scripts/round-15495-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEWB scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md $TEST scripts/round-15495-apply.py scripts/round-15495-prep.sh"
echo "delete $OLDB"
echo "patch $MOD"
