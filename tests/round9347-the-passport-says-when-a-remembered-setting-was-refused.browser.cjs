// Round 9347: importing a video passport set the remembered settings and then said "Remembered settings added."
// whatever the write did. With the store refusing vp-vmem.v1 the memory took back what it held (9344), so the line
// claimed settings the device had dropped and the passport counted as an import. The line now says what happened.
const assert = require('node:assert/strict');
const vid = n => String(n).padStart(11, '0');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await boot();
  const passport = { kind: 'vp-video-passport', v: 1, id: vid(71), title: 'Passport file', memory: { speed: 1.5, vol: 60 } };
  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-vmem.v1') throw new Error('QuotaExceededError'); return real.call(this, k, v); };
  });
  await p.locator('#passImpFile449').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(passport)) });
  await p.getByRole('button', { name: 'Import selected items' }).click();
  await p.waitForFunction(() => (document.getElementById('passMsg449') || {}).textContent.length > 0, null, { timeout: 15000 });
  const msg = await p.evaluate(() => document.getElementById('passMsg449').textContent);
  assert.doesNotMatch(msg, /Remembered settings added\./, 'a refused write is not called added: ' + msg);
  assert.match(msg, /Remembered settings could not be saved - browser storage is full or blocked\./,
    'and it says the storage refused it: ' + msg);
  assert.equal(await p.evaluate(() => localStorage.getItem('vp-vmem.v1')), null, 'the store it refused holds nothing');
  console.log('PASS the passport says when a remembered setting was refused');
}).catch(e => { console.error(e); process.exitCode = 1; });
