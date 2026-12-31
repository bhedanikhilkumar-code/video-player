#!/bin/sh
# 16792 (w11): the subshift save guard reads its download.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-saveas-prep\.sh$/\1/p')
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
python3 "scripts/round-$N-saveas-apply.py" "$N" || exit $?
git diff --quiet -- tests/round5531-subshift-negative-cues.browser.cjs && { echo "prep: the guard was not rewritten" >&2; exit 5; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the subshift save guard reads its download

round5531-subshift-negative-cues has been red on every tree, and not because of the app: it read the saved .vtt through
Playwright's d.path(), which throws "Path is not available when connecting remotely. Use saveAs() to save a local copy."
against this box's browser. The guard died on that line before it asserted anything about the cue it is there to pin, so
the nightly sweep has been paying for a red guard that checked nothing.

The guard saves the download to a local path with saveAs() and reads that. Every assertion is unchanged: the cue pushed
before zero is still dropped rather than saved as a zero-length cue, the later cue still moves by -1.0 s, the WEBVTT
header survives, and the save message keeps the dropped count. This is a test-only round; no app file changes.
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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the subshift save guard reads its download |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
FILES="docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md tests/round5531-subshift-negative-cues.browser.cjs scripts/round-$N-saveas-apply.py scripts/round-$N-saveas-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-saveas.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete"
echo "patch /tmp/module-$N-saveas.py"
