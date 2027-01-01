#!/bin/sh
# 16880 (w11): the sync-before-subtitles guard dismisses the language picker.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-picker-prep\.sh$/\1/p')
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
python3 "scripts/round-$N-picker-apply.py" "$N" || exit $?
git diff --quiet -- tests/round6080-sync-before-subtitles.browser.cjs && { echo "prep: the guard was not rewritten" >&2; exit 5; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the sync-before-subtitles guard dismisses the language picker

round6080-sync-before-subtitles has been red on every tree, and the app is right: the language picker (#lp360) is a real
modal and the player's keys are stopped while it is on screen. The guard never dismissed it, so the F6 press it depends on
never reached the player and the assertion could not pass. Measured on the base: the picker is on screen after the file
loads (getClientRects().length > 0), F6 leaves the readout at 0.0 s and the line empty.

Two repairs, both in the guard: it dismisses the picker through the chip a person would press, and it asks for the
sentence the app actually gives - the refusal moved to a toast in round 13997 ("Subtitle timing needs a subtitle file."),
so the line under the row is legitimately empty. Everything the guard pins is unchanged: the readout stays at zero, nothing
is stored, and with a subtitle file loaded the same key shifts by -0.5 s and stores it.

This is also the artifact that made the F6/F7 shortcut look dead in my own probes this morning: they clicked the hidden
language offer instead of a chip inside the modal, so the modal stayed up and swallowed every key. No app change is needed
for that, and no round was built on it.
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
FILES="docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md tests/round6080-sync-before-subtitles.browser.cjs scripts/round-$N-picker-apply.py scripts/round-$N-picker-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-picker.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete"
echo "patch /tmp/module-$N-picker.py"
