// Round 11319: two more surfaces read the whole device inside a try that swallows the error. The Storage check said "Used by
// this app: 0 B (0%) of about 5 MB - Plenty of room", and the settings meter said "Saved on this device: 0 B", on a browser
// that refuses access to the device's storage. Observable: both say they cannot read the device, and neither reports 0.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaa1', title: 'Row one' }], favs: [], hist: [], later: [] }));
  });
  await boot();
  await p.waitForTimeout(600);
  const okPanel = await p.evaluate(() => { const b = document.getElementById('storChkBtn'); if (b) b.click(); return null; });
  await p.waitForTimeout(500);
  const okText = await p.evaluate(() => (document.getElementById('storChkPanel') || {}).textContent || '');
  assert.match(okText, /Used by this app/, 'a readable device measures the app: ' + okText.slice(0, 120));
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); if (b) b.click(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => {
    const key = Storage.prototype.key, getItem = Storage.prototype.getItem;
    Storage.prototype.key = function () { const e = new Error('SecurityError'); e.name = 'SecurityError'; throw e; };
    Storage.prototype.getItem = function (k) { if (String(k).indexOf('vp-') === 0) { const e = new Error('SecurityError'); e.name = 'SecurityError'; throw e; } return getItem.call(this, k); };
  });
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); if (b) b.click(); });
  await p.waitForTimeout(700);
  const blockedPanel = await p.evaluate(() => (document.getElementById('storChkPanel') || {}).textContent || '');
  await p.evaluate(() => { const b = document.getElementById('storBtn'); if (b) b.click(); });
  await p.waitForTimeout(500);
  const blockedMeter = await p.evaluate(() => (document.getElementById('storInfo') || {}).textContent || '');
  assert.doesNotMatch(blockedPanel, /0 B \(0%\)/, 'the check does not report an unreadable device as empty: ' + blockedPanel.slice(0, 160));
  assert.match(blockedPanel, /cannot read|could not read|blocking/i, 'the check says it cannot read the device: ' + blockedPanel.slice(0, 160));
  assert.doesNotMatch(blockedMeter, /Saved on this device:\s*0 B/, 'the meter does not report an unreadable device as empty: ' + blockedMeter.slice(0, 160));
  assert.match(blockedMeter, /cannot read|could not read|blocking/i, 'the meter says it cannot read the device: ' + blockedMeter.slice(0, 160));
  assert.deepEqual(errors, []);
  console.log('PASS a storage check and a storage meter that cannot read the device say so');
}).catch(error => { console.error(error); process.exitCode = 1; });
