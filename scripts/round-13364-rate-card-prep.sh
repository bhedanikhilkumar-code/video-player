#!/bin/sh
# Round 13364 (w11): the after-finishing rating card is on screen for 0.4 s whenever autoplay is on.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-rate-card-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
# Main, 08:04: the prep fetches main itself, so a base that moves while the gate runs stops being a conflict - the
# re-apply inside the lock lands on whatever main is then. The reset is BEFORE the fix, never after, or the round is
# applied twice. Untracked bundles an earlier round left behind are dropped here; tracked ones are never touched, because
# they are the base's own bundles and deleting them is what made check-bundles report three missing.
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  rm -f "$f"
done
BASE="$(git rev-parse HEAD)"
VP_ROUND="$N" python3 "scripts/round-$N-rate-card-apply.py" || exit $?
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
TEST="tests/round$N-the-rate-card-survives-autoplay.browser.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the after-finishing rating card survives autoplay

When a favourite video ends unrated, a small glass card offers five stars. Its own comment promises it stays "for a few
seconds" - but the app's autoplay starts the next video the instant this one ends, that start reaches the shared player-state
hook with st === 1, and the hook removed the card. Measured on the base with autoplay on (the default): the card appears at
the end and is gone 390 ms later, so a person with default settings can never reach a star. The prompt was written for a
setting most people do not have.

The card keeps its own life now - Not now, or the 20 s timer - when the app moves on by itself, and it names the video it
rates, so a tap while the next video plays cannot be read as a rating for that one. It still goes the moment the video it is
rating starts playing again, and a tap still rates the video that finished: the guard asserts the store holds
{"dQw4w9WgXcQ":4} and nothing for the video now playing.

Guard: tests/round$N-the-rate-card-survives-autoplay.browser.cjs loads a favourite with autoplay on, ends it, waits for the
app to build the next video's player, and asserts the card is still up 1.2 s later, names the finished video, rates that
video when a star is tapped, and still dismisses on Not now. Red on the base at "the rating card is still up 1.2 s after
autoplay moved to the next video", green with this.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the rate card survives autoplay |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w11): the rate card survives autoplay the app already has" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the rate card survives autoplay the app already has" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
When a favourite video ends unrated, a small glass card offers five stars. Its own comment promises it stays "for a few
seconds". It did not: the app's autoplay starts the next video the instant this one ends, that start reaches the shared
player-state hook, and the hook removed the card.

Measured on the base with autoplay on, which is the default: the card appears at the end and is gone 390 ms later. The
prompt was written for a setting most people do not have - the whole feature was unreachable for anyone who left autoplay
alone.

The card keeps its own life now (Not now, or the 20 s timer) when the app moves on by itself, and it names the video it
rates, so a tap while the next video plays cannot be read as a rating for that one. It still goes the moment the video it is
rating starts playing again, and a tap still rates the video that finished: the guard asserts the store holds
{"dQw4w9WgXcQ":4} and nothing for the video now playing.

The guard loads a favourite with autoplay on, ends it, waits for the app to build the next video's player, and asserts the
card is still up 1.2 s later, names the finished video, rates that video when a star is tapped, and still dismisses on Not
now. Red on the base at "the rating card is still up 1.2 s after autoplay moved to the next video"; green with this.

User-facing: after a favourite finishes, the star card now stays up long enough to tap even with autoplay on, and it says
which video you are rating.
BODY
fi
BUNDLE_OLD=$(sed -n '1p' "/tmp/round-$N-bundle.txt")
BUNDLE_NEW=$(sed -n '2p' "/tmp/round-$N-bundle.txt")
[ -n "$BUNDLE_OLD" ] && [ -n "$BUNDLE_NEW" ] || { echo "prep: the apply did not record the bundle names" >&2; exit 6; }
FILES="index.html scripts/bundles.manifest $BUNDLE_NEW package.json $TEST scripts/round-$N-rate-card-apply.py scripts/round-$N-rate-card-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-rate-card.py" "$BASE" $FILES "$BUNDLE_OLD" >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $BUNDLE_OLD"
echo "patch /tmp/module-$N-rate-card.py"
