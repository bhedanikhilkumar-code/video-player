#!/bin/sh
# Round 13222 (w9): re-apply the Hindi-wording round onto the base the lock holds, relink, derive the version from that base,
# write the round's message files if they are not there, and print the plan land.py reads.
#
# Deterministic on the base it is given: every run fetches main itself, reads the base AFTER the fetch, resets, drops only the
# untracked bundles the base does not carry, applies the same edit, relinks, and derives the version from the package.json it
# just read. Run it before the landing (so the module exists) and again inside the lock (so the version is derived there).
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-hindi-prep\.sh$/\1/p')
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
python3 "scripts/round-$N-hindi-apply.py" || exit $?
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
TEST="tests/round$N-the-moments-card-says-what-it-does-in-hindi.browser.cjs"
[ -f "$TEST" ] || { echo "prep: the round's test is not in the tree: $TEST" >&2; exit 4; }
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w9): the moments card says what it does in Hindi, not what the English words mean" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w9): the moments card says what it does in Hindi, not what the English words mean" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
The moments card's Hindi rows were translations of the English words rather than sentences a Hindi speaker would say, and one
of them was wrong about the action: "Loop to moment" read "लूप से क्षण" - a loop FROM the moment, the opposite of what the
chip does. "Copy as chapters" said "चैप्टर" while the chip beside it in the same card already said "अध्याय" for the same
thing, so one card named chapters two ways. "Save all as text file" read "सब टेक्स्ट फ़ाइल" ("all text file"), and the
heading read "सेव किए पल", missing the गए that makes it moments that were saved.

Measured on the base by driving the card: the labels are read off the page in English, the page is switched to Hindi, and the
labels are read again. On the base the heading reads "सेव किए पल" where it should read "सेव किए गए पल".

The card now says, in Hindi: "सेव किए गए पल", "इस पल तक दोहराएं", "अध्याय के रूप में कॉपी करें", "सब कुछ टेक्स्ट फ़ाइल में सेव
करें". English is unchanged, no control is renamed and no behaviour moves - this round is the words on the card.

Proved by driving it: the guard reads each label in English, switches to Hindi, reads each label again, and checks that the two
chapter controls in one card name chapters with one word and that the loop chip names the action it takes rather than a
direction away from it. Red on the base by name, green after.

User-facing: the moments card now reads in Hindi as something a Hindi speaker would say, and the loop chip says what it does.
BODY
fi
python3 scripts/mkpatch.py "/tmp/module-$N-hindi.py" "$BASE" index.html "$NAMED" "$NEWB" scripts/bundles.manifest package.json "$TEST" "scripts/round-$N-hindi-apply.py" "scripts/round-$N-hindi-prep.sh" docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md rounds/NUMBERS.md >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEWB scripts/bundles.manifest package.json $TEST scripts/round-$N-hindi-apply.py scripts/round-$N-hindi-prep.sh docs/lane-notes/moments-notes-lyrics.md docs/lane-notes.md rounds/NUMBERS.md"
echo "delete $NAMED"
echo "patch /tmp/module-$N-hindi.py"
