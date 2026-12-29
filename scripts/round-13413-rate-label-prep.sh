#!/bin/sh
# Round 13413 (w11): the rating card names the video to a screen reader, not just to the eye.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-rate-label-prep\.sh$/\1/p')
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
python3 "scripts/round-$N-rate-label-apply.py" || exit $?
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
TEST="tests/round$N-the-rating-card-names-its-video-to-a-reader.browser.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the card names its video to a screen reader

13364 gave the after-finishing card a visible line naming the video it rates. Its accessible name stayed "Rate this video" -
the same words for whatever is playing - and since the card can outlive its video (autoplay advances, or the person starts
something else) that is exactly the ambiguity the visible name was added to remove. A screen reader heard "Rate this video, 1
star" with no video named.

Measured on the base (8c613e06) with the card up for "Fav A" and oEmbed stubbed out so the name comes from the saved row: the
visible name read "Fav A", the dialog's aria-label read "Rate this video". Now the label is "Rate this video - Fav A", using
the same titleFor lookup as the visible line, and the stars inherit it from the dialog.

Guard: tests/round$N-the-rating-card-names-its-video-to-a-reader.browser.cjs seeds a favourite named "Fav A", aborts the
oEmbed request so the title can only come from the library row, ends the video, and asserts the card's visible name, its five
stars, and that the dialog's aria-label equals "Rate this video - Fav A". Red on the base with "Rate this video".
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the card names its video to a screen reader |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w11): the card names its video to a screen reader" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the card names its video to a screen reader" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
13364 gave the after-finishing card a visible line naming the video it rates. Its accessible name stayed "Rate this video" -
the same words for whatever is playing - and since the card can outlive its video (autoplay advances, or the person starts
something else) that is exactly the ambiguity the visible name was added to remove. A screen reader heard "Rate this video, 1
star" with no video named, which is the one thing a person cannot check for themselves.

Measured on the base (8c613e06) with the card up for "Fav A" and the oEmbed request aborted so the name can only come from the
saved row: the visible name read "Fav A", the dialog's aria-label read "Rate this video". Now the label is "Rate this video -
Fav A", built from the same titleFor lookup as the visible line, so the two cannot disagree, and the stars inherit it from the
dialog.

The guard seeds a favourite named "Fav A", aborts oEmbed, ends the video and asserts the visible name, the five stars and that
the dialog's aria-label equals "Rate this video - Fav A". Red on the base with "Rate this video".

User-facing: the star card after a favourite finishes now announces which video it is for, instead of the same words for
whatever is playing.
BODY
fi
BUNDLE_NEW=$(sed -n '2p' "/tmp/round-$N-bundle.txt")
[ -n "$BUNDLE_NEW" ] || { echo "prep: the apply did not record the bundle names" >&2; exit 6; }
FILES="index.html scripts/bundles.manifest $BUNDLE_NEW package.json $TEST scripts/round-$N-rate-label-apply.py scripts/round-$N-rate-label-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-rate-label.py" "$BASE" $FILES "$OLD_BUNDLE" >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $OLD_BUNDLE"
echo "patch /tmp/module-$N-rate-label.py"
