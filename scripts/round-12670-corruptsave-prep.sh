#!/bin/sh
# Prep for the Save-a-copy round. Claims its number at the moment it acts, renames every file of the round to that number,
# guarantees the tree carries only this round, and prints its plan on every run.
set -e
cd "$(dirname "$0")/.."
git fetch origin main --quiet || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard "$BASE" >/dev/null
for f in app-1.*.js; do git cat-file -e "$BASE:$f" 2>/dev/null || { echo "prep: removing stray bundle $f" >&2; rm -f "$f"; }; done
git ls-files --others --exclude-standard | while IFS= read -r f; do
  case "$f" in
    scripts/strip-basefile.py) continue ;;
    scripts/round-*-corruptsave-apply.py|scripts/round-*-corruptsave-prep.sh) continue ;;
    tests/round*-a-recovered-copy-can-be-saved-before-it-is-cleared.browser.cjs) continue ;;
    scripts/round-*|tests/round*|tests/12670ING-*) echo "prep: removing leftover $f" >&2; rm -f "$f" ;;
  esac
done
NUMF=/tmp/w19-number.txt
N=""
if [ -f "$NUMF" ]; then N=$(cat "$NUMF" 2>/dev/null || true); fi
if [ -n "$N" ] && git ls-remote --exit-code origin "refs/claims/$N" >/dev/null 2>&1; then
  echo "prep: reusing this lane's claim on $N" >&2
else
  python3 scripts/land.py --number --lane w19 > /tmp/w19-claim.txt 2>&1 || true
  N=$(grep -E '^[0-9]+$' /tmp/w19-claim.txt | head -1)
  [ -n "$N" ] || { echo "prep: no number claimed - read /tmp/w19-claim.txt" >&2; exit 4; }
  printf '%s' "$N" > "$NUMF"
  echo "prep: claimed $N" >&2
fi
if [ -f scripts/round-12670-corruptsave-apply.py ] && [ ! -f "scripts/round-$N-corruptsave-apply.py" ]; then
  sed -i "s/12670/$N/g" scripts/round-12670-corruptsave-apply.py
  mv scripts/round-12670-corruptsave-apply.py "scripts/round-$N-corruptsave-apply.py"
fi
if [ -f tests/round12670-a-recovered-copy-can-be-saved-before-it-is-cleared.browser.cjs ] && [ ! -f "tests/round$N-a-recovered-copy-can-be-saved-before-it-is-cleared.browser.cjs" ]; then
  sed -i "s/12670/$N/g" tests/round12670-a-recovered-copy-can-be-saved-before-it-is-cleared.browser.cjs
  mv tests/round12670-a-recovered-copy-can-be-saved-before-it-is-cleared.browser.cjs "tests/round$N-a-recovered-copy-can-be-saved-before-it-is-cleared.browser.cjs"
fi
if [ -f "/tmp/msg-$N.txt" ] && [ -f "/tmp/title-$N.txt" ] && [ -f "/tmp/body-$N.txt" ]; then :; else
  printf '%s\n' "Round $N (w19): a recovered copy can be saved before it is cleared" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w19): a recovered copy can be saved before it is cleared" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
The storage card tells a person that a recovered copy is the only copy of data the app could not read, that a backup does not
include it, and to copy it out first - and that row offered only Clear. The advice named a way out that did not exist: the only
route to those bytes was a browser devtools console.

Measured on the tree that carries the sentence: the recovered-copy row's only chip was "Clear", accessible name "Clear
Recovered copy (vp-corrupt-vp-notes.v1)".

It carries "Save a copy" now, on recovered-copy rows and no others. It downloads the stored value exactly as it sits on the
device - not a tidied or re-serialised version - as video-player-recovered-<store>.txt, and says so when the browser refuses to
make the file. Nothing else about the row changes: it still clears on the second tap.

Proved by driving it: the round's test puts a truncated notes store on the device, finds the recovered copy's row, clicks Save a
copy, and compares the downloaded file byte for byte with the stored string and its name with the store; then asserts a readable
store's row has no such chip. On the tree before this round it fails by name with the row's chips listed as Clear only.

User-facing: a recovered copy - the only copy of data the app could not read - can now be saved to a file before you clear it,
instead of the card telling you to copy it out with no way to do it.
BODY
fi
if [ -f scripts/round-12670-corruptsave-prep.sh ] && [ ! -f "scripts/round-$N-corruptsave-prep.sh" ]; then
  sed -i "s/12670/$N/g" scripts/round-12670-corruptsave-prep.sh
  mv scripts/round-12670-corruptsave-prep.sh "scripts/round-$N-corruptsave-prep.sh"
fi
python3 "scripts/round-$N-corruptsave-apply.py" || exit $?
sh scripts/check-bundles.sh --write . >/dev/null
OLDB=$(git ls-tree --name-only "$BASE" | grep '^app-1\.' | head -1)
python3 scripts/mkpatch.py "/tmp/module-$N-corruptsave.py" "$BASE" index.html scripts/bundles.manifest "$OLDB" "$(ls app-1.*.js)" "scripts/round-$N-corruptsave-apply.py" "scripts/round-$N-corruptsave-prep.sh" "tests/round$N-a-recovered-copy-can-be-saved-before-it-is-cleared.browser.cjs" docs/lane-notes/w19.md docs/lane-notes.md rounds/NUMBERS.md >/dev/null
python3 scripts/strip-basefile.py "/tmp/module-$N-corruptsave.py" "$OLDB" || true
echo "base $BASE"
echo "files index.html scripts/bundles.manifest $(ls app-1.*.js) scripts/round-$N-corruptsave-apply.py scripts/round-$N-corruptsave-prep.sh tests/round$N-a-recovered-copy-can-be-saved-before-it-is-cleared.browser.cjs docs/lane-notes/w19.md docs/lane-notes.md rounds/NUMBERS.md"
echo "delete $OLDB"
echo "patch /tmp/module-$N-corruptsave.py"
