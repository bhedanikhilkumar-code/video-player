// A backup's playlists were dropped in silence once the device already held its 30: the import
// result said "Imported 0 queued, 0 favourites and 0 playlists." with nothing about the ones it
// refused, so a restore onto a full device looked like the backup had no playlists. The queue,
// Watch later and history now report their cap drops; playlists did not.
const assert = require('node:assert/strict'), fs = require('node:fs');
const pl = (pfx, n) => Array.from({ length: n }, (_, i) => ({ name: pfx + ' ' + (i + 1), items: [{ id: 'pl' + String(i + 1).padStart(9, '0'), title: pfx + ' ' + (i + 1) }] }));
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(x => { localStorage.setItem('vp-playlists.v1', JSON.stringify(x)); localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); }, pl('Backup', 2));
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  assert.equal((data.playlists || []).length, 2, 'the file carries the two playlists');
  await p.evaluate(x => { localStorage.setItem('vp-playlists.v1', JSON.stringify(x)); }, pl('Full', 30));
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { window.vpConfirm = null; });
  const loaded = p.waitForEvent('load').catch(() => {});
  await p.locator('#libImportFile').setInputFiles({ name: 'pl.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  const msg = await p.evaluate(() => new Promise(resolve => {
    const el = document.getElementById('libBackupMsg'), seen = [];
    new MutationObserver(() => { seen.push(el.textContent); if (/playlist list is full/.test(el.textContent)) resolve(el.textContent); }).observe(el, { childList: true, characterData: true, subtree: true });
    setTimeout(() => resolve(seen.join(' | ')), 1100);
  }));
  assert.match(msg, /Not added because the playlist list is full at 30: 2/, 'the import result says the playlists were left out: ' + msg);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const n = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).length);
  assert.equal(n, 30, 'the device keeps its 30 playlists: ' + n);
  assert.deepEqual(errors, []);
  console.log('PASS a full playlist list says how many imported playlists it left out');
}).catch(e => { console.error(e); process.exitCode = 1; });
