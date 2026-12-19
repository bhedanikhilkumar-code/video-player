// Round 11327: the export reads about sixty saved stores in a loop whose catch swallows the error, so a store the browser
// refused to read was simply missing from the file while the line said "Backup saved (1 queued, 0 favourites, 0
// playlists)." A person carried away a backup that was not complete and had no way to know. Observable: the line names
// the stores it could not read, and the file really lacks them.
const fs = require('fs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const KEY = 'vp-tags.v1';
  await p.evaluate((key) => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaa1', title: 'Row one' }], favs: [], hist: [], later: [] }));
    localStorage.setItem(key, JSON.stringify({ aaaaaaaaaa1: ['tagonly'] }));
  }, KEY);
  await boot();
  await p.waitForTimeout(900);
  const held = await p.evaluate((key) => { try { return localStorage.getItem(key); } catch (e) { return null; } }, KEY);
  assert.ok(held && JSON.parse(held).aaaaaaaaaa1, 'the device holds the tags this export will not be able to read');
  await p.evaluate((key) => {
    const getItem = Storage.prototype.getItem;
    Storage.prototype.getItem = function (k) { if (String(k) === key) { const e = new Error('SecurityError'); e.name = 'SecurityError'; throw e; } return getItem.call(this, k); };
  }, KEY);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
  const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const msg = await p.evaluate(() => ((document.getElementById('libBackupMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  assert.equal(bk.settings && bk.settings[KEY], undefined, 'the file really lacks the store it could not read');
  assert.match(msg, /could not be read/i, 'the line says a store could not be read: ' + msg.slice(0, 200));
  assert.match(msg, /not in this file|missing/i, 'and says it is not in the file: ' + msg.slice(0, 200));
  assert.deepEqual(errors, []);
  console.log('PASS a backup that could not read a store says so');
}).catch(error => { console.error(error); process.exitCode = 1; });
