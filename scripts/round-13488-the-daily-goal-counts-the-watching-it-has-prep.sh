#!/bin/sh
# Round 13488 (w11): the daily goal counts the watching it has.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-the-daily-goal-counts-the-watching-it-has-prep\.sh$/\1/p')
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
python3 "scripts/round-$N-the-daily-goal-counts-the-watching-it-has-apply.py" || exit $?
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
TEST="tests/round$N-the-daily-goal-counts-the-watching-it-has.browser.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<'LANENOTE'

## Round $N (w11): the daily goal counts the watching it has

The daily goal line floored today's seconds before it asked whether the day held anything, so a day holding 0.4 s of watching
read "Today's goal: No watching / 15 min (0%)" while the Today line right above it read "Today: under a minute" about the same
watching. Round 9606's rule - watching that floors to no whole second is "under a minute", never "No watching" - reached the
panel, its chart, the calendar and the saved files, and rounds 13425, 13427, 13434, 13456 and 13481 gave it to the week card,
the month card, the Month report, the Data estimate and the weekly goal line. This is the daily goal line, the last surface of
the pair.

Measured on the base through the app's own path (the app's own play counter and its own accrual, 0.4 s of watching): the panel
reads "Today: under a minute" and the goal line read "Today's goal: No watching / 15 min (0%)". The day is read in raw seconds
now and floored once for the figure, so a part-second day says "under a minute", and a day of whole seconds still prints its
time.

Guard: tests/round$N-the-daily-goal-counts-the-watching-it-has.browser.cjs sets a 15 min daily goal, plays a video, adds the
sub-second watching through the app's own accrual, repaints through the app's own language registry and asserts the panel
calls that state "under a minute" while the goal line does not deny it - then adds whole seconds and asserts the line reads
"Today's goal: 3 sec / 15 min (0%)". Red on the base at "the daily goal does not deny a day it watched ... It read: \"Today's
goal: No watching / 15 min (0%)\"".

### Restart checklist for this box (main asked for it after the 2026-12-23 10:10 restart)

A box restart is silent and three things go with it. Check all three before the first landing after one:

1. The repo's git identity. \`git config user.email\` and \`git config user.name\` in the worktree come back as
   \`Instinct Agent <agent@instinct.com>\`, and the gate refuses the landing on it: "the author a commit would record is
   'Instinct Agent <agent@instinct.com>' ... a commit under the wrong address is not the owner's". Restore with
   \`git config user.name "Bheda Nikhilkumar"\` and
   \`git config user.email "226649017+bhedanikhilkumar-code@users.noreply.github.com"\`.
2. The token file. It lives in the box that runs the landing (git, node_modules) at
   /home/sandbox/.vault/github-video-player-repo-token-fa21ce/password, not in the small tools box; reading it from there
   looks exactly like a lost token and is not one.
3. /tmp is wiped. The clone and the playwright install belong under /workspace (they survive), not /tmp (they do not).
4. A landing that preps in this clone can hang for eight minutes in `git reset --hard` with rchar 32 KB and wchar 0 in
   /proc/<pid>/io: a stalled promisor blob request, not a slow disk. Kill it, remove .git/index.lock, and read the io
   counters to tell a hung reset from a live landing. Restarts seen on 2026-12-23: 06:46, 07:32, 10:49, 11:21.
5. A box's storage can fail a static check with "EIO: i/o error, read" inside scripts/ci-static.test.cjs. That reads like a
   code failure in the gate's summary and is not one: read the error line before the verdict.

### The sparse clone, measured on 2026-12-23 (round 13481 landed from one)

The full clone is 818 MB and 92% of it is the history of patch modules (scripts/ 751.9 MB of 818; tests/ 43.8 MB; the app
bundles only 14 MB). A sparse clone cuts it to 144 MB and turns the reset from a hang into about a second:

    git clone --filter=blob:none --no-checkout https://github.com/bhedanikhilkumar-code/video-player <dir>
    cd <dir> && git sparse-checkout set --no-cone '/tests/' '/scripts/' '!/scripts/patch-*.py' '/docs/' '/rounds/' \
        '/.github/' '/assets/' '/server/' '/*'
    git checkout

Measured: clone and checkout 16 s; resets 42 ms to 1550 ms across gaps up to 30 commits; the full clone on the same tips
hung past eight minutes. The gate needs every path above - the root files whole (ci-static reads manifest.webmanifest), the
.github workflows (the CI shard check), assets/ and server/ (the package-build check), and acorn on NODE_PATH, which this box
keeps in /workspace/vp-test-tools/node_modules. With those, all 135 static checks pass and a landing from the sparse tree
completed: gate OK, 27 guards, PR #5685.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the daily goal counts the watching it has |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w11): the daily goal counts the watching it has" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the daily goal counts the watching it has" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<'BODY'
The daily goal line floored today's seconds before it asked whether the day held anything, so a day holding 0.4 s of watching
read "Today's goal: No watching / 15 min (0%)" while the Today line right above it read "Today: under a minute" about the same
watching.

Round 9606's rule - watching that floors to no whole second is "under a minute", never "No watching" - reached the panel, its
chart, the calendar and the saved files, and rounds 13425, 13427, 13434, 13456 and 13481 gave it to the week card, the month
card, the Month report, the Data estimate and the weekly goal line. This is the daily goal line, the last surface of the pair.

Measured through the app's own path - one play and 0.4 s of watching - the panel reads "Today: under a minute" and the goal
line read "Today's goal: No watching / 15 min (0%)". The day is read in raw seconds now and floored once for the figure, so a
part-second day says "under a minute" and a day of whole seconds still prints its time.

The guard sets a 15 min daily goal, plays a video, adds the sub-second watching, repaints through the app's own language
registry and asserts the panel calls that state "under a minute" while the goal line does not deny it - then adds whole
seconds and asserts the line reads "Today's goal: 3 sec / 15 min (0%)". Red on the base at "the daily goal does not deny a
day it watched ... It read: \"Today's goal: No watching / 15 min (0%)\"".

The lane note also carries the restart checklist main asked for: the repo's git identity, the token file's box, and /workspace
over /tmp for anything expensive.

User-facing: the daily goal now says "under a minute" for a day you watched a little, instead of "No watching".
BODY
fi
BUNDLE_NEW=$(sed -n '2p' "/tmp/round-$N-bundle.txt")
[ -n "$BUNDLE_NEW" ] || { echo "prep: the apply did not record the bundle names" >&2; exit 6; }
FILES="index.html scripts/bundles.manifest $BUNDLE_NEW package.json $TEST scripts/round-$N-the-daily-goal-counts-the-watching-it-has-apply.py scripts/round-$N-the-daily-goal-counts-the-watching-it-has-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-daily-goal.py" "$BASE" $FILES "$OLD_BUNDLE" >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $OLD_BUNDLE"
echo "patch /tmp/module-$N-daily-goal.py"
