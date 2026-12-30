#!/bin/sh
# 16244 (w11): the rating row says the chosen rating, and package.json rides so the version reaches the commit.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-guard-rating-label-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
BASE="${VP_TREE_BASE:-${VP_BASE:-$(git rev-parse HEAD)}}"
# the first (outside-lock) pass runs on this dev tree, which can be behind: move it to the tip it can fast-forward to.
# Inside the lock VP_TREE_BASE is the lander's own base and wins, so the re-apply lands on the tree it was handed.
if [ -z "${VP_TREE_BASE:-}" ]; then
  TIP=$(git rev-parse origin/main)
  if [ "$BASE" != "$TIP" ] && git merge-base --is-ancestor "$BASE" "$TIP" 2>/dev/null; then BASE="$TIP"; fi
fi
git reset --hard --quiet "$BASE"
find /tmp -maxdepth 1 -name 'land-tooling-*' -type d -mmin +45 -exec rm -rf {} + 2>/dev/null || true
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  rm -f "$f"
done
BASE="$(git rev-parse HEAD)"
python3 "scripts/round-$N-apply.py" "$N" || exit $?
T1="tests/round$N-the-rating-row-says-the-chosen-rating.browser.cjs"
[ -f "$T1" ] || { echo "prep: the guard is not in the tree: $T1" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the rating row says the chosen rating, and the version reaches the commit

Round 16233 left only the chosen star reporting pressed. The row's own label was still the bare "Rate this video", so
landing on the group said what the row is for and not what is set. It now carries the rating in the app's own
translated words and goes back to the plain label when the rating is cleared.

This round also declares package.json, which is why 16233 merged as 207.7.0 with no tag: the lander allocates a version
and writes it, but a landing that does not carry package.json commits the base's number, so the tag it would cut is a
number the tree does not hold. With the file in the patch the allocated version is in the commit and the release follows.
LANENOTE
fi
IDX="docs/lane-notes.md"
COUNT=$(grep -c '^## ' "$NOTE")
python3 - "$IDX" "$COUNT" <<'PYIDX'
import re, sys
path, count = sys.argv[1], sys.argv[2]
text = open(path, encoding='utf-8').read()
new, n = re.subn(r'(\| \[w11\.md\]\(lane-notes/w11\.md\) \| )\d+( \|)',
                 lambda m: m.group(1) + count + m.group(2), text, count=1)
if n != 1:
    raise SystemExit('prep: docs/lane-notes.md has no row for w11.md to count')
open(path, 'w', encoding='utf-8').write(new)
PYIDX
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the rating row says the chosen rating |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
FILES="index.html package.json docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md $T1 scripts/round-$N-apply.py scripts/round-$N-guard-rating-label-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-rating-label.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete "
echo "patch /tmp/module-$N-rating-label.py"
