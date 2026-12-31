#!/bin/sh
# 16887 (w11): the remembered-timing guard gives its file a stable identity.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-picker2-prep\.sh$/\1/p')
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
python3 "scripts/round-$N-picker2-apply.py" "$N" || exit $?
git diff --quiet -- tests/round6006-subtitle-timing-remembered.browser.cjs && { echo "prep: the guard was not rewritten" >&2; exit 5; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the remembered-timing guard gives its file a stable identity

round6006-subtitle-timing-remembered has been red on every tree, and the app is right twice over. The language picker
(#lp360) was still on screen, so the sync chips it presses did nothing; and setInputFiles builds a fresh File on every
call, so the second load carried a new last-modified while the app identifies a file by name + size + last-modified by
design (round 6074). Measured with the round799 wav fixture: the first load stored {"owned-sqrt-fade-stereo.wav|192044|
1798681929061":10} and the reloaded page carried 1798681938456, so the remembered shift was correctly not applied to what
the app saw as a different file.

The guard now dismisses the picker the way a person does and builds its file once with a fixed last-modified, so both
loads are the same file. Everything it pins is unchanged: a fresh file starts at zero, the chips set +10.0 s, the shift
comes back with the same file after a reload, and removing the subtitle file forgets it.

This is the second guard this morning whose red was the picker modal rather than the app (16880 was the first); any
browser guard that presses a player key or a chip after a fresh profile has to dismiss #lp360 first.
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
FILES="docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md tests/round6006-subtitle-timing-remembered.browser.cjs scripts/round-$N-picker2-apply.py scripts/round-$N-picker2-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-picker.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete"
echo "patch /tmp/module-$N-picker.py"
