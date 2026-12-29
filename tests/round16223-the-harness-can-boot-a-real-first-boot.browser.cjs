// GUARD-BUDGET: 120 s - one seeded boot, one 8 s wait for the hint, one more boot; measured ~25 s on this box
// Run: node tests/round16223-the-harness-can-boot-a-real-first-boot.browser.cjs
// Round 16223 (w30): every run this harness starts was seeded with prefs carrying lowFxHinted: true, so the app's own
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

  console.log('PASS round16223: VP_FIRST_BOOT=1 boots a real first boot - the hint fires on it and the app records it');
});
