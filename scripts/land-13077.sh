#!/bin/bash
# Round 13077 (w2, desk) landing: the feature finder's notes chips speak both languages. Output to a file, never through tee.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=300 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

if [ -z "${VP_NODE_PATH:-}" ]; then
  for d in "$REPO/node_modules" "$HOME/node_modules" /tmp/pw/node_modules /downloads/pw/node_modules /tmp/*/node_modules; do
    if [ -d "$d/playwright" ]; then export VP_NODE_PATH="$d"; break; fi
  done
fi
echo "node modules: ${VP_NODE_PATH:-none found, land.py will search its own list}"

node scripts/prep-13077.cjs "$REPO" > /tmp/prep13077.log 2>&1 || { tail -20 /tmp/prep13077.log; exit 1; }
NEW4=$(grep -o 'app-4\.[0-9a-f]*\.js' index.html | head -1)
OLD4=$(git show HEAD:index.html | grep -o 'app-4\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
PLANDEL=$(grep -m1 '^delete ' /tmp/prep13077.log 2>/dev/null | awk '{print $2}')
if [ -n "$PLANDEL" ] && [ "$PLANDEL" != "$OLD4" ]; then
  echo "refusing: the prep plans to delete $PLANDEL but HEAD names $OLD4"; exit 1
fi
echo "landing: base=$BASE app-4 $OLD4 -> $NEW4"

printf '%s\n' "Round 13077 (w2, desk): the feature finder's notes chips speak both languages" > /tmp/msg13077
cp /tmp/msg13077 /tmp/title13077
cat > /tmp/body13077 <<'BODY'
Desk round, no user report rides on it.

round468 audits that every name in the feature finder has a TR_MSG row, and it was red on two: "Clear all notes with Undo" and
"Copy all notes". The notes card had renamed its chips to Clear all written notes and Copy all written notes, with rows of their
own in Hindi and Gujarati, while the finder kept the old words - so the finder showed two entries that fell back to English in
both languages.

The repair is in the finder's table (app-4): both entries now name the chips the way the card does, which is also the way the
dictionary already carries them. Nothing is added to the dictionary and no label is reworded.

Guard: tests/round13077-the-notes-chips-speak-both-languages.test.cjs - it does not assert the words. It reads each notes chip's
label out of the finder by selector, requires the dictionary to carry that label with BOTH rows, and checks the first is
Devanagari and the second Gujarati. A reword moves the guard with the app; a row that loses one language is caught. Red on the
base on "the finder entry for #notesClearAllBtn ... has no dictionary row", green with the repair, and round468 goes green with
it.

One bundle changes (app-4), relinked; index.html and scripts/bundles.manifest follow. Lane note: docs/lane-notes/w2.md.
BODY

python3 scripts/land.py --lane w2 --branch w2/round-13077 --base "$BASE" --with-load --no-watch --contends \
  --message-file /tmp/msg13077 --title-file /tmp/title13077 --body-file /tmp/body13077 \
  --files index.html "$NEW4" scripts/bundles.manifest docs/lane-notes/w2.md scripts/land-13077.sh scripts/patch-13077.py \
    tests/round13077-the-notes-chips-speak-both-languages.test.cjs \
  --delete "$OLD4" --patch scripts/patch-13077.py \
  --test tests/round13077-the-notes-chips-speak-both-languages.test.cjs \
  --prep "node scripts/prep-13077.cjs '$REPO'" --repo-dir "$REPO" > /tmp/land13077.log 2>&1
STATUS=$?
tail -16 /tmp/land13077.log
GATEOK=$(grep -c '^land: gate OK' /tmp/land13077.log 2>/dev/null || true)
TESTRAN=$(grep -c 'test file(s) ran:' /tmp/land13077.log 2>/dev/null || true)
if [ "${GATEOK:-0}" -lt 1 ] || [ "${TESTRAN:-0}" -lt 1 ]; then
  echo "NOT VERIFIED: the gate and the round test did not both run (gate OK lines: ${GATEOK:-0}, test summaries: ${TESTRAN:-0})."
  echo "Read /tmp/land13077.log before you report this round as landed and verified."
  STATUS=2
fi
echo "land.py exit: $STATUS"
LOCK=$(git ls-remote origin refs/locks/land 2>/dev/null | cut -f1)
if [ -n "${LOCK:-}" ]; then
  echo "lock still held: $LOCK"
  git fetch -q origin "$LOCK" 2>/dev/null && git cat-file -p "$LOCK" 2>/dev/null | head -5
else
  echo "no landing lock held"
fi
exit $STATUS
