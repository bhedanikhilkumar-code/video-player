# 15205 (w11): the activity log's empty line stops claiming nothing was ever logged while a chip is hiding entries.
# Template (w11): cwd-relative, base from VP_BASE, reset to that base here (the lander does not reset), package.json
# carried as a declaration only - the lander writes the version, mkpatch authors the bytes it replaces.
set -e
cd "$(dirname "$0")/.."
# The tree the lander hands us is the base to apply onto: on the one-piece path it has already moved the
# tree to the live tip, so the module must be regenerated for HEAD, not for the base of the first pass.
BASE=$(git rev-parse HEAD)
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])') | head $(git show HEAD:package.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["version"])')"
OLDB=$(git show "$BASE":index.html | grep -o 'app-1\.[0-9a-f]\{10\}\.js' | head -1)
TEST=tests/round15205-the-activity-log-names-the-filter.browser.cjs
if [ ! -f "$TEST" ]; then cp /tmp/t15205-guard.cjs "$TEST"; echo "prep: restored $TEST"; fi
for f in app-*.js; do
  [ -e "$f" ] || continue
  if git ls-files --error-unmatch "$f" >/dev/null 2>&1; then continue; fi
  if grep -q "$f" index.html; then continue; fi
  echo "prep: removing stray $f, which index.html does not name"
  rm -f "$f"
done
python3 scripts/round-15205-apply.py 15205 || exit $?
NEWB=$(grep -o 'app-1\.[0-9a-f]\{10\}\.js' index.html | head -1)
MOD=/tmp/module-15205-activity.py
python3 scripts/mkpatch.py "$MOD" "$BASE" \
  index.html "$NEWB" "$OLDB" scripts/bundles.manifest \
  docs/lane-notes.md docs/lane-notes/w11.md "$TEST" scripts/round-15205-apply.py scripts/round-15205-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEWB scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md $TEST scripts/round-15205-apply.py scripts/round-15205-prep.sh"
echo "delete $OLDB"
echo "patch $MOD"
