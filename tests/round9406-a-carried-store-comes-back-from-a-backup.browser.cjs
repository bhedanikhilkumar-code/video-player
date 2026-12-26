// Round 9406: the store classification asks every store to be either carried by the backup or listed as device-only. The
// other direction of that contract is that a store called carried actually comes back from a backup file, so this drives
// the app's own import with a backup holding one saved channel and reads the store afterwards. vp-chans.v1 is the store
// 9405 touched, and it is classified as carried ("channels and the per-channel maps").
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const get = (k) => p.evaluate((kk) => { try { return localStorage.getItem(kk); } catch (e) { return 'ERR'; } }, k);
  await boot();
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(800);
  const errors = []; p.on('pageerror', (e) => errors.push(String(e.message).slice(0, 90)));
  assert.equal(await get('vp-chans.v1'), null, 'nothing is saved before the import');
  const backup = { app: 'video-player', type: 'backup', savedAt: new Date().toISOString(), queue: [], favourites: [], playlists: [], channels: [{ n: 'Backup Channel', u: '' }] };
  let drove = 'ok';
  try {
    await p.locator('#libImportFile').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  } catch (e) { drove = 'failed: ' + e.message.slice(0, 80); }
  assert.equal(drove, 'ok', 'the backup import input is there to drive');
  await p.waitForTimeout(2500);
  const said = await p.evaluate(() => { const el = document.getElementById('libBackupMsg'); return el ? (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160) : ''; });
  const stored = await get('vp-chans.v1');
  let parsed = null; try { parsed = JSON.parse(stored || 'null'); } catch (e) {}
  assert.ok(Array.isArray(parsed) && parsed.some(c => c && c.n === 'Backup Channel'), 'the carried channel comes back from the backup (' + String(stored).slice(0, 140) + ') said: ' + said);
  // the other half of the reason those copies are classified device-only: a backup file cannot put one back
  const withCorrupt = Object.assign({}, backup, { 'vp-corrupt-vp-library.v1': '{"hist":[{"id":"aaaaaaaaaaa"', settings: { prefs: { lang: 'en' } } });
  await p.locator('#libImportFile').setInputFiles({ name: 'backup2.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(withCorrupt)) });
  await p.waitForTimeout(2000);
  const corruptKeys = await p.evaluate(() => Object.keys(localStorage).filter(k => k.indexOf('vp-corrupt-') === 0));
  assert.deepEqual(corruptKeys, [], 'a backup file cannot restore a damaged-store copy onto this device (' + JSON.stringify(corruptKeys) + ')');
  assert.deepEqual(errors, [], 'nothing threw (' + errors.join(' | ') + ')');
  console.log('PASS a store the classification calls carried is restored by the backup path (' + String(stored).slice(0, 60) + '), and a damaged-store copy is not');
}).catch(e => { console.error(e); process.exitCode = 1; });
