// Round 9088: reopening a recent search restores the same controls as typing it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-search-hist.v1', JSON.stringify(['alpha']));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      favs: [{ id: 'favfavfav01', title: 'Alpha clip' }], queue: [], hist: [], later: [],
    }));
  });
  await boot();
  const library = p.locator('#library');
  if (await library.evaluate(el => el.classList.contains('sec-collapsed'))) await library.locator('.sec-toggle').click();
  const actions = p.locator('#libCopyMatchBtn, #libQueueMatchBtn, #libLaterMatchBtn, #libPlMatchBtn');
  const hidden = () => actions.evaluateAll(els => els.map(el => el.hidden));
  assert.deepEqual(await hidden(), [true, true, true, true]);
  await p.locator('#rsChips').getByRole('button', { name: /alpha/ }).click();
  assert.equal(await p.locator('#libSearch').inputValue(), 'alpha');
  assert.deepEqual(await hidden(), [false, false, false, false]);
  await p.locator('#libSearch').press('Escape');
  await p.waitForFunction(() => document.getElementById('libCopyMatchBtn').hidden);
  assert.deepEqual(await hidden(), [true, true, true, true]);
  console.log('PASS recent search restores the same match actions as a typed search');
}).catch(e => { console.error(e); process.exitCode = 1; });
