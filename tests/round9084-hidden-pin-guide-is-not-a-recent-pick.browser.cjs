// Round 9084: visiting the Simple mode switch is not a pick of the hidden command.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const recents = ['act:themeBtn', 'act:langBtn', 'act:backTop', 'act:secAllBtn', 'act:cinemaBtn'];
  await p.evaluate(recents => {
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1'));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ ...prefs, simpleMode: true }));
    localStorage.setItem('vp-pal-pins.v1', JSON.stringify(['feat:#pcSaved509']));
    localStorage.setItem('vp-pal-recent.v1', JSON.stringify(recents));
  }, recents);
  await boot();
  await p.locator('#palBtn').click();
  await p.getByRole('group', { name: 'Pinned', exact: true }).getByRole('option', { name: /^Saved cues for this file/ }).click();
  assert.equal(await p.evaluate(() => document.activeElement.id), 'simpleModeBtn');
  assert.equal(await p.locator('html').evaluate(el => el.classList.contains('simple-mode')), true);
  assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('vp-pal-recent.v1'))), recents);
  console.log('PASS a hidden pin leads to its switch without displacing a recent action');
}).catch(e => { console.error(e); process.exitCode = 1; });
