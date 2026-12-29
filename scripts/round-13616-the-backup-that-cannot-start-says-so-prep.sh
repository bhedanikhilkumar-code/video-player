#!/bin/sh
# Round 13616 (w11): the backup that cannot start says so.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-the-backup-that-cannot-start-says-so-prep\.sh$/\1/p')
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
python3 "scripts/round-$N-the-backup-that-cannot-start-says-so-apply.py" || exit $?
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
TEST="tests/round$N-the-backup-that-cannot-start-says-so.browser.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<'LANENOTE'

## Round 13616 (w11): the backup that cannot start says so

A backup is the one thing in this app a person trusts with their whole library, and the card that reports it did not read
whether the file left. vpSaveBackup282() built the blob, called URL.createObjectURL, clicked the link and then set the card's
text unconditionally - no try, no checked return - and its listener was the bare function, so a throw escaped it. Measured on
the base through the app's own #libExport button, twice in one session: a healthy backup left "Backup saved (0 queued, 0
favourites, 0 playlists). History included: 1."; with URL.createObjectURL made to throw, nothing was written, the page threw
"blocked", and the card still read the identical sentence. A person reads that and believes the library is safe.

The comparison that makes it a defect rather than a taste: the favourite path in this same app, in the same run, refuses
honestly - "Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup." So the
storage path holds one standard and the download path held another; this round gives the backup path the storage path's
standard. The download is now started inside a try, and the saved line is written only once it has started; a failure names
itself and points at the copy button, which is the app's other way to take a backup off the device.

Guard: tests/round13616-the-backup-that-cannot-start-says-so.browser.cjs holds both halves and prints a PASS line naming what
it proved. A backup that starts still reports it saved and reports no failure; a backup whose download cannot start leaves no
saved claim on the card, names the refusal, and throws nothing out of the listener; a later healthy backup reports itself
again, so the refusal is not sticky. Red on the base at "a backup that never left must not leave the card saying it saved one:
\"Backup saved (0 queued, 0 favourites, 0 playlists). History included: 1.\"".

Named for a later round, not fixed here: the 4 s automatic backup calls the same function inside a bare catch and then toasts
"Backup downloaded automatically." whether or not a file left - the same false confirmation with a timer instead of a click,
and it is worse because nobody clicked anything. That is its own surface and its own commit.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the backup that cannot start says so |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w11): the backup that cannot start says so" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w11): the backup that cannot start says so" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<'BODY'
The backup card reported a backup without reading whether the file left. vpSaveBackup282() built the blob, called
URL.createObjectURL, clicked the link and then set the card's text unconditionally - no try, no checked return - and its
listener was the bare function, so a throw escaped it.

Measured on the base through the app's own #libExport button, twice in one session: a healthy backup left "Backup saved
(0 queued, 0 favourites, 0 playlists). History included: 1."; with URL.createObjectURL made to throw, nothing was written,
the page threw "blocked", and the card still read the identical sentence. A person reads that and believes their library is
safe when it is not.

The comparison that makes this a defect: the favourite path in the same app, in the same run, refuses honestly - "Could not
save: browser storage is full or blocked. Your latest changes may be lost - export a backup." Two paths, two standards; the
download path now holds the storage path's.

The download is started inside a try and the saved line is written only once it has started. A failure names itself and points
at the copy button, the app's other way to take a backup off the device.

The guard holds both halves: a backup that starts still reports it saved and reports no failure; a backup whose download
cannot start leaves no saved claim on the card, names the refusal, and throws nothing out of the listener; a later healthy
backup reports itself again. Red on the base at "a backup that never left must not leave the card saying it saved one:
\"Backup saved (0 queued, 0 favourites, 0 playlists). History included: 1.\"".

Named for a later round, not fixed here: the 4 s automatic backup calls the same function and toasts "Backup downloaded
automatically." whether or not a file left. Same false confirmation, with a timer instead of a click.

User-facing: when a backup cannot be downloaded, the card says so instead of claiming it was saved, and points at the copy
button.
BODY
fi
BUNDLE_NEW=$(sed -n '2p' "/tmp/round-$N-bundle.txt")
[ -n "$BUNDLE_NEW" ] || { echo "prep: the apply did not record the bundle names" >&2; exit 6; }
FILES="index.html scripts/bundles.manifest $BUNDLE_NEW package.json $TEST scripts/round-$N-the-backup-that-cannot-start-says-so-apply.py scripts/round-$N-the-backup-that-cannot-start-says-so-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-backup-cannot-start.py" "$BASE" $FILES "$OLD_BUNDLE" >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $OLD_BUNDLE"
echo "patch /tmp/module-$N-backup-cannot-start.py"
