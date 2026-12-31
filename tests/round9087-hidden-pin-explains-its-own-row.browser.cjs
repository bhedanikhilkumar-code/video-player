// Round 9087: the Simple mode explanation belongs to the hidden pin, not its neighbours.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1'));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ ...prefs, simpleMode: true }));
    localStorage.setItem('vp-pal-pins.v1', JSON.stringify(['act:themeBtn', 'feat:#pcSaved509']));
  });
  await boot();
  await p.locator('#palBtn').click();
  const pinned = p.getByRole('group', { name: 'Pinned', exact: true });
  const visiblePin = pinned.getByRole('option', { name: 'Change theme - Pinned', exact: true });
  const hiddenPin = pinned.getByRole('option', { name: 'Saved cues for this file - Pinned', exact: true });
  const snap = (row) => row.evaluate(el => {
    const ref = el.getAttribute('aria-describedby');
    return ref ? document.getElementById(ref)?.textContent : null;
  });
  assert.equal(await snap(hiddenPin), 'Simple mode hides this - the pin is kept.');
  assert.equal(await snap(visiblePin), null);
  console.log('PASS only the hidden pin carries the Simple mode description');
}).catch(e => { console.error(e); process.exitCode = 1; });
