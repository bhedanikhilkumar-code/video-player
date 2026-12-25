// Round 7426: an import whose settings could not be stored still said "Settings restored.
// Reloading to apply..." and reloaded - straight back into the old theme and language, with
// nothing said about it. savePrefs() reports a refused write only through the storage note,
// and the import never asked, so the switch was announced and then silently dropped.
const assert = require('node:assert/strict');
require('/downloads/vp/tests/round538-harness.cjs')(async ({ p, boot, errors }) => {
  const backup = (prefs) => ({ app: 'hd-video-player', version: 2, queue: [], favourites: [], playlists: [], settings: { prefs } });

  // 1. Refused prefs write: no "Settings restored", the storage note instead, and no reload
  //    (a reload would throw the switch away and land the user back where they started).
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-prefs.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
    window.__vpProbe7426 = 1;
  });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup({ lang: 'en', theme: 'dark' }))) });
  await p.waitForFunction(() => document.getElementById('libBackupMsg').textContent.length > 0);
  await p.waitForTimeout(2500);
  const refused = await p.evaluate(() => ({ msg: document.getElementById('libBackupMsg').textContent, alive: window.__vpProbe7426 === 1, theme: document.documentElement.getAttribute('data-theme') }));
  assert.equal(refused.alive, true, 'the page must not reload for a settings import that could not be stored');
  assert.equal(/Settings restored/.test(refused.msg), false, 'the card must not claim the settings were restored: ' + refused.msg);
  assert.match(refused.msg, /storage is full or blocked/, 'the card must say the settings could not be saved: ' + refused.msg);
  assert.equal(refused.theme, 'light', 'nothing was stored, so the theme is unchanged');

  // 2. Control: the same import on a device that accepts the write still applies it and reloads.
  await boot();
  await p.evaluate(() => { window.__vpProbe7426 = 1; });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup({ lang: 'en', theme: 'dark' }))) });
  await p.waitForFunction(() => document.getElementById('libBackupMsg').textContent.length > 0);
  await p.waitForTimeout(2500);
  const ok = await p.evaluate(() => ({ alive: window.__vpProbe7426 === 1, theme: document.documentElement.getAttribute('data-theme') }));
  assert.equal(ok.alive, false, 'a stored settings import must reload to apply');
  assert.equal(ok.theme, 'dark', 'the imported theme must be in effect after the reload');
  assert.deepEqual(errors, []);
  console.log('PASS a refused settings import says so and does not reload');
});
