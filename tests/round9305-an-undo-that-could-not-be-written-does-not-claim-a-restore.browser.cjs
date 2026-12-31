// Round 9305: an undo that could not be written does not say it restored the list.
//
// The recent-downloads card offers Undo after Clear. That undo wrote the snapshot back and the note said "Recent
// downloads restored" whatever the write did, so a refused restore was announced as a restore - the list showed
// it and the next open showed it undone. Round 8851 fixed exactly this for the library's own undos by making the
// note read the write's result; this card lives outside that closure, so its undo could not ask. It can now.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.route(API + '/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await boot();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();

  // Two recent downloads on the card, put there the way the app stores them.
  await p.evaluate(() => localStorage.setItem('vp-dl-hist', JSON.stringify([
    { url: 'https://fixture.example/one.mp4', title: 'One', kind: 'video', t: Date.now() },
    { url: 'https://fixture.example/two.mp4', title: 'Two', kind: 'video', t: Date.now() - 1000 }
  ])));
  await p.evaluate(() => window.__dlHistRender());
  assert.equal(await p.evaluate(() => document.querySelectorAll('#dlHist li').length), 2, 'the card shows the two rows');

  await p.locator('#dlHistClear').click();
  assert.equal(await p.evaluate(() => document.querySelectorAll('#dlHist li').length), 0, 'Clear takes them');
  await p.waitForFunction(() => !!document.querySelector('#vpToast .vp-undo'), null, { timeout: 8000 });

  // From here the device refuses this store, so the restore cannot land.
  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-dl-hist') throw new DOMException('QuotaExceededError', 'QuotaExceededError'); return real.call(this, k, v); };
  });
  await p.locator('#vpToast .vp-undo').click();
  await p.waitForTimeout(600);
  const said = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.doesNotMatch(said, /Recent downloads restored/, 'the note does not claim a restore that did not happen (' + said + ')');
  assert.match(said, /Could not save/, 'it says the save was refused instead (' + said + ')');
  assert.equal(await p.evaluate(() => document.querySelectorAll('#dlHist li').length), 0, 'and the card shows what is really there');
  console.log('PASS an undo whose write was refused says the save failed instead of claiming the list came back');
}).catch(error => { console.error(error); process.exitCode = 1; });
