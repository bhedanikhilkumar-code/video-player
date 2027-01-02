#!/bin/sh
# Round 13921 (w11): the queue length filter said it was updated when the store refused it.
set -e
cd "$(dirname "$0")/.."
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
if ! grep -q '^13921' rounds/NUMBERS.md 2>/dev/null; then
  git reset --hard --quiet origin/main
  for f in app-*.[0-9a-f]*.js; do
    [ -e "$f" ] || continue
    git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
    rm -f "$f"
  done
fi
BASE=$(git rev-parse HEAD)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
python3 scripts/round-13921-lenfilter-claim-apply.py || exit $?
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round 13921" "$NOTE" 2>/dev/null && [ -f /tmp/n13921.md ]; then
  cat /tmp/n13921.md >> "$NOTE"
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
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
python3 scripts/mkpatch.py scripts/patch-13921.py "$BASE" index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md scripts/round-13921-lenfilter-claim-apply.py scripts/round-13921-lenfilter-claim-prep.sh tests/round13921-lenfilter-claim.browser.cjs "$OLD" >/dev/null
printf 'BASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$(git show HEAD:rounds/NUMBERS.md | sha256sum | cut -d' ' -f1)" >> scripts/patch-13921.py
echo "base $BASE"
echo "patch scripts/patch-13921.py"
echo "files index.html $NEW scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md scripts/round-13921-lenfilter-claim-apply.py scripts/round-13921-lenfilter-claim-prep.sh tests/round13921-lenfilter-claim.browser.cjs scripts/patch-13921.py"
