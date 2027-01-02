#!/bin/sh
# 17117 (w11): pause-at-moments refuses on a file that can never have a moment.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-pausemarks-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
BASE="${VP_TREE_BASE:-${VP_BASE:-$(git rev-parse HEAD)}}"
# Round 16927 (w11): always prefer the live tip, even when the lander hands this prep the base it started with - a
# re-apply inside the lock was handed the older base twice and the gate refused the tree as behind the tip.
TIP=$(git rev-parse origin/main)
if [ "$BASE" != "$TIP" ] && git merge-base --is-ancestor "$BASE" "$TIP" 2>/dev/null; then BASE="$TIP"; fi
git reset --hard --quiet "$BASE"
OLDS=$(git show HEAD:index.html | grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' | sort -u | tr '\n' ' ')
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  rm -f "$f"
done
for d in /tmp/land-tooling-*; do
  [ -d "$d" ] || continue
  find "$d" -maxdepth 0 -mmin +45 -exec rm -rf {} + 2>/dev/null || true
done
BASE="$(git rev-parse HEAD)"
python3 "scripts/round-$N-pausemarks-apply.py" "$N" || exit $?
NEWS=$(grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' index.html | sort -u | tr '\n' ' ')
[ "$NEWS" != "$OLDS" ] || { echo "prep: no bundle was rewritten" >&2; exit 5; }
DEL=""
for f in $OLDS; do
  case " $NEWS " in *" $f "*) ;; *) DEL="$DEL $f" ;; esac
done
DEL=$(printf '%s' "$DEL" | sed 's/^ *//;s/ *$//')
CHANGED=""
for f in $NEWS; do
  case " $OLDS " in *" $f "*) ;; *) CHANGED="$CHANGED $f" ;; esac
done
CHANGED=$(printf '%s' "$CHANGED" | sed 's/^ *//;s/ *$//')
[ -n "$DEL" ] || { echo "prep: no bundle name changed, so there is nothing to delete" >&2; exit 6; }
T1="tests/round$N-pause-at-moments-needs-a-saved-video.browser.cjs"
[ -f "$T1" ] || { echo "prep: the guard is not in the tree: $T1" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): pause-at-moments refuses on a file that can never have a moment

"Pause at moments" turned itself on for a file opened from this device and answered "The video will pause at each saved
moment." Measured on the base with the twenty-second webm: the button flipped to on and stored vp-pausemarks.v1=1, while the
same card's "Save this moment" refuses ("This needs a saved video, not a file opened from this device."), the shift and clear
chips are disabled because the file has no moments, and the pause loop skips every tick when there is no saved video - so the
promise was one this file could never reach. The chip refuses in the same words now and leaves the setting alone; the saved-
video path is untouched. No new copy: it reuses the sentence already in the app's table.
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
PYIDX
# Round 17000 (w11), from main: the ledger row is land.py's to write, and rounds/NUMBERS.md is declared in the module
# (--declarations-only) rather than carried - a prep that writes the row itself leaves the prepared tree holding a change
# the manifest does not carry, and the landing refuses it by name.
FILES="index.html package.json $CHANGED scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md $T1 scripts/round-$N-pausemarks-apply.py scripts/round-$N-pausemarks-prep.sh"
python3 scripts/mkpatch.py --declarations-only rounds/NUMBERS.md "/tmp/module-$N-pausemarks.py" "$BASE" $FILES $DEL >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $DEL"
echo "patch /tmp/module-$N-pausemarks.py"
