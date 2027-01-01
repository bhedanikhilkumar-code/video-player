#!/bin/sh
# Round <N> (w16): the lane note carries the five landing lessons.
# Idempotent; reads VP_NUM for the round number. Docs only - no bundle, no manifest.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
BASE="${VP_TREE_BASE:-${VP_BASE:-}}"; if [ -n "$BASE" ] && git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null 2>&1; then git reset --hard --quiet "$BASE"; fi
python3 - <<'PY'
import re
note = '''

## Five things a landing on this box needs

Tonight's landings lost more time to the box than to the code, so here they are in one place.

1. A bundle's new name comes from `node scripts/vp-relink.cjs <bundle>`. A name computed by hand fails check-bundles: the
   gate reads the name against the content and refuses the tree.
2. Sweep the stray app-1 bundles *before* relinking. A reapply lands on a tree that already carries the previous rename,
   and vp-relink refuses to work in a tree with a bundle index.html does not name.
3. Reset to the prep's base only when this clone actually has that object: `git rev-parse --verify "$BASE^{commit}"` first.
   The lander's tree can sit on a commit that came from the API and was never fetched here, and `git reset --hard` on it
   exits 128, which the lander reports as the reapply failing.
4. A guard waits for the announcement, and polls every live region on the page every 100 ms while it waits. The toast
   builds its live region when it first speaks, so a MutationObserver attached at click time misses the very line it was
   watching for - that is how the Done guard read "heard []" on a page that had in fact said the line.
5. A PR that reads `mergeable_state=dirty` is not the merge. The lander opens another PR off the fresh base and that one
   merges; the first stays open and is not evidence of anything. A prep whose idempotence marker it only *checks* and
   never inserts re-applies and aborts the reapply, so the marker has to travel in the text it writes.
'''
p = 'docs/lane-notes/w16.md'
s = open(p, encoding='utf-8').read()
if 'Five things a landing on this box needs' in s:
    print('prep: the lane note already carries the five')
else:
    if not s.endswith('\n'):
        s += '\n'
    open(p, 'w', encoding='utf-8', newline='\n').write(s + note)
    print('prep: wrote the five into docs/lane-notes/w16.md')
    # the index row counts the sections
    ip = 'docs/lane-notes.md'
    idx = open(ip, encoding='utf-8').read()
    m = re.search(r'\| \[w16\.md\]\(lane-notes/w16\.md\) \| (\d+) \|', idx)
    if not m:
        raise SystemExit('prep: the w16 row is not in the lane index')
    old = m.group(0)
    new = old.replace('| %s |' % m.group(1), '| %d |' % (int(m.group(1)) + 1), 1)
    open(ip, 'w', encoding='utf-8', newline='\n').write(idx.replace(old, new, 1))
    print('prep: the index row counts %d sections' % (int(m.group(1)) + 1))
PY
[ -f "scripts/round-$N-lanenote-prep.sh" ] || cp "$0" "scripts/round-$N-lanenote-prep.sh"
BASE=$(git rev-parse HEAD)
python3 scripts/mkpatch.py "/tmp/module-$N-lanenote.py" "$BASE" docs/lane-notes/w16.md docs/lane-notes.md "scripts/round-$N-lanenote-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-lanenote.py"
echo "base $BASE"
echo "files docs/lane-notes/w16.md docs/lane-notes.md scripts/round-$N-lanenote-prep.sh"
echo "patch /tmp/module-$N-lanenote.py"
