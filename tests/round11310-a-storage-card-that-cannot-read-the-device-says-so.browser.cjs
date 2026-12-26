// Round 11310: the storage card's list is built in a try that swallows the error, so a browser that refuses access to the
// device's storage rendered exactly like an empty one - no count, no rows, the usual hint. A person trying to manage or
// clear their data was told their device holds nothing. Observable: the card says it cannot read this device's storage,
// and it does not present itself as empty.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaa1', title: 'Row one' }], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ aaaaaaaaaa1: 'a note' }));
  });
  await boot();
  await p.waitForTimeout(600);
  const readable = await p.evaluate(() => {
    const d = document.getElementById('storageCard298'); if (d) { d.open = true; d.dispatchEvent(new Event('toggle')); }
    return null;
  });
  await p.waitForTimeout(600);
  const ok = await p.evaluate(() => ({
    sum: (document.getElementById('storageSum298') || {}).textContent || '',
    hint: (document.getElementById('storageHint298') || {}).textContent || ''
  }));
  assert.match(ok.sum, /entries/, 'a readable device lists its entries: ' + ok.sum);
  // now the same card on a browser that refuses access to the device's storage
  await p.evaluate(() => {
    const key = Storage.prototype.key, getItem = Storage.prototype.getItem;
    Storage.prototype.key = function () { const e = new Error('SecurityError'); e.name = 'SecurityError'; throw e; };
    Storage.prototype.getItem = function (k) { if (String(k).indexOf('vp-') === 0) { const e = new Error('SecurityError'); e.name = 'SecurityError'; throw e; } return getItem.call(this, k); };
  });
  await p.evaluate(() => { const d = document.getElementById('storageCard298'); if (d) { d.open = false; d.dispatchEvent(new Event('toggle')); } });
  await p.waitForTimeout(300);
  await p.evaluate(() => { const d = document.getElementById('storageCard298'); if (d) { d.open = true; d.dispatchEvent(new Event('toggle')); } });
  await p.waitForTimeout(600);
  const blocked = await p.evaluate(() => ({
    sum: (document.getElementById('storageSum298') || {}).textContent || '',
    hint: (document.getElementById('storageHint298') || {}).textContent || '',
    rows: (document.getElementById('storageRows298') || {}).textContent || ''
  }));
  assert.doesNotMatch(blocked.sum, /\(0 entries|\(\s*0/, 'it does not count an unreadable device as empty: ' + blocked.sum);
  assert.match(blocked.hint + ' ' + blocked.sum, /cannot read|could not read|blocking/i, 'it says the device cannot be read: ' + (blocked.hint + ' | ' + blocked.sum).slice(0, 200));
  assert.deepEqual(errors, []);
  console.log('PASS a storage card that cannot read the device says so');
}).catch(error => { console.error(error); process.exitCode = 1; });
