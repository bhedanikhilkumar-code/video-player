#!/bin/sh
# Round <N> (w30): the harness can boot a real first boot, with VP_FIRST_BOOT=1.
# Idempotent; reads VP_NUM for the round number.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:-16223}"
GUARD="tests/round$N-the-harness-can-boot-a-real-first-boot.browser.cjs"
[ -f "scripts/round-$N-firstboot-prep.sh" ] || cp "$0" "scripts/round-$N-firstboot-prep.sh"
[ -f "$GUARD" ] || cp /tmp/fb-guard.cjs "$GUARD"
BASE="${VP_TREE_BASE:-${VP_BASE:-}}"; if [ -n "$BASE" ]; then git reset --hard --quiet "$BASE"; fi
python3 - "$N" <<'PY'
import sys
num = sys.argv[1]
path = 'tests/round538-harness.cjs'
src = open(path, encoding='utf-8', newline='').read()

OLD = ''' await boot();await p.evaluate(()=>{localStorage.clear();localStorage.setItem('vp-tour.v1','1');localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));});await boot();'''
NEW = ''' // Round ''' + num + ''' (w30): every run was seeded with the low-end-mode hint already behind it (lowFxHinted: true), so no
 // guard could measure a genuine first boot - the one state where that hint fires on its own. Measured at 390 wide: with
 // the flag the app offers the hint within a second of the boot and records lowFxHinted itself; seeded as before, it never
 // offers it. VP_FIRST_BOOT=1 leaves the hint unseeded, and every run without the flag is seeded exactly as it was.
 const firstBootSeed = process.env.VP_FIRST_BOOT === '1';
 const seedPrefs = {lang:'en',langPick360:true};
 if (!firstBootSeed) seedPrefs.lowFxHinted = true;
 await boot();await p.evaluate((s)=>{localStorage.clear();localStorage.setItem('vp-tour.v1','1');localStorage.setItem('vp-prefs.v1',JSON.stringify(s));}, seedPrefs);await boot();'''

if 'VP_FIRST_BOOT' in src:
    print('prep: the harness already boots a first boot under VP_FIRST_BOOT')
    raise SystemExit(0)
n = src.count(OLD)
if n != 1:
    raise SystemExit('prep: REFUSED - the harness seeding line matched ' + str(n) + ' time(s), not once')
src = src.replace(OLD, NEW, 1)
open(path, 'w', encoding='utf-8', newline='').write(src)
print('prep: ' + path + ' boots a real first boot under VP_FIRST_BOOT=1')
PY
if [ ! -f "$GUARD" ]; then
python3 - "$N" "$GUARD" <<'PYG'
import sys
num, path = sys.argv[1], sys.argv[2]
BODY = r'''// GUARD-BUDGET: 120 s - one seeded boot, one 8 s wait for the hint, one more boot; measured ~25 s on this box
// Run: node tests/roundNUM-the-harness-can-boot-a-real-first-boot.browser.cjs
// Round NUM (w30): every run this harness starts was seeded with prefs carrying lowFxHinted: true, so the app's own
// low-end-mode hint never fired in any guard - and the state where it does fire is exactly the state where it competes
// with a note the person asked for (the language repaint keeps one swallowed note, so the hint can take the person's
// note's place). A guard could not measure that state at all, which is why the round that fixed the repaint could not be
// red-first. Under VP_FIRST_BOOT=1 the seed leaves the hint alone; without the flag nothing changes.
//
// The guard holds the flag's whole meaning: with it the seeded prefs carry no lowFxHinted, the app offers the hint on its
// own within a few seconds, and the app records that it offered it - and a boot that already carries lowFxHinted: true
// does not offer it again, so what the flag removes really is the hint's absence.
process.env.VP_FIRST_BOOT = '1';
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  // The seed itself cannot be read back: the app records lowFxHinted the moment it offers the hint, so by the time a test
  // body runs the field is true either way. What the flag means is therefore measured by what happens on that boot - the
  // app offers the hint on its own - and by the contrast below, where a boot that carries the flag offers nothing.

  const hint = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    const s = t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
    return /Low-end mode/.test(s) ? s.slice(0, 70) : null;
  });
  await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return !!t && /Low-end mode/.test(t.textContent || ''); }, null, { timeout: 8000 }).catch(() => {});
  const shown = await hint();
  assert.ok(shown, 'the low-end-mode hint fires on a real first boot, on screen: ' + JSON.stringify(shown));
  const recorded = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'));
  assert.equal(recorded.lowFxHinted, true, 'the app records that it offered the hint: lowFxHinted=' + JSON.stringify(recorded.lowFxHinted));

  // the contrast in the same run: a boot that carries the flag already set offers nothing
  await p.evaluate(() => { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await boot();
  await p.waitForTimeout(2500);
  const again = await hint();
  assert.equal(again, null, 'a boot with the hint already behind it does not offer it again, got ' + JSON.stringify(again));

  console.log('PASS roundNUM: VP_FIRST_BOOT=1 boots a real first boot - the hint fires on it and the app records it');
});
'''
open(path, 'w', encoding='utf-8').write(BODY.replace('NUM', num))
print('prep: wrote ' + path)
PYG
fi
BASE=$(git rev-parse HEAD)
python3 scripts/mkpatch.py "/tmp/module-$N-firstboot.py" "$BASE" tests/round538-harness.cjs "$GUARD" "scripts/round-$N-firstboot-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-firstboot.py"
echo "base $BASE"
echo "files tests/round538-harness.cjs $GUARD scripts/round-$N-firstboot-prep.sh"
echo "patch /tmp/module-$N-firstboot.py"
