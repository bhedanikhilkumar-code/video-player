#!/bin/sh
# 16081 (w11): the three row guards wait for the controls panel instead of a fixed 2400 ms.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-guard-wait-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  rm -f "$f"
done
BASE="$(git rev-parse HEAD)"
python3 "scripts/round-$N-apply.py" "$N" || exit $?
T1="tests/round12955-the-own-subtitle-row-says-the-previous-file-is-kept.browser.cjs"
T2="tests/round12963-the-own-subtitle-row-counts-a-timing-it-cannot-read.browser.cjs"
for t in "$T1" "$T2"; do
  [ -f "$t" ] || { echo "prep: the guard is not in the tree: $t" >&2; exit 4; }
  grep -q "'#controls:not(\[hidden\])'" "$t" || { echo "prep: $t does not wait for the panel" >&2; exit 5; }
done
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the row guards wait for the panel, not for 2400 ms

tests/round12955 and round12963 picked a file into the controls panel 2.4 s after a link was loaded. Measured
on the base today with the fake player and no player events at all, the panel opens by itself at 2158 ms, 3703 ms and
2928 ms on three loads - so on the slow one the pick ran before the panel existed and Playwright said "waiting for
locator('#subFile314')", which reads exactly like the app having lost the row. 12955 passed in the same minute 12963 and
12964 failed on the same line: a race, not a defect.

The fix is to wait for the thing the test needs: '#controls:not([hidden])', the same signal a person sees. The fixed
2400 ms stays only as the settle it always was.

The rule this cost, for the fleet: after a fixed ms wait, reading anything that depends on decode or layout is the
loudest false red in this repo - wait on the real signal (the panel's hidden attribute, videoHeight, duration), never on
a number of milliseconds that happened to be enough on an idle box.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the row guards wait for the panel |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
FILES="$T1 $T2 scripts/round-$N-apply.py scripts/round-$N-guard-wait-prep.sh docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-guard-wait.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete "
echo "patch /tmp/module-$N-guard-wait.py"
