// Round 9078: a pin or unpin that storage refuses must not announce a success.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.locator('#palBtn').click();
  const input = p.locator('#vpPalIn');
  await input.fill('change theme');
  await p.waitForFunction(() => document.querySelector('#vpPalList .is-act')?.getAttribute('aria-label') === 'Change theme');
  await p.evaluate(() => {
    const write = Storage.prototype.setItem;
    window.refusePins9078 = true;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'vp-pal-pins.v1' && window.refusePins9078) throw new DOMException('Storage full', 'QuotaExceededError');
      return write.call(this, key, value);
    };
  });
  const live = p.locator('#vpPalLive');
  const selected = p.locator('#vpPalList .is-act');
  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-pal-pins.v1') || '[]'));
  const failure = 'Could not save. Device storage may be full. - Change theme';
  await input.press('Shift+Enter');
  assert.equal(await live.textContent(), failure);
  assert.equal(await selected.getAttribute('aria-label'), 'Change theme');
  assert.deepEqual(await store(), []);

  await p.evaluate(() => { window.refusePins9078 = false; });
  await input.press('Shift+Enter');
  assert.equal(await live.textContent(), 'Pinned - Change theme');
  const pinned = await store();
  assert.equal(pinned.length, 1);
  await p.evaluate(() => { window.refusePins9078 = true; });
  await input.press('Shift+Enter');
  assert.equal(await live.textContent(), failure);
  assert.equal(await selected.getAttribute('aria-label'), 'Change theme - Pinned');
  assert.deepEqual(await store(), pinned);
  console.log('PASS refused finder pin writes keep both the pin state and the feedback honest');
}).catch(e => { console.error(e); process.exitCode = 1; });
