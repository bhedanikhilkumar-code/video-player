#!/bin/sh
# Round 13386 (w11): the tag is published before anything that can be cut, and a placeholder is not a path.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-desk-cuts-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  rm -f "$f"
done
BASE="$(git rev-parse HEAD)"
VP_ROUND="$N" python3 "scripts/round-$N-desk-cuts-apply.py" || exit $?
TEST="tests/round$N-the-tag-comes-before-the-bookkeeping.test.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the tag comes before the bookkeeping

Two cut points in the desk itself, both about what a lane can read off the screen when its call dies at the wall.

The tag is the thing that makes a version real, and it was published after the claim release, the ledger audit and the branch
delete - so w10's 13376 was cut between the merge and the tag and left a landed merge whose version on main nobody could
release, with no line anywhere saying so (w10 found it by looking for a "published tag" line that was not there). The tag and
the release dispatch now happen immediately after the proof line, before the claim release and before the audit: a cut after
that point leaves the version published, and everything still owed - branch delete, claim release, audit - is recoverable and
visible. The resume hint that main asked for ("if this call dies from here, run --resume <PR>") already exists since round
12708 and is printed the moment the PR number exists; this round asserts it rather than adding a second one.

The second is w3's find, forwarded by main: a prep that prints "delete -" as a placeholder for "nothing" was parsed as a
request to delete a path literally named "-", carried to createCommitOnBranch and refused there with "A path was requested for
deletion which does not exist as of commit <sha>" - a sentence about the repository for a mistake in the prep's output. A dash
is not a path: parse_prep_output refuses it where the plan is read, and says what a prep with no deletions prints instead. A
bare "delete" line still means nothing is deleted.

Guard: tests/round$N-the-tag-comes-before-the-bookkeeping.test.cjs asserts the order in scripts/land.py (the tag call before
the claim release, before the audit, and within 2,000 characters of the merge line), that the resume hint is printed before
the merge call, and that parse_prep_output refuses "delete -" with the placeholder sentence while still accepting a bare
"delete". Red on the base at "the tag is published before the claim is released". Tooling round: no player source, no version
bump, no release.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the tag comes before the bookkeeping |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w11): the tag comes before the bookkeeping" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the tag comes before the bookkeeping" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
Two cut points in the desk itself, both about what a lane can read off the screen when its call dies at the wall.

The tag is the thing that makes a version real, and it was published after the claim release, the ledger audit and the branch
delete. w10's 13376 was cut between the merge and the tag: a landed merge, a version on main nobody could release, and no line
anywhere saying so - w10 found it by looking for a "published tag" line that was not there. The tag and the release dispatch
now happen immediately after the proof line, before the claim release and before the audit. A cut after that point leaves the
version published, and everything still owed - branch delete, claim release, audit - is recoverable and visible.

The resume hint ("if this call dies from here, run --resume <PR>") already exists since round 12708, printed the moment the PR
number exists. This round asserts it rather than adding a second one; it is in the body because the reason it matters has
changed: --resume stopped being an exception tonight and became the thing that finishes a landing.

The second is w3's find: a prep that prints "delete -" as a placeholder for "nothing" was parsed as a request to delete a path
literally named "-", carried to createCommitOnBranch and refused there with "A path was requested for deletion which does not
exist as of commit <sha>" - a sentence about the repository for a mistake in the prep's output. A dash is not a path.
parse_prep_output refuses it where the plan is read and says what a prep with no deletions prints instead; a bare "delete"
line still means nothing is deleted.

The guard asserts the order in scripts/land.py (tag call before the claim release, before the audit, within 2,000 characters
of the merge line), that the resume hint is printed before the merge call, and that parse_prep_output refuses "delete -" while
accepting a bare "delete". Red on the base at "the tag is published before the claim is released"; green with this.

User-facing: nothing changes on screen. This is the desk publishing a version before it does its bookkeeping.
BODY
fi
FILES="scripts/land.py $TEST scripts/round-$N-desk-cuts-apply.py scripts/round-$N-desk-cuts-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-desk-cuts.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "patch /tmp/module-$N-desk-cuts.py"
