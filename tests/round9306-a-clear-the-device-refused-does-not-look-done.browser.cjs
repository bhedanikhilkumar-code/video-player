// Round 9306: a clear that the device refused does not look done.
//
// Round 9294 made the queue store warn when a write was refused, but only when there was something to keep. The
// other side of that write is the removal: when the queue empties, the store is removed, and if the device refuses
// the removal the old rows stay there. The card shows an empty queue, the person moves on, and the next reload
// brings the cleared batch back - the clear looked done and came undone. 9306 asks the store what is actually there
// and warns, so the reload is not the first news.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.route(API + '/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await boot();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();

  // Two waiting rows in the store, the way a reloaded batch leaves them.
  await p.evaluate(() => localStorage.setItem('vp-dl-queue.v1', JSON.stringify([
    { body: { type: 'download', url: 'https://fixture.example/one.mp4', kind: 'video' }, title: 'One' },
    { body: { type: 'download', url: 'https://fixture.example/two.mp4', kind: 'video' }, title: 'Two' }
  ])));
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  const rows = () => p.evaluate(() => document.querySelectorAll('#dlQ .dl-q-item').length);
  assert.equal(await rows(), 2, 'the batch came back');

  // From here the device refuses removals of this store, so clearing cannot land.
  await p.evaluate(() => {
    const real = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (k) { if (k === 'vp-dl-queue.v1') throw new DOMException('SecurityError', 'SecurityError'); return real.call(this, k); };
  });
  await p.locator('#dlQClear').click();
  await p.waitForFunction(() => /Could not save/.test((document.getElementById('vpToast') || {}).textContent || ''), null, { timeout: 15000 });
  assert.equal(await rows(), 0, 'the card looks cleared');
  assert.equal(await p.evaluate(() => localStorage.getItem('vp-dl-queue.v1') !== null), true, 'but the store still holds the rows, so the warning is telling the truth');

  // And the reload it warns about really does bring them back.
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  assert.equal(await rows(), 2, 'the batch is back, exactly as the warning said');
  console.log('PASS a refused clear warns, and the rows it could not remove do come back');
}).catch(error => { console.error(error); process.exitCode = 1; });
