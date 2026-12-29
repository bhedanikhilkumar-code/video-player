#!/bin/sh
# Round 13619 (w11): the automatic backup says when it could not save one.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-the-automatic-backup-says-when-it-could-not-prep\.sh$/\1/p')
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
python3 "scripts/round-$N-the-automatic-backup-says-when-it-could-not-apply.py" || exit $?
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
TEST="tests/round$N-the-automatic-backup-says-when-it-could-not.browser.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<'LANENOTE'

## Round 13619 (w11): the automatic backup says when it could not save one

Round 13616 gave the clicked backup path the storage path's standard: the download is started inside a try and the saved
line is written only once it has. This is the same function on its other caller, and it is worse there because nobody
clicks. The 4 s automatic backup (vp-autobk.v1 = "7" or "30", at least three saved videos, no backup newer than that
window) called vpSaveBackup282() inside a bare catch and then toasted "Backup downloaded automatically." whatever happened.
A person who never touched the app was told their library had been saved, and the record that a backup was made was
written for a file that never left - so the reminder then stayed quiet for a week.

Measured on the base (which already carried 13616): three videos in the queue, vp-autobk.v1 = "7", the record cleared, then
URL.createObjectURL made to throw before the timer ran. The toast read "Backup downloaded automatically." and
vp-backup-last.v1 was written.

The timer now reads what the save reports. When it did not start, the toast names the refusal and points at the library,
and the record that a backup was made is not written - the reminder stays honest instead of being snoozed by a backup that
did not happen.

Guard: tests/round13619-the-automatic-backup-says-when-it-could-not.browser.cjs holds both halves and prints a PASS line
naming what it proved. An automatic backup that starts still toasts the download and records it; one that cannot start
toasts the refusal, leaves no saved claim on the card, and writes no record. Red on the base at "an automatic backup that
never left must not say it downloaded: \"Backup downloaded automatically.\"".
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the automatic backup says when it could not save one |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w11): the automatic backup says when it could not save one" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the automatic backup says when it could not save one" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<'BODY'
The automatic backup told the person their library was saved whether or not a file left the device. Round 13616 fixed the
clicked backup path, where the card set "Backup saved" unconditionally after clicking the link; this is the same function on
its other caller, and it is worse there because nobody clicks.

The 4 s timer (vp-autobk.v1 = "7" or "30", at least three saved videos, no backup newer than that window) called the save
inside a bare catch and then toasted "Backup downloaded automatically." whatever happened. Measured on the base: three videos
in the queue, the automatic backup on weekly, the record cleared, URL.createObjectURL made to throw before the timer ran - the
toast read "Backup downloaded automatically." and the record that a backup was made was written for a file that never left, so
the reminder then stayed quiet for a week.

The timer now reads what the save reports. When the download did not start, the toast names the refusal and points at the
library, and no record is written.

The guard holds both halves: an automatic backup that starts still toasts the download and records it; one that cannot start
toasts the refusal, leaves no saved claim on the card, and writes no record. Red on the base at "an automatic backup that
never left must not say it downloaded: \"Backup downloaded automatically.\"".

User-facing: when the automatic backup cannot be downloaded, the app says so instead of telling you your library is safe.
BODY
fi
BUNDLE_NEW=$(sed -n '2p' "/tmp/round-$N-bundle.txt")
[ -n "$BUNDLE_NEW" ] || { echo "prep: the apply did not record the bundle names" >&2; exit 6; }
FILES="index.html scripts/bundles.manifest $BUNDLE_NEW package.json $TEST scripts/round-$N-the-automatic-backup-says-when-it-could-not-apply.py scripts/round-$N-the-automatic-backup-says-when-it-could-not-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-auto-backup-honest.py" "$BASE" $FILES "$OLD_BUNDLE" >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $OLD_BUNDLE"
echo "patch /tmp/module-$N-auto-backup-honest.py"
