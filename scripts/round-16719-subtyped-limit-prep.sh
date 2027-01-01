#!/bin/sh
# 16719 (w11): the typed subtitle timing says when the number hit the limit.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-subtyped-limit-prep\.sh$/\1/p')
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
python3 "scripts/round-$N-subtyped-limit-apply.py" "$N" || exit $?
git diff --quiet -- index.html && { echo "prep: index.html was not rewritten" >&2; exit 5; }
T1="tests/round$N-typed-timing-says-the-limit.browser.cjs"
[ -f "$T1" ] || { echo "prep: the guard is not in the tree: $T1" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round 16719 (w11): the typed subtitle timing says when the number hit the limit

The subtitle sync row has a typed box beside the 0.5 s and 5 s chips, and its ceiling is one minute in each direction.
Typing a number past that ceiling applied the ceiling and said nothing about it. Measured on the base with a
thirty-second file and four cues: typing 90 gave "Subtitles shifted by +60.0 s. 4 lines now start after the video ends."
and the box rewrote the 90 to 60 - the line reported the number the app had chosen, not the one that was typed. The
chips on the same row, pressed into the same ceiling, say "The subtitle timing is already at its limit. (+60.0 s)".

The typed path now appends that same sentence with the value it settled on, on both of its paths (the file's own
subtitle text and a loaded track), and only when the number was actually cut. The ceiling itself, the one-minute range,
the empty-box answer and the mirroring back into the box are unchanged.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the typed subtitle timing says when the number hit the limit |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
FILES="index.html package.json docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md $T1 scripts/round-$N-subtyped-limit-apply.py scripts/round-$N-subtyped-limit-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-subtyped.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete"
echo "patch /tmp/module-$N-subtyped.py"
