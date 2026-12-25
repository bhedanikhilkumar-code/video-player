#!/bin/sh
# Round 13682 (w11, tooling): the recipe's opening points a stacking lane at the stack page.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-the-recipe-points-at-the-stack-page-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
BASE="$(git rev-parse HEAD)"
python3 - "$N" <<'PYEDIT'
import sys
p = 'docs/landing-recipe.md'
s = open(p, encoding='utf8').read()
old = ('What a guard has to prove before it counts is a different page: docs/guard-discipline.md. This one is only the landing.')
new = ('What a guard has to prove before it counts is a different page: docs/guard-discipline.md, and how two rounds ride in one\n'
       'landing is a third: docs/lane-notes/stacks.md. This one is only the landing.')
if new in s:
    print('prep: the pointer line is already there')
    raise SystemExit(0)
if s.count(old) != 1:
    raise SystemExit('prep: the guard-discipline line appears %d times, expected 1' % s.count(old))
open(p, 'w', encoding='utf8').write(s.replace(old, new))
print('prep: the recipe opening now points at the stack page')
PYEDIT
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<'LANENOTE'

## Round 13682 (w11, tooling): the recipe's opening points at the stack page

Main asked for this at 16:20: w3 wrote the stack contract down and the recipe should point a lane at it, so a lane looking for
"how do I stack two rounds" finds it without reading the whole page. The page is docs/lane-notes/stacks.md and it holds what
main described - rounds are cumulative, a prep that resets is refused for any round after the first unless it names
scripts/prep-tree.sh, two rounds may name the same path only when both carry their own prep, each commit is built from a
snapshot taken right after that round's prep, and the gate reads the union of every round's module.

Section 7 already named the page in its body, which is how a lane reading the section finds it. The gap was the opening: a lane
scanning the top of the recipe for what it needs saw only the guard-discipline page. The opening now names both, beside each
other, so the two "different page" pointers sit in one line and neither is buried in a section.

Tooling: nothing a person using the player can see.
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
print('prep: the w11 row in docs/lane-notes.md now says ' + count)
PYIDX
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11, tooling): the recipe's opening points at the stack page |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
printf '%s\n' "Round $N (w11, tooling): the recipe's opening points at the stack page" > "/tmp/msg-$N.txt"
printf '%s\n' "Round $N (w11, tooling): the recipe's opening points at the stack page" > "/tmp/title-$N.txt"
cat > "/tmp/body-$N.txt" <<'BODY'
Main asked for this at 16:20: the stack contract w3 wrote should be one line away from a lane that needs it. The page is
docs/lane-notes/stacks.md and section 7 of the recipe already named it in its body.

The gap was the opening. A lane scanning the top of the recipe for what it needs saw one "different page" pointer, to
docs/guard-discipline.md, and nothing about stacking. The opening now names both beside each other, so a lane looking for
"how do I stack two rounds" lands on the page without reading the whole recipe.

Tooling: nothing a person using the player can see.
BODY
FILES="docs/landing-recipe.md docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md scripts/round-$N-the-recipe-points-at-the-stack-page-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-recipe-stack-pointer.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete"
echo "patch /tmp/module-$N-recipe-stack-pointer.py"
