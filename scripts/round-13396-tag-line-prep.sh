#!/bin/sh
# Round 13396 (w11): the tag publish says it is publishing before its three calls, and every publish line is flushed.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-tag-line-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  rm -f "$f"
done
BASE="$(git rev-parse HEAD)"
VP_ROUND="$N" python3 "scripts/round-$N-tag-line-apply.py" || exit $?
TEST="tests/round$N-the-publish-says-what-it-is-doing.test.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the publish says what it is doing

The tag publish is three network calls - the local signed \`git tag -s\`, the push of that ref (or, with no signing key, the API
tag object and its ref), then the workflow dispatch - and it said nothing until all three finished. Two landings were cut inside
that window tonight (13376 at 21:47 and 13393 at 22:45) and their logs read as a merge with no tag, which is why a lane
published the tag again by hand. 13386 moved the publish to immediately after the merge line; this round makes the publish
itself readable.

"land: publishing tag vX on <merge sha>" is printed before the first of the three calls, so a cut inside the publish reads as an
unfinished line rather than a silence. Every line in publish_release that reports what it did - published signed, published
unsigned, MERGED-NOT-TAGGED, the four failure and needs-tag lines - now carries flush=True, because a killed process loses
buffered stdout and the merge line and resume hint already carry it for the same reason.

Guard: tests/round$N-the-publish-says-what-it-is-doing.test.cjs drives the real publish_release in a child process with the
network and the tag push stubbed, kills it two seconds in, and reads what it managed to say: killed inside the publish it must
already have printed "publishing tag" and must not claim the tag was published; killed after the publish returned, the
"published tag" line must have survived the kill. Red on the base with an empty string - the child said nothing at all.
Tooling round: no player source, no version bump, no release.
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
print('prep: the w11 row in docs/lane-notes.md now says ' + count)
PYIDX
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the publish says what it is doing |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w11): the publish says what it is doing" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the publish says what it is doing" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
The tag publish is three network calls - the local signed git tag -s, the push of that ref (or the API tag object and its ref
when this box has no signing key), then the workflow dispatch - and it said nothing until all three finished. Two landings were
cut inside that window tonight (13376 at 21:47, 13393 at 22:45) and their logs read as a merge with no tag, which is why a lane
published the tag again by hand. 13386 moved the publish to immediately after the merge line; this round makes the publish
itself readable.

"land: publishing tag vX on <merge sha>" is printed before the first of the three calls, so a cut inside the publish reads as
an unfinished line rather than a silence. Every line in publish_release that reports what it did - published signed, published
unsigned, MERGED-NOT-TAGGED, and the four failure and needs-tag lines - now carries flush=True: a killed process loses
buffered stdout, and the merge line and the resume hint already carry it for exactly that reason.

The guard drives the real publish_release in a child process with the network and the tag push stubbed and kills it two seconds
in. Killed inside the publish, the child must already have printed "publishing tag" and must not claim the tag was published;
killed after the publish returned, the "published tag" line must have survived the kill. Red on the base with an empty string -
the child said nothing at all.

User-facing: nothing changes on screen. This is the desk saying what it is doing while it does it.
BODY
fi
FILES="scripts/land.py $TEST scripts/round-$N-tag-line-apply.py scripts/round-$N-tag-line-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-tag-line.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "patch /tmp/module-$N-tag-line.py"
