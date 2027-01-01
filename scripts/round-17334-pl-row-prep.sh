#!/bin/sh
# Round 17334 (test-only): the two-tab playlist guard waits for the row the other tab paints.
set -e
cd "${VP_REPO:-$PWD}"
export PYTHONDONTWRITEBYTECODE=1
N=17334
GUARD="tests/round14359-a-playlist-saved-in-one-tab-shows-up-in-the-other.browser.cjs"
PREP="scripts/round-$N-pl-row-prep.sh"
[ -f "$PREP" ] || cp "$0" "$PREP"
chmod -R u+w tests/fixtures 2>/dev/null || true
git reset --hard --quiet HEAD
BASE_CHK=$(git rev-parse HEAD)
if git cat-file -e "$BASE_CHK:$GUARD" 2>/dev/null && git show "$BASE_CHK:$GUARD" | grep -q "const painted = await rows(B);"; then
  echo "prep: this round is already on main, stopping"
  exit 3
fi
python3 - <<'PYG'
p = 'tests/round14359-a-playlist-saved-in-one-tab-shows-up-in-the-other.browser.cjs'
s = open(p, encoding='utf-8').read()
OLD = """    assert.equal(await rows(B), 1,
      'the other tab paints the row for the playlist this one saved: ' + (await rows(B)) + ' row(s)');"""
NEW = """    /* The row in the other tab is waited for, not read once after a sleep: measured on the tip at 2026-01-01 03:53 IST, the
       assertion compared 0 rows while the message it built one read later said "1 row(s)" - the paint arrives just after the
       900 ms sleep. The claim is that the other tab paints the row, so the guard waits for the paint and then asserts it. */
    try { await B.waitForFunction(() => document.querySelectorAll('#plList .pl-item').length >= 1, null, { timeout: 8000 }); } catch (e) {}
    const painted = await rows(B);
    assert.equal(painted, 1,
      'the other tab paints the row for the playlist this one saved: ' + painted + ' row(s)');"""
if s.count(OLD) != 1:
    raise SystemExit('prep: REFUSED - the sleeping read matched ' + str(s.count(OLD)) + ' time(s)')
open(p, 'w', encoding='utf-8', newline='\n').write(s.replace(OLD, NEW, 1))
print('prep: the two-tab playlist guard waits for the row the other tab paints')
PYG
if [ ! -f "$GUARD" ]; then echo "prep: REFUSED - the round's guard is missing: $GUARD"; exit 1; fi
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ server/__pycache__
chmod a-w tests/fixtures 2>/dev/null || true
BASE=$(git rev-parse HEAD)
PYTHONDONTWRITEBYTECODE=1 python3 scripts/mkpatch.py "/tmp/module-$N-pl-row.py" "$BASE" "$GUARD" "$PREP" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_42 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-pl-row.py"
echo "base $BASE"
echo "files $GUARD $PREP"
echo "delete"
echo "patch /tmp/module-$N-pl-row.py"
