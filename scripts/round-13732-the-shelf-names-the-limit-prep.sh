#!/bin/sh
# Round 13732 (w11): the shelf names the limit it refused for.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-the-shelf-names-the-limit-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  rm -f "$f"
done
BASE="$(git rev-parse HEAD)"
OLD_BUNDLE=$(ls app-1.*.js | head -1)
python3 "scripts/round-$N-the-shelf-names-the-limit-apply.py" || exit $?
BASEVER=$(python3 -c "import json;print(json.load(open('package.json'))['version'])")
NEWVER=$(python3 - "$BASEVER" <<'PY'
import sys
major, minor, patch = [int(x) for x in sys.argv[1].split('.')]
print('%d.%d.%d' % ((major + 1, 0, 0) if minor >= 9 else (major, minor + 1, 0)))
PY
)
python3 - "$NEWVER" <<'PY'
import json, sys
p = 'package.json'
raw = open(p, encoding='utf8').read()
old = json.loads(raw)['version']
new = sys.argv[1]
if new == old:
    raise SystemExit('prep: the version is already ' + old)
if [int(x) for x in new.split('.')] <= [int(x) for x in old.split('.')]:
    raise SystemExit('prep: refusing to write a version that is not ahead of the base (' + old + ' -> ' + new + ')')
open(p, 'w', encoding='utf8').write(raw.replace('"version": "%s"' % old, '"version": "%s"' % new, 1))
now = json.load(open(p))['version']
if now != new:
    raise SystemExit('prep: wrote ' + now + ' but meant ' + new)
print('prep: version ' + old + ' -> ' + now)
PY
TEST="tests/round$N-the-shelf-names-the-limit.browser.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<'LANENOTE'

## Round 13732 (w11): the shelf names the limit it refused for

The offline shelf refused a file past its cap with "Choose audio or video files within the shelf limits" - true, and useless to
someone who has to work out which of three limits they hit (250 MB in total, 100 MB for one file, 20 files). The refusal now
names the limit and the arithmetic.

Measured on the base first, with real 90 MB files fed through the shelf's own input: 90 MB gives "Offline files: 1 · 90.0 MB of
250 MB"; a second gives "2 · 180.0 MB of 250 MB"; a third, which would make 270 MB, leaves the shelf at 2 · 180.0 MB with both
copies intact and the status line "Saved: 0. Already saved: 0. Not saved: 1. Choose audio or video files within the shelf
limits...". So the cap is enforced, nothing is evicted, nothing overshoots, and the card that owns the number is the one that
reports the refusal - which is the good half and stays.

The sentence now reads "That file is 90.0 MB and the shelf has 70.0 MB free of its 250 MB." when the total is what stopped it,
"The shelf holds 20 files at most and it already holds 20." at the file count, and "That file is 110.0 MB and one file can be at
most 100 MB." for the per-file cap, with the empty-file and wrong-type cases named too. Each is followed by the existing "Remove
a copy and try again. Originals are unchanged."

Guard: tests/round13732-the-shelf-names-the-limit.browser.cjs writes two 90 MB files, feeds them, feeds a third and asserts the
status line names the 250 MB total and the free space; then feeds a 110 MB file on a clean shelf and asserts the 100 MB per-file
limit is named. Red on the base at the first assertion, where the line says only "within the shelf limits".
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the shelf names the limit it refused for |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
printf '%s\n' "Round $N (w11): the shelf names the limit it refused for" > "/tmp/msg-$N.txt"
printf '%s\n' "Round $N (w11): the shelf names the limit it refused for" > "/tmp/title-$N.txt"
cat > "/tmp/body-$N.txt" <<'BODY'
The offline shelf refused a file past its cap with "Choose audio or video files within the shelf limits" - true, and useless to
someone who has to work out which of three limits they hit: 250 MB in total, 100 MB for one file, or 20 files.

Measured on the base first, with real 90 MB files fed through the shelf's own input: 90 MB gives "Offline files: 1 · 90.0 MB of
250 MB"; a second gives "2 · 180.0 MB of 250 MB"; a third, which would make 270 MB, leaves the shelf at 2 · 180.0 MB with both
copies intact and the status line "Saved: 0. Already saved: 0. Not saved: 1. Choose audio or video files within the shelf
limits...". The cap is enforced, nothing is evicted, nothing overshoots, and the card that owns the number is the one that reports
the refusal. That half stays.

The refusal now names the limit and the arithmetic: "That file is 90.0 MB and the shelf has 70.0 MB free of its 250 MB." for the
total, "The shelf holds 20 files at most and it already holds 20." for the count, "That file is 110.0 MB and one file can be at
most 100 MB." for the per-file cap, and the empty-file and wrong-type cases named too. Each keeps the existing "Remove a copy and
try again. Originals are unchanged."

The guard writes two 90 MB files, feeds them, feeds a third, and asserts the status line names the 250 MB total and the free
space; then a 110 MB file on a clean shelf and asserts the 100 MB per-file limit is named. Red on the base at the first
assertion.

User-facing: when a file is too big for the offline shelf, the shelf says which limit stopped it and by how much.
BODY
BUNDLE_NEW=$(sed -n '2p' "/tmp/round-$N-bundle.txt")
[ -n "$BUNDLE_NEW" ] || { echo "prep: the apply did not record the bundle names" >&2; exit 6; }
FILES="index.html scripts/bundles.manifest $BUNDLE_NEW package.json $TEST scripts/round-$N-the-shelf-names-the-limit-apply.py scripts/round-$N-the-shelf-names-the-limit-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-shelf-limit.py" "$BASE" $FILES "$OLD_BUNDLE" >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $OLD_BUNDLE"
echo "patch /tmp/module-$N-shelf-limit.py"
