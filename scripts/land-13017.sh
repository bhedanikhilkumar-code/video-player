#!/bin/bash
# Round 13017 (w2) landing: re-apply onto the tree the lock holds, land, then read the lock back so a killed call names its
# own branch. Output to a file, never through tee - a piped landing keeps the call alive to its full wall after land.py has
# died, and that is what leaves the lock behind. 105 s covers the lock wait, gate, commit and merge on a 115-120 s shell.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=105 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

node scripts/prep-13017.cjs "$REPO" > /tmp/prep13017.log 2>&1 || { tail -20 /tmp/prep13017.log; exit 1; }
NEW1=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
NEW2=$(grep -o 'app-2\.[0-9a-f]*\.js' index.html | head -1)
NEW3=$(grep -o 'app-3\.[0-9a-f]*\.js' index.html | head -1)
OLD1=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
OLD2=$(git show HEAD:index.html | grep -o 'app-2\.[0-9a-f]*\.js' | head -1)
OLD3=$(git show HEAD:index.html | grep -o 'app-3\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE app-1 $OLD1 -> $NEW1, app-2 $OLD2 -> $NEW2, app-3 $OLD3 -> $NEW3"

printf '%s\n' 'Round 13017 (w2): the two sentences that only knew their words after they were said' > /tmp/msg13017
cp /tmp/msg13017 /tmp/title13017
cat > /tmp/body13017 <<'BODY'
tests/round10380 was red on main on four lines nobody owned - both languages of two sentences: "Removed from the queue."
(app-2, the download queue's single-link removal) and "This file was picked from your device, so it cannot be reopened after
a reload. Pick {f} again to carry on." (app-3, the note a reload raises when it drops a picked device file).

Both rows existed, and both were registered lazily: app-2's qSrRemoved() assigned the row and then called T(), with a comment
saying a top-level assign there threw "TR_MSG is not defined" on load; app-3's boot() did the same inside a try. So the
dictionary held neither sentence until the path that says it had run, and the sweep - which calls window.T(key) cold for every
literal in the page - read the English key back in Hindi and Gujarati.

No person was seeing English: each sentence has exactly one T() call and it sits after its own registration. What was real is
the fragility. A second caller of either literal, from any path that does not run that registration first, would show English
while this sweep stayed green, because the sweep cannot see a row assigned inside a function.

The repair moves both rows into app-1's TR_MSG literal, where the dictionary is built, and deletes the two lazy assigns. The T()
call sites are untouched, each sentence keeps one writer, and the sweep is unchanged and strict.

Guard: tests/round13017-the-two-lazy-sentences-answer-cold.browser.cjs reads both sentences cold in Hindi and Gujarati, with the
words written out in the test. Red on the base on the first Hindi line ("+ 'Removed from the queue.' / - 'कतार से हटाया गया.'"),
green with the repair. Its detector proves itself first: a sentence no row carries must come back as itself in each language.

Three bundles change (app-1, app-2, app-3), all relinked; index.html and scripts/bundles.manifest follow. Lane note:
docs/lane-notes/w2.md.
BODY

python3 scripts/land.py --lane w2 --branch w2/round-13017 --base "$BASE" --with-load --no-watch --contends \
  --message-file /tmp/msg13017 --title-file /tmp/title13017 --body-file /tmp/body13017 \
  --files index.html "$NEW1" "$NEW2" "$NEW3" scripts/bundles.manifest docs/lane-notes/w2.md \
    scripts/prep-13017.cjs scripts/land-13017.sh scripts/patch-13017.py \
    tests/round13017-the-two-lazy-sentences-answer-cold.browser.cjs \
  --delete "$OLD1" "$OLD2" "$OLD3" --patch scripts/patch-13017.py \
  --test tests/round13017-the-two-lazy-sentences-answer-cold.browser.cjs \
  --prep "node scripts/prep-13017.cjs '$REPO'" --repo-dir "$REPO" > /tmp/land13017.log 2>&1
STATUS=$?
tail -16 /tmp/land13017.log
echo "land.py exit: $STATUS"
LOCK=$(git ls-remote origin refs/locks/land 2>/dev/null | cut -f1)
if [ -n "${LOCK:-}" ]; then
  echo "lock still held: $LOCK"
  git fetch -q origin "$LOCK" 2>/dev/null && git cat-file -p "$LOCK" 2>/dev/null | head -5
else
  echo "no landing lock held"
fi
exit $STATUS
