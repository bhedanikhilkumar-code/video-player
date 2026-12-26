#!/bin/sh
# Prep for the library lane's automatic-backup round. It claims its number at the moment it acts, renames every file of
# the round to that number, guarantees the tree carries only this round, and prints its plan on every run.
#
#   sh scripts/round-12728-autobkgate-prep.sh [BASE_SHA] [NUMBER]
#
# With no NUMBER it claims one itself: python3 scripts/land.py --number --lane library. Pass the number instead when the
# lane has already claimed one; the claim and the landing must name the same lane (--lane library).
set -e
cd "$(dirname "$0")/.."
git fetch origin main --quiet || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard "$BASE" >/dev/null
for f in app-1.*.js; do git cat-file -e "$BASE:$f" 2>/dev/null || { echo "prep: removing stray bundle $f" >&2; rm -f "$f"; }; done
git ls-files --others --exclude-standard | while IFS= read -r f; do
  case "$f" in
    scripts/round-12728-autobkgate-apply.py|scripts/round-12728-autobkgate-prep.sh) continue ;;
    tests/round12728-the-automatic-backup-waits-for-saved-videos.browser.cjs) continue ;;
    scripts/round-*-autobkgate-apply.py|scripts/round-*-autobkgate-prep.sh|tests/round*-the-automatic-backup-waits-for-saved-videos.browser.cjs) echo "prep: removing leftover $f" >&2; rm -f "$f" ;;
  esac
done
NUMF=/tmp/library-number.txt
N="${2:-}"
if [ -z "$N" ] && [ -f "$NUMF" ]; then N=$(cat "$NUMF" 2>/dev/null || true); fi
if [ -n "$N" ] && git ls-remote --exit-code origin "refs/claims/$N" >/dev/null 2>&1; then
  echo "prep: reusing this lane's claim on $N" >&2
elif [ -z "$N" ]; then
  python3 scripts/land.py --number --lane library > /tmp/library-claim.txt 2>&1 || true
  N=$(grep -E '^[0-9]+$' /tmp/library-claim.txt | tail -1)
  [ -n "$N" ] || { echo "prep: no number claimed - read /tmp/library-claim.txt" >&2; exit 4; }
  echo "prep: claimed $N" >&2
fi
printf '%s' "$N" > "$NUMF"
if [ -f scripts/round-12728-autobkgate-apply.py ] && [ ! -f "scripts/round-$N-autobkgate-apply.py" ]; then
  sed "s/@N@/$N/g" scripts/round-12728-autobkgate-apply.py > "scripts/round-$N-autobkgate-apply.py"
  rm -f scripts/round-12728-autobkgate-apply.py
fi
if [ -f tests/round12728-the-automatic-backup-waits-for-saved-videos.browser.cjs ] && [ ! -f "tests/round$N-the-automatic-backup-waits-for-saved-videos.browser.cjs" ]; then
  sed "s/@N@/$N/g" tests/round12728-the-automatic-backup-waits-for-saved-videos.browser.cjs > "tests/round$N-the-automatic-backup-waits-for-saved-videos.browser.cjs"
  rm -f tests/round12728-the-automatic-backup-waits-for-saved-videos.browser.cjs
fi
if [ -f "/tmp/msg-$N.txt" ] && [ -f "/tmp/title-$N.txt" ] && [ -f "/tmp/body-$N.txt" ]; then :; else
  printf '%s\n' "Round $N: the automatic backup waits for the videos its line names" > "/tmp/msg-$N.txt"
  cat >> "/tmp/msg-$N.txt" <<MSG

The Automatic backup row says: "When the last backup is that old, the app downloads a new backup file by itself. It waits
until you have saved at least three videos." Measured on the tip, with a weekly schedule set, no backup ever made and no
lists at all: three notes on three videos downloaded a backup file by itself, and three saved moments did the same. The
gate asked bkCount(), which counts a video for being in a list, for being inside a playlist, and again for having a note
or a moment, so the sentence's "saved at least three videos" was not what the schedule waited for.

The schedule's gate counts the saved rows the sentence names now - queue, favourites, Watch later and the videos inside
playlists. Three notes and no lists wait, three moments wait, two saved videos and a note wait, and three saved videos
still download the file by themselves. The reminder card keeps the wider count: its sentence is about this device holding
data at all, and a device whose only data is notes still needs the nudge, so the guard holds that half too.

Red first: tests/round$N-the-automatic-backup-waits-for-saved-videos.browser.cjs fails on the base with "three notes and
no saved videos download no backup by itself" and keeps three saved videos as its control.
MSG
  printf '%s\n' "Round $N (library lane): the automatic backup waits for the videos its line names" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
The Automatic backup row promises a gate: "It waits until you have saved at least three videos." Measured on the tip with
a weekly schedule, no lists and three notes, the app downloaded a backup file by itself; three saved moments did the same.

The schedule's gate counts saved videos now (queue, favourites, Watch later, and the videos inside playlists). The
reminder card keeps its wider count, because its sentence is about this device holding data at all, and a device whose
only data is notes still needs that nudge - the guard holds both halves.

Red first: the new guard fails on the base at "three notes and no saved videos download no backup by itself", and keeps
three saved videos downloading the file as its control.
BODY
fi
if [ -f scripts/round-12728-autobkgate-prep.sh ] && [ ! -f "scripts/round-$N-autobkgate-prep.sh" ]; then
  sed "s/12728/$N/g" scripts/round-12728-autobkgate-prep.sh > "scripts/round-$N-autobkgate-prep.sh"
  rm -f scripts/round-12728-autobkgate-prep.sh
fi
python3 "scripts/round-$N-autobkgate-apply.py" || exit $?
sh scripts/check-bundles.sh --write . >/dev/null
OLDB=$(git ls-tree --name-only "$BASE" | grep '^app-1\.' | head -1)
python3 scripts/mkpatch.py "/tmp/module-$N.py" "$BASE" index.html scripts/bundles.manifest "$OLDB" "$(ls app-1.*.js)" "scripts/round-$N-autobkgate-apply.py" "scripts/round-$N-autobkgate-prep.sh" "tests/round$N-the-automatic-backup-waits-for-saved-videos.browser.cjs" docs/lane-notes/library.md docs/lane-notes.md rounds/NUMBERS.md >/dev/null
python3 scripts/strip-basefile.py "/tmp/module-$N.py" "$OLDB" || true
echo "base $BASE"
echo "files index.html scripts/bundles.manifest $(ls app-1.*.js) scripts/round-$N-autobkgate-apply.py scripts/round-$N-autobkgate-prep.sh tests/round$N-the-automatic-backup-waits-for-saved-videos.browser.cjs docs/lane-notes/library.md docs/lane-notes.md rounds/NUMBERS.md"
echo "delete $OLDB"
echo "patch /tmp/module-$N.py"
