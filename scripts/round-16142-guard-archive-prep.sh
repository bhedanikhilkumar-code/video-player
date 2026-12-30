#!/bin/sh
# 16142 (w11): the archive result line names what actually took the row - the cap or a row it could not read.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-guard-archive-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
# main, 06:08: the box's /tmp was at 90% with five cold land-tooling trees; anything untouched for 45 minutes is not a
# landing that is still working, so it goes before this round needs the space.
find /tmp -maxdepth 1 -name 'land-tooling-*' -type d -mmin +45 -exec rm -rf {} + 2>/dev/null || true
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
OLDB=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]\{10\}\.js' | head -1)
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  rm -f "$f"
done
BASE="$(git rev-parse HEAD)"
python3 "scripts/round-$N-apply.py" "$N" || exit $?
NEWB=$(grep -o 'app-1\.[0-9a-f]\{10\}\.js' index.html | head -1)
[ "$NEWB" != "$OLDB" ] || { echo "prep: the bundle was not rewritten" >&2; exit 5; }
T1="tests/round$N-the-archive-line-names-what-took-the-row.browser.cjs"
[ -f "$T1" ] || { echo "prep: the guard is not in the tree: $T1" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the archive result line names what took the row

A backup import ends with a line about the shelf: "The archive holds 200 videos at most, so one parked row was left out."
The number behind that sentence counted two different losses into one: rows the shelf's cleaner could not read, and rows
past the 200 cap. Measured on the base with the fake player: a backup carrying four readable parked rows and one row whose
id is not an 11-character id, imported onto an empty shelf, restored four rows and then blamed the cap for the fifth - a
cap that took nothing, on a shelf that held four.

The two counts are kept apart now. A row that cannot be read says so, a row the cap could not keep still names the cap,
and a backup where both happen says both. The words are in the bundle's TR_MSG table in English, Hindi and Gujarati,
because the sentence is user-visible copy like every other line on that card.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the archive line names what took the row |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
FILES="index.html $NEWB scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md $T1 scripts/round-$N-apply.py scripts/round-$N-guard-archive-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-archive-line.py" "$BASE" $FILES "$OLDB" >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $OLDB"
echo "patch /tmp/module-$N-archive-line.py"
