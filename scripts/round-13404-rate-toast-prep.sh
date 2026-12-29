#!/bin/sh
# Round 13404 (w11): the after-finishing rating card names the video it rates; its confirmation did not.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-rate-toast-prep\.sh$/\1/p')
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
python3 "scripts/round-$N-rate-toast-apply.py" || exit $?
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
TEST="tests/round$N-the-rating-toast-names-the-video.browser.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the rating confirmation names the video

The after-finishing card names the video it rates (13364 gave it that line) and then it closes. The confirmation that replaces
it said only "Rating saved: N/5", and since 13364 the card can outlive its video by up to 20 s - autoplay advances, or the
person starts something else - so by the time the tap lands they are watching a different video and the number is the only thing
left on screen. A rating confirmation that does not say what it confirmed, in the one case where the thing is no longer visible.

Measured on the base (16405fc2) with the card up over an advanced video: the tap writes the finished video's rating and the toast
reads "Rating saved: 5/5" with no name anywhere. Now it reads "Rating saved: 5/5 - <the name the card showed>", using the same
titleFor lookup the card uses, so the two lines cannot disagree.

The badge's own confirmation is untouched: it is tapped on the row it rates, which is on screen.

Guard: tests/round$N-the-rating-toast-names-the-video.browser.cjs loads a favourite with autoplay on, ends it, waits for the app
to advance, reads the name off the card, taps the fifth star and waits for the rating line - it is queued behind whatever else
fires with the tap, and a badge note can take the screen first - then asserts the line equals "Rating saved: 5/5 - " plus that
name and that the store holds the finished video's rating and not the playing one. Red on the base at that equality.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the rating confirmation names the video |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w11): the rating confirmation names the video" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the rating confirmation names the video" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
The after-finishing card names the video it rates and then it closes. The confirmation that replaces it said only "Rating
saved: N/5" - and since 13364 the card can outlive its video by up to 20 s, because autoplay advances or the person starts
something else. So by the time the tap lands they are watching a different video, and the number is the only thing left on
screen: a confirmation that does not say what it confirmed, in the one case where the thing is no longer visible.

Measured on the base (16405fc2) with the card up over an advanced video: the tap writes the finished video's rating and the
toast reads "Rating saved: 5/5" with no name anywhere. It now reads "Rating saved: 5/5 - <the name the card showed>", using
the same titleFor lookup the card uses, so the two lines cannot disagree. The badge's own confirmation is untouched - it is
tapped on the row it rates, which is on screen.

The guard loads a favourite with autoplay on, ends it, waits for the app to advance, reads the name off the card, taps the
fifth star and waits for the rating line (it is queued behind whatever else fires with the tap - a badge note can take the
screen first), then asserts the line equals "Rating saved: 5/5 - " plus that name and that the store holds the finished
video's rating and not the playing one. Red on the base at that equality.

User-facing: the "Rating saved" note after a star tap now says which video it rated, which matters when autoplay has already
moved on.
BODY
fi
BUNDLE_NEW=$(sed -n '2p' "/tmp/round-$N-bundle.txt")
[ -n "$BUNDLE_NEW" ] || { echo "prep: the apply did not record the bundle names" >&2; exit 6; }
FILES="index.html scripts/bundles.manifest $BUNDLE_NEW package.json $TEST scripts/round-$N-rate-toast-apply.py scripts/round-$N-rate-toast-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-rate-toast.py" "$BASE" $FILES "$OLD_BUNDLE" >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $OLD_BUNDLE"
echo "patch /tmp/module-$N-rate-toast.py"
