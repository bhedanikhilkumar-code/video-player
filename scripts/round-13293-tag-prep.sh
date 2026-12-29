#!/bin/sh
# Round 13293 (w9): re-apply the tag-round onto the base the lock holds, derive the version from that base, write the round's
# message files if they are not there, and print the plan land.py reads.
#
# This round changes scripts/land.py - the tool that lands it - so the prep applies the same edit every time and the landing
# runs the copy from the tree it is landing, which is the point: the tool that lands is versioned by the tree it lands into,
# and this round makes every merge path in it publish the tag.
#
# Deterministic on the base it is given: every run fetches main itself, reads the base AFTER the fetch, resets, drops only the
# untracked bundles the base does not carry, applies the same edit, and derives the version from the package.json it just read.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-tag-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
NAMED=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
# Untracked bundles only: a bundle the base tracks is not mine to delete, even when index.html does not name it.
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  [ "$f" = "$NAMED" ] && continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  echo "prep: removing an untracked bundle: $f" >&2
  rm -f "$f"
done
python3 "scripts/round-$N-tag-apply.py" || exit $?
python3 - "$BASE" <<'PY'
import json, re, subprocess, sys
base = sys.argv[1]
raw = subprocess.run(['git', 'show', base + ':package.json'], capture_output=True, text=True, check=True).stdout
old = json.loads(raw)['version']
m = re.match(r'^(\d+)\.(\d+)\.(\d+)$', old)
if not m:
    sys.exit('prep: the base version %r is not major.minor.patch' % old)
major, minor, _patch = (int(x) for x in m.groups())
minor += 1
if minor > 9:
    major, minor = major + 1, 0
new = '%d.%d.0' % (major, minor)
cur = open('package.json', encoding='utf-8').read()
if json.loads(cur)['version'] != old:
    sys.exit('prep: package.json in the tree is not the base version (%r vs %r)' % (json.loads(cur)['version'], old))
open('package.json', 'w', encoding='utf-8').write(cur.replace('"version": "%s"' % old, '"version": "%s"' % new, 1))
after = json.loads(open('package.json', encoding='utf-8').read())['version']
if after != new or not (major, minor, 0) > tuple(int(x) for x in m.groups()):
    sys.exit('prep: the version written (%r) is not ahead of the base (%r)' % (after, old))
print('prep: version %s -> %s' % (old, new))
PY
TEST="tests/round$N-a-resumed-landing-publishes-its-tag.test.cjs"
[ -f "$TEST" ] || { echo "prep: the round's test is not in the tree: $TEST" >&2; exit 4; }
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w9): every merge path publishes its tag, signed when the box can sign, and a landing that cannot tag records it" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w9): every merge path publishes its tag, signed when the box can sign, and a landing that cannot tag records it" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
Two landings merged today with no tag, no dispatch, no error and no skip line: 13251 (47.1.0) and 13257 (47.2.0). Both lanes
offered a cause and neither was right. The tag code is in the tree at both of their bases, and publish_release() is called on
exactly one of the three merge paths in land.py - the finish path at the end of main(). The other two are in resume(): the
branch that merges a pull request whose first finish was cut before the merge, and the branch that finds the pull request
already merged. That is the route a busy or interrupted landing takes, and the route that had no tag. The resume path printed
what it thought it owed - "the two things it left: delete the branch and read the Pages check" - and a tag was not one of them.

The tag was cut unsigned because a comment in publish_release() asserted that no lane box carries a signing key. That premise
is false: the lane boxes carry /home/sandbox/.ssh/id_ed25519_signing, git signs with it, and the commits signed there read
Verified at GitHub. The tag is signed when the box has a key - git tag -s, then a push of that one ref with the same token every
other call uses - and falls back to the unsigned API tag only when it does not.

And a landing that merges and still cannot publish its tag now writes the version and the merge into rounds/needs-tag.md, as a
commit to the repository. The point is not the missing tag but the silence: two landings merged unnamed and the only record was
a lane remembering.

Proved by driving it: the guard finishes a pull request the stand-in says is already merged with --resume and asserts the tag
object was asked for and the release dispatched; and with the stand-in refusing the tag, the same landing must commit the row
to rounds/needs-tag.md with the version and the merge in it. Red on the base with the resume line quoted, green after.

User-facing: nothing on the page changes. Every version a landing merges is named from now on, including the ones that land
through an interrupted call.
BODY
fi
python3 scripts/mkpatch.py "/tmp/module-$N-tag.py" "$BASE" scripts/land.py tests/fixtures/land-api-stub.py "$TEST" tests/round11138-a-resume-finishes-a-merged-landing.test.cjs "scripts/round-$N-tag-apply.py" "scripts/round-$N-tag-prep.sh" docs/lane-notes/launching.md docs/lane-notes.md package.json rounds/NUMBERS.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files scripts/land.py tests/fixtures/land-api-stub.py $TEST tests/round11138-a-resume-finishes-a-merged-landing.test.cjs scripts/round-$N-tag-apply.py scripts/round-$N-tag-prep.sh docs/lane-notes/launching.md docs/lane-notes.md package.json rounds/NUMBERS.md"
echo "patch /tmp/module-$N-tag.py"
