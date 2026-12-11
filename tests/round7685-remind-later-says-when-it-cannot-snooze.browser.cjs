// Run: node tests/round7685-remind-later-says-when-it-cannot-snooze.browser.cjs
// Round 7685: "Remind me later" swallowed a refused write and re-rendered, so on a full or blocked device the click did
// nothing at all and the reminder stayed without a word. It now says the snooze could not be saved, and only when the
// store really refused it.
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const assert = require('node:assert/strict');
  await boot();
  const ageLine = () => p.evaluate(() => (document.getElementById('backupAge') || {}).textContent || '');
  const snoozed = () => p.evaluate(() => localStorage.getItem('vp-backup-snooze.v1'));
  const clickLater = () => p.evaluate(() => document.getElementById('backupLaterBtn').click());

  // 1) the device refuses the snooze: the click must say so instead of doing nothing
  await p.evaluate(() => {
    localStorage.removeItem('vp-backup-snooze.v1');
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-backup-snooze.v1') throw new Error('QuotaExceededError'); return real.call(this, k, v); };
  });
  await clickLater();
  await p.waitForTimeout(250);
  assert.equal(await snoozed(), null, 'nothing was stored, so the reminder is not silently snoozed');
  const said = await ageLine();
  assert.match(said, /Could not snooze this reminder/, 'the line says the snooze was not saved: ' + JSON.stringify(said));

  // 2) the same click with storage working snoozes it and clears the note
  await p.evaluate(() => { const real = Storage.prototype.setItem; Storage.prototype.setItem = real; });
  await p.evaluate(() => { Storage.prototype.setItem = Storage.prototype.setItem; });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await clickLater();
  await p.waitForTimeout(250);
  assert.ok(await snoozed(), 'a working store keeps the snooze: ' + JSON.stringify(await snoozed()));
  assert.doesNotMatch(await ageLine(), /Could not snooze this reminder/, 'and the failure note is gone: ' + JSON.stringify(await ageLine()));
  assert.deepEqual(errors, []);
  console.log('PASS Remind me later says when it cannot snooze, and stays quiet when it can');
}).catch(e => { console.error(e); process.exitCode = 1; });
