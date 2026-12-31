#!/bin/sh
# 16921 (w11): the synced-save guard asks for the sentence the chip gives.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-saveword-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
BASE="${VP_TREE_BASE:-${VP_BASE:-$(git rev-parse HEAD)}}"
if [ -z "${VP_TREE_BASE:-}" ]; then
  TIP=$(git rev-parse origin/main)
  if [ "$BASE" != "$TIP" ] && git merge-base --is-ancestor "$BASE" "$TIP" 2>/dev/null; then BASE="$TIP"; fi
fi
git reset --hard --quiet "$BASE"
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
python3 "scripts/round-$N-saveword-apply.py" "$N" || exit $?
git diff --quiet -- tests/round8152-sync-save-says-what-it-left-out.browser.cjs && { echo "prep: the guard was not rewritten" >&2; exit 5; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the synced-save guard asks for the sentence the chip gives

round8152-sync-save-says-what-it-left-out has been red on every tree. The chip says "Subtitles download requested. Your
browser chooses where it is saved." now - a later round stopped promising a save the browser decides - and the guard still
asked for /Subtitles saved/ in two places. Measured on the base, the second one: 'the later save confirms itself:
"Subtitles download requested. Your browser chooses where it is saved. (+5.0 s)."'

Both pins ask for the sentence the chip really gives. Everything the guard exists for is unchanged: the written file has
left the lost cue out, the chip confirms the download, and the line names the cue it left out ("Cues removed before the
start: 1").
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the sync-before-subtitles guard dismisses the language picker |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
FILES="docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md tests/round8152-sync-save-says-what-it-left-out.browser.cjs scripts/round-$N-saveword-apply.py scripts/round-$N-saveword-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-picker.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete"
echo "patch /tmp/module-$N-picker.py"
