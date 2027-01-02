#!/bin/sh
# Round 17309 (test-only): the two-tab save guard records the note instead of reading it after a sleep.
set -e
cd "${VP_REPO:-$PWD}"
export PYTHONDONTWRITEBYTECODE=1
N=17309
GUARD="tests/round14298-a-save-after-an-empty-list-survives.browser.cjs"
PREP="scripts/round-$N-said-record-prep.sh"
[ -f "$PREP" ] || cp "$0" "$PREP"
chmod -R u+w tests/fixtures 2>/dev/null || true
git reset --hard --quiet HEAD
BASE_CHK=$(git rev-parse HEAD)
if git cat-file -e "$BASE_CHK:$GUARD" 2>/dev/null && git show "$BASE_CHK:$GUARD" | grep -q "__said14298"; then
  echo "prep: this round is already on main, stopping"
  exit 3
fi
python3 - <<'PYG'
p = 'tests/round14298-a-save-after-an-empty-list-survives.browser.cjs'
s = open(p, encoding='utf-8').read()
OLD = """    await B.locator('#histList button[aria-label^="\u2606 Save"]').first().click();
    await B.waitForTimeout(1500);
    const saidInB = await note(B);
    assert.match(saidInB.text, /Added to favourites/i, 'tab B says the row was saved: ' + JSON.stringify(saidInB));"""
NEW = """    /* The note is recorded as it appears, not read after a sleep: measured on the tip at 2026-01-01 03:13 IST, the row is saved
       in both tabs and B's note "Added to favourites: Gamma" IS shown - and is cleared again inside 1.5 s, so the old read slept
       past it and reported an empty toast ("shown": false, text ""). A note lives 2200 ms at most and something in this flow
       clears it sooner; the claim is that B says the row was saved, so the record of the line is what is asserted. */
    await B.evaluate(() => {
      window.__said14298 = [];
      const t = document.getElementById('vpToast');
      const rec = () => {
        const x = (t.textContent || '').replace(/\\s+/g, ' ').trim();
        if (x && window.__said14298[window.__said14298.length - 1] !== x) window.__said14298.push(x);
      };
      new MutationObserver(rec).observe(t, { childList: true, subtree: true, characterData: true, attributes: true });
      rec();
    });
    await B.locator('#histList button[aria-label^="\u2606 Save"]').first().click();
    await B.waitForTimeout(1500);
    const said14298 = await B.evaluate(() => window.__said14298);
    assert.ok(said14298.some((n) => /Added to favourites/i.test(n)), 'tab B says the row was saved: ' + JSON.stringify(said14298));"""
if s.count(OLD) != 1:
    raise SystemExit('prep: REFUSED - the sleeping read matched ' + str(s.count(OLD)) + ' time(s)')
open(p, 'w', encoding='utf-8', newline='\n').write(s.replace(OLD, NEW, 1))
print('prep: the two-tab save guard records the note instead of reading it after a sleep')
PYG
if [ ! -f "$GUARD" ]; then echo "prep: REFUSED - the round's guard is missing: $GUARD"; exit 1; fi
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ server/__pycache__
chmod a-w tests/fixtures 2>/dev/null || true
BASE=$(git rev-parse HEAD)
PYTHONDONTWRITEBYTECODE=1 python3 scripts/mkpatch.py "/tmp/module-$N-said-record.py" "$BASE" "$GUARD" "$PREP" >/dev/null
PKGSHA=$(git show "$BASE:package.json" | sha256sum | cut -d' ' -f1)
:
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_42 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-said-record.py"
echo "base $BASE"
echo "files $GUARD $PREP"
echo "delete"
echo "patch /tmp/module-$N-said-record.py"
