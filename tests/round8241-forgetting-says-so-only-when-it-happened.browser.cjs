// Round 8241: forgetting a remembered video wrote every store, ignored whether the write landed, and said
// "Forgotten." anyway. On a device that refuses the write the memory stayed and the person was told it was gone -
// the same lie round 475 closed for the writes themselves, in the message instead of the store.
// The test refuses vp-vmem.v1 only, clicks Remove on the remembered-videos row, and requires the storage warning
// instead of "Forgotten." with the memory still in the store; then it lets storage work and requires the second
// click to forget it for real.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => { localStorage.setItem('vp-vmem.v1', JSON.stringify({ 'aaaaaaaaaaa': { speed: 1.5 } })); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  // the card lives in the controls panel
  await p.evaluate(() => { var c = document.getElementById('controls'); if (c) c.hidden = false; });
  await p.waitForTimeout(300);
  const rows = await p.locator('#vmemList280 li').count();
  assert.ok(rows >= 1, 'the remembered video is listed: ' + rows);

  await p.evaluate(() => {
    window.__set8241 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-vmem.v1') throw new DOMException('QuotaExceededError'); return window.__set8241.call(this, k, v); };
    var t = document.getElementById('vpToast'); if (t) t.textContent = '';
  });
  await p.locator('#vmemList280 li button', { hasText: 'Remove' }).first().click();
  await p.waitForTimeout(1600);
  const refused = await p.evaluate(() => { var t = document.getElementById('vpToast'); return t ? t.textContent : ''; });
  assert.doesNotMatch(refused, /Forgotten\./, 'a refused forget is not reported as done: ' + JSON.stringify(refused));
  assert.match(refused, /Could not save/, 'and the storage warning speaks instead: ' + JSON.stringify(refused));
  const still = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-vmem.v1') || '{}'));
  assert.ok(still['aaaaaaaaaaa'], 'the memory is still there, so the warning is true: ' + JSON.stringify(still));

  // storage works again: the same click forgets it for real
  await p.evaluate(() => { Storage.prototype.setItem = window.__set8241; var t = document.getElementById('vpToast'); if (t) t.textContent = ''; });
  await p.locator('#vmemList280 li button', { hasText: 'Remove' }).first().click();
  await p.waitForTimeout(800);
  const done = await p.evaluate(() => { var t = document.getElementById('vpToast'); return t ? t.textContent : ''; });
  assert.match(done, /Forgotten\./, 'and a real forget says so: ' + JSON.stringify(done));
  const gone = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-vmem.v1') || '{}'));
  assert.ok(!gone['aaaaaaaaaaa'], 'the memory is gone: ' + JSON.stringify(gone));
  assert.deepEqual(errors, []);
  console.log('PASS forgetting says Forgotten. only when the memory actually went');
}).catch(e => { console.error(e); process.exitCode = 1; });
