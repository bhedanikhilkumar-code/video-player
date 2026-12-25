// Round 8245: the Recent downloads card's Clear said "Recent downloads cleared" and offered Undo whether or not the
// removal landed. A refused removal left the list in storage while the card said it was gone - the same rule round
// 8244 applied to the storage card, on the card a person uses to clear this list.
// The test seeds two downloads, makes removeItem throw for that one key, clicks Clear, and requires the storage
// warning rather than the claim, with the list still stored; then it lets removal work and requires a real clear.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.setItem('vp-dl-hist', JSON.stringify([
      { url: 'https://example.test/one.mp4', title: 'one', t: 100 },
      { url: 'https://example.test/two.mp4', title: 'two', t: 200 }
    ]));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { var w = document.getElementById('dlHistWrap'); if (w) w.hidden = false; var t = document.getElementById('vpToast'); if (t) t.textContent = ''; });
  const rows = await p.locator('#dlHist li').count();
  assert.ok(rows >= 2, 'both downloads are listed: ' + rows);

  await p.evaluate(() => {
    window.__rm8245 = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (k) { if (k === 'vp-dl-hist') throw new DOMException('SecurityError'); return window.__rm8245.call(this, k); };
    var t = document.getElementById('vpToast'); if (t) t.textContent = '';
  });
  await p.locator('#dlHistClear').click();
  await p.waitForTimeout(1500);
  const refused = await p.evaluate(() => { var t = document.getElementById('vpToast'); return t ? t.textContent : ''; });
  assert.doesNotMatch(refused, /Recent downloads cleared/, 'a refused clear does not claim it cleared: ' + JSON.stringify(refused));
  assert.match(refused, /Could not save/, 'the storage warning speaks instead: ' + JSON.stringify(refused));
  const still = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-dl-hist') || '[]') || []).length);
  assert.equal(still, 2, 'the list is still stored, so the warning is true: ' + still);

  await p.evaluate(() => { Storage.prototype.removeItem = window.__rm8245; var t = document.getElementById('vpToast'); if (t) t.textContent = ''; });
  await p.locator('#dlHistClear').click();
  await p.waitForTimeout(900);
  const done = await p.evaluate(() => { var t = document.getElementById('vpToast'); return t ? t.textContent : ''; });
  assert.match(done, /Recent downloads cleared/, 'and a real clear says so: ' + JSON.stringify(done));
  const gone = await p.evaluate(() => localStorage.getItem('vp-dl-hist'));
  assert.ok(gone === null || gone === '[]', 'the list is gone: ' + JSON.stringify(gone));
  assert.deepEqual(errors, []);
  console.log('PASS the recent downloads clear says so only when the list actually went');
}).catch(e => { console.error(e); process.exitCode = 1; });
