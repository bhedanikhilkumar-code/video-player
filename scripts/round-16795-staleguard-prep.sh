#!/bin/sh
# Round <N> (w16): the day-clear guard holds the property, not the sentence.
# Idempotent; reads VP_NUM for the round number. tests/ only.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
TARGET="tests/round14893-day-clear-names-the-kept-rows.browser.cjs"
[ -f "scripts/round-$N-staleguard-prep.sh" ] || cp "$0" "scripts/round-$N-staleguard-prep.sh"
BASE="${VP_TREE_BASE:-${VP_BASE:-}}"; if [ -n "$BASE" ] && git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null 2>&1; then git reset --hard --quiet "$BASE"; fi
python3 - <<'PY'
p = 'tests/round14893-day-clear-names-the-kept-rows.browser.cjs'
s = open(p, encoding='utf-8').read()
if 'eW16staleguard' in s:
    print('prep: the day-clear guard already holds the property')
else:
    OLD = """  assert.equal(String(pressed2), 'Day removed from history.', 'and nothing is said about kept rows: ' + JSON.stringify(pressed2));"""
    NEW = """  /* Round W16: this case is about the note saying nothing about kept rows when none were kept - not about the note's
     exact wording. It pinned the whole sentence, so the undo hint a later round added to every toast ("Day removed from
     history - press Alt+Z to undo.") turned it red for a reason it does not test, and it failed on any landing that
     touches index.html. It holds the property now: the note still says what it did, and it counts no kept row. eW16staleguard */
  assert.match(String(pressed2), /^Day removed from history\\b/, 'and it still says what it did: ' + JSON.stringify(pressed2));
  assert.doesNotMatch(String(pressed2), /\\d+ pinned video/, 'and nothing is said about kept rows: ' + JSON.stringify(pressed2));"""
    if OLD not in s:
        raise SystemExit('prep: the exact sentence this repair replaces is not in the guard')
    open(p, 'w', encoding='utf-8', newline='\n').write(s.replace(OLD, NEW, 1))
    print('prep: the day-clear guard holds the property now')
PY
BASE=$(git rev-parse HEAD)
python3 scripts/mkpatch.py "/tmp/module-$N-staleguard.py" "$BASE" "$TARGET" "scripts/round-$N-staleguard-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-staleguard.py"
echo "base $BASE"
echo "files $TARGET scripts/round-$N-staleguard-prep.sh"
echo "patch /tmp/module-$N-staleguard.py"
