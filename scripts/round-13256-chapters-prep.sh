#!/bin/sh
# Round 13256 (w9): re-apply the Hindi-chapter-word round onto the base the lock holds, relink, derive the version from that
# base, write the round's message files if they are not there, and print the plan land.py reads.
#
# Deterministic on the base it is given: every run fetches main itself, reads the base AFTER the fetch, resets, drops only the
# untracked bundles the base does not carry, applies the same edit, relinks, and derives the version from the package.json it
# just read. Run it before the landing (so the module exists) and again inside the lock (so the version is derived there).
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-chapters-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
NAMED=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
# Untracked bundles only: a bundle the base tracks is not mine to delete, even when index.html does not name it.
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  [ "$f" = "$NAMED" ] && continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  echo "prep: removing an untracked bundle: $f" >&2
  rm -f "$f"
done
[ -f "$NAMED" ] || { echo "prep: index.html names $NAMED and the base does not carry it" >&2; exit 3; }
python3 "scripts/round-$N-chapters-apply.py" || exit $?
node scripts/vp-relink.cjs "$NAMED" >/dev/null
NEWB=$(ls app-1.*.js)
python3 - "$BASE" <<'PY'
import json, re, subprocess, sys
base = sys.argv[1]
raw = subprocess.run(['git', 'show', base + ':package.json'], capture_output=True, text=True, check=True).stdout
old = json.loads(raw)['version']
m = re.match(r'^(\d+)\.(\d+)\.(\d+)$', old)
if not m:
    sys.exit('prep: the base version %r is not major.minor.patch' % old)
major, minor, _patch = (int(x) for x in m.groups())
minor += 1
if minor > 9:
    major, minor = major + 1, 0
new = '%d.%d.0' % (major, minor)
cur = open('package.json', encoding='utf-8').read()
if json.loads(cur)['version'] != old:
    sys.exit('prep: package.json in the tree is not the base version (%r vs %r)' % (json.loads(cur)['version'], old))
open('package.json', 'w', encoding='utf-8').write(cur.replace('"version": "%s"' % old, '"version": "%s"' % new, 1))
after = json.loads(open('package.json', encoding='utf-8').read())['version']
if after != new or not (major, minor, 0) > tuple(int(x) for x in m.groups()):
    sys.exit('prep: the version written (%r) is not ahead of the base (%r)' % (after, old))
print('prep: version %s -> %s' % (old, new))
PY
TEST="tests/round$N-the-hindi-word-for-chapters-is-one-word.browser.cjs"
[ -f "$TEST" ] || { echo "prep: the round's test is not in the tree: $TEST" >&2; exit 4; }
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w9): the Hindi word for chapters is one word, and it is the one YouTube uses" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w9): the Hindi word for chapters is one word, and it is the one YouTube uses" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
Hindi has two words for a chapter and the app used both. The chapters panel alone said अध्याय in five places and चैप्टर in the
control below them, and 21 rendered rows in all said चैप्टर while the moments card, the shortcut sheet and the seek tooltip
already said अध्याय. A person who learns the feature on one screen meets a second name for it on the next.

Measured on the base by opening the chapters panel in Hindi and reading it: the panel's own text carries both words.

The word is अध्याय now, everywhere in Hindi. The reason is not the count of our rows: YouTube's Hindi interface calls chapters
अध्याय, so that is the word the people watching this app have already seen where they learned what a chapter is. Matching the
platform beats matching the majority of our own rows. Gujarati keeps ચેપ્ટર - this round is about Hindi naming one thing one
way, and Gujarati was already consistent.

Proved by driving it: the guard opens the chapters panel in Hindi and reads it off the page - the panel names chapters अध्याय,
does not name them a second way, and no rendered sentence on the page still says चैप्टर. It reads rendered text, not the
bundle's source, so a comment or a variable name cannot make it fail. Red on the base with the panel quoted, green after.

User-facing: chapters are called one thing in Hindi, the word YouTube's own Hindi interface uses.
BODY
fi
python3 scripts/mkpatch.py "/tmp/module-$N-chapters.py" "$BASE" index.html "$NAMED" "$NEWB" scripts/bundles.manifest package.json "$TEST" "scripts/round-$N-chapters-apply.py" "scripts/round-$N-chapters-prep.sh" docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md rounds/NUMBERS.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEWB scripts/bundles.manifest package.json $TEST scripts/round-$N-chapters-apply.py scripts/round-$N-chapters-prep.sh docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md rounds/NUMBERS.md"
echo "delete $NAMED"
echo "patch /tmp/module-$N-chapters.py"
