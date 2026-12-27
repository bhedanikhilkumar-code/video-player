#!/bin/sh
# Round 13745 (w11, tooling): the note stops crediting the wrong fix.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-the-note-stops-crediting-the-wrong-fix-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
BASE="$(git rev-parse HEAD)"
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<'LANENOTE'

## Round 13745 (w11, tooling): the note stops crediting the wrong fix

The 13730 section above credits the version refusals of 23 December to the version race that 13729 closed under the lock. That
is not what happened to this lane, and a note that credits the wrong fix is worse than none, because the next lane will trust it
and skip the check.

The refusals at 61.3 and 61.4 cannot be attributed to the lock race: this lane's app-round preps were writing package.json's
version themselves, and a prep that bumps the version is treated by the landing as a deliberate bump it must not override, so it
refuses with "the version X this round carries is already published as vX". And 13732 landing was the number happening to be
free when the landing looked - luck, not the fix working.

The rule from main, now in every prep this lane writes: a prep does not write package.json. put_version_in_tree chooses the
version at commit time, inside the lock. A prep that writes it is the bug, and the check is `git status` after a prep run:
package.json must be untouched.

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
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11, tooling): the note stops crediting the wrong fix |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
printf '%s\n' "Round $N (w11, tooling): the note stops crediting the wrong fix" > "/tmp/msg-$N.txt"
printf '%s\n' "Round $N (w11, tooling): the note stops crediting the wrong fix" > "/tmp/title-$N.txt"
cat > "/tmp/body-$N.txt" <<'BODY'
The lane note's 13730 section credited this lane's version refusals to the race that round 13729 closed under the lock. That is
not what happened, and a note that credits the wrong fix is worse than none - the next lane trusts it and skips the check.

The refusals at 61.3 and 61.4 cannot be attributed to the lock race: this lane's app-round preps were writing package.json's
version themselves, and a landing treats that as a deliberate bump it must not override, refusing with "the version X this round
carries is already published as vX". 13732 landing was the number happening to be free when the landing looked, not the fix
working.

The note now says that, with the rule: a prep does not write package.json, put_version_in_tree chooses the version at commit time
inside the lock, and the check is git status after a prep run - package.json must be untouched.

Tooling: nothing a person using the player can see.
BODY
FILES="docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md scripts/round-$N-the-note-stops-crediting-the-wrong-fix-prep.sh"
python3 scripts/mkpatch.py "/tmp/module-$N-note-fix.py" "$BASE" $FILES >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete"
echo "patch /tmp/module-$N-note-fix.py"
