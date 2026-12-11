// Round 8243: the remembered-videos card's "Forget everything" said "Forgot {n} videos." no matter what the stores
// took. Round 8241 made forget() report whether its writes landed, so the count is now said only when every one of
// them did - and a refusal puts the app's one storage warning in front of the person instead, with no Undo offered
// for a clear that did not happen.
// The test puts two memories in the store, refuses vp-vmem.v1, clicks the card's clear, and requires the warning
// rather than a count with the memories still there; then it lets storage work and requires the real clear to count.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => { localStorage.setItem('vp-vmem.v1', JSON.stringify({ 'aaaaaaaaaaa': { speed: 1.5 }, 'bbbbbbbbbbb': { vol: 0.4 } })); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { var c = document.getElementById('controls'); if (c) c.hidden = false; var b = document.getElementById('vmemClear280'); if (b) b.hidden = false; });
  const rows = await p.locator('#vmemList280 li').count();
  assert.ok(rows >= 2, 'both remembered videos are listed: ' + rows);

  await p.evaluate(() => {
    window.__set8243 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-vmem.v1') throw new DOMException('QuotaExceededError'); return window.__set8243.call(this, k, v); };
    var t = document.getElementById('vpToast'); if (t) t.textContent = '';
  });
  await p.evaluate(() => { var b = document.getElementById('vmemClear280'); if (b) b.click(); });
  await p.waitForTimeout(1800);
  const refused = await p.evaluate(() => { var t = document.getElementById('vpToast'); return t ? t.textContent : ''; });
  assert.doesNotMatch(refused, /Forgot \d+ videos/, 'a refused clear does not count anything: ' + JSON.stringify(refused));
  assert.match(refused, /Could not save/, 'the storage warning speaks instead: ' + JSON.stringify(refused));
  const still = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('vp-vmem.v1') || '{}')).length);
  assert.equal(still, 2, 'both memories are still there, so the warning is true: ' + still);

  await p.evaluate(() => { Storage.prototype.setItem = window.__set8243; var t = document.getElementById('vpToast'); if (t) t.textContent = ''; var b = document.getElementById('vmemClear280'); if (b) b.hidden = false; });
  await p.evaluate(() => { var b = document.getElementById('vmemClear280'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const done = await p.evaluate(() => { var t = document.getElementById('vpToast'); return t ? t.textContent : ''; });
  assert.match(done, /Forgot 2 videos/, 'and a real clear counts what it forgot: ' + JSON.stringify(done));
  const gone = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('vp-vmem.v1') || '{}')).length);
  assert.equal(gone, 0, 'the store is empty: ' + gone);
  assert.deepEqual(errors, []);
  console.log('PASS the card-level forget counts only what it actually forgot');
}).catch(e => { console.error(e); process.exitCode = 1; });
