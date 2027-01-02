#!/bin/sh
# 16696 (w11): the typed chapter list counts the lines it could not read.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-pasteskip-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
BASE="${VP_TREE_BASE:-${VP_BASE:-$(git rev-parse HEAD)}}"
if [ -z "${VP_TREE_BASE:-}" ]; then
  TIP=$(git rev-parse origin/main)
  if [ "$BASE" != "$TIP" ] && git merge-base --is-ancestor "$BASE" "$TIP" 2>/dev/null; then BASE="$TIP"; fi
fi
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
python3 "scripts/round-$N-pasteskip-apply.py" "$N" || exit $?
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
T1="tests/round$N-paste-skips-count.browser.cjs"
[ -f "$T1" ] || { echo "prep: the guard is not in the tree: $T1" >&2; exit 4; }
FIX="tests/round16651-twelve-minutes.mp4"
[ -f "$FIX" ] || { echo "prep: the twelve-minute fixture is not in the tree: $FIX" >&2; exit 7; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round 16696 (w11): the typed chapter list counts the lines it could not read

The "Add chapters from a typed list" box read each pasted line, kept the ones it could use and dropped the rest, and the
counters behind its message only knew about three reasons: past the end of the file, the 20-chapter cap, and a time within
two seconds of a chapter already there. A line with no time at the start, or a time that is not a time (9:99), left the
loop before any counter saw it. Measured on the base with a twelve-minute file, pasting five lines - intro text, 1:23
Chorus, 5:00 Verse, 9:99 Far, outro - landed the two chapters and said only "Added 2 chapters.", so the three lines that
were dropped were never mentioned. Round 6082 counted the near-duplicate lines and 12745 stopped the format hint from
saying no times were found, but these lines stayed invisible.

The box counts them now and says "3 skipped: no time at the start of the line." beside the chapters it did add, with the
Hindi and Gujarati rows in the same round. A blank line is still not counted as a line, and the all-unreadable paste keeps
its format hint. Nothing else in the box changes.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the typed chapter list counts the lines it could not read |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
FILES="index.html package.json $CHANGED scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md $T1 scripts/round-$N-pasteskip-apply.py scripts/round-$N-pasteskip-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-pasteskip.py" "$BASE" $FILES $DEL >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $DEL"
echo "patch /tmp/module-$N-pasteskip.py"
