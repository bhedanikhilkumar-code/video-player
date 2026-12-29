#!/bin/sh
# w28: re-apply the Speed-card round onto the base the lock holds, relink the bundle, and print the plan.
#   sh scripts/round-w28-card-speed-prep.sh <round number>
# A function of the tree it is given: it resets to the base, applies, relinks, and prints the same plan twice in a row.
set -e
cd "$(dirname "$0")/.."
N="${1:?usage: round-w28-card-speed-prep.sh <round number>}"
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
git reset --hard --quiet origin/main
# a bundle index.html does not name is a stray from an earlier attempt; the tracked ones stay
for f in app-*.js; do
  [ -e "$f" ] || continue
  if git ls-files --error-unmatch "$f" >/dev/null 2>&1; then continue; fi
  if grep -q "$f" index.html; then continue; fi
  echo "prep: removing stray $f, which index.html does not name" >&2
  rm -f "$f"
done
rm -rf scripts/__pycache__
OLDB=$(git ls-tree --name-only HEAD | grep '^app-1\.' | head -1)
[ -n "$OLDB" ] || { echo "prep: the base carries no app-1 bundle" >&2; exit 3; }
python3 scripts/round-w28-card-speed-apply.py "$OLDB" "$N" || exit $?
node scripts/vp-relink.cjs "$OLDB" >/dev/null
NEWB=$(ls app-1.*.js)
[ "$NEWB" != "$OLDB" ] || { echo "prep: the relink left the bundle name unchanged, so the page still loads the old bytes" >&2; exit 4; }
BASE=$(git rev-parse HEAD)
python3 scripts/mkpatch.py "/tmp/module-$N-card-speed.py" "$BASE" index.html "$OLDB" "$NEWB" scripts/bundles.manifest \
  "scripts/round-w28-card-speed-apply.py" "scripts/round-w28-card-speed-prep.sh" \
  "tests/round-w28-the-speed-card-reaches-a-local-file.browser.cjs" docs/lane-notes.md docs/lane-notes/w28.md >/dev/null
printf 'BASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$(git show HEAD:rounds/NUMBERS.md | sha256sum | cut -d' ' -f1)" >> "/tmp/module-$N-card-speed.py"
echo "base $BASE"
echo "files index.html $NEWB scripts/bundles.manifest tests/round-w28-the-speed-card-reaches-a-local-file.browser.cjs docs/lane-notes.md docs/lane-notes/w28.md scripts/round-w28-card-speed-apply.py scripts/round-w28-card-speed-prep.sh"
echo "delete $OLDB"
echo "patch /tmp/module-$N-card-speed.py"
