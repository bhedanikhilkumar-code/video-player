#!/bin/sh
# 14129 (w11): the channel-cap guards run the page, not a copy of its assumptions.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
if ! grep -q '^14129' rounds/NUMBERS.md 2>/dev/null; then
  git reset --hard --quiet origin/main
fi
# a stray untracked bundle copy confuses the assembler; the tracked ones stay
for f in app-*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 || rm -f "$f"
done
rm -rf scripts/__pycache__
python3 scripts/round-14129-capfix-apply.py || exit $?
BASE=$(git rev-parse HEAD)
NOTE="docs/lane-notes/w11.md"
if [ -f /tmp/n14129.md ] && ! grep -q "^## 14129" "$NOTE" 2>/dev/null; then
  cat /tmp/n14129.md >> "$NOTE"
fi
COUNT=$(grep -c '^## ' "$NOTE")
python3 - "$COUNT" <<'PYIDX'
import re, sys
count = sys.argv[1]
p = 'docs/lane-notes.md'
t = open(p, encoding='utf-8').read()
new, n = re.subn(r'(\| \[w11\.md\]\(lane-notes/w11\.md\) \| )\d+( \|)', lambda m: m.group(1) + count + m.group(2), t, count=1)
if n != 1:
    raise SystemExit('prep: docs/lane-notes.md has no row for w11.md to count')
open(p, 'w', encoding='utf-8').write(new)
PYIDX
FILES="tests/round10090-the-channel-undo-does-not-claim-a-restore-it-could-not-make.test.cjs tests/round10091-the-star-undo-answers-like-the-chip-undo.test.cjs tests/round11010-the-channel-undo-asks-the-store.test.cjs tests/round11011-the-stars-undo-asks-the-store.test.cjs tests/round11016-both-channel-undos-ask-the-store.test.cjs tests/round11022-every-chip-names-what-the-cap-dropped.test.cjs docs/lane-notes.md docs/lane-notes/w11.md scripts/round-14129-capfix-apply.py"
python3 scripts/mkpatch.py scripts/patch-14129.py "$BASE" $FILES >/dev/null
printf 'BASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$(git show HEAD:rounds/NUMBERS.md | sha256sum | cut -d' ' -f1)" >> scripts/patch-14129.py
echo "base $BASE"
echo "patch scripts/patch-14129.py"
echo "files $FILES scripts/patch-14129.py scripts/round-14129-capfix-prep.sh"
