// A backup's notes were dropped in silence once the device already held its 200: the import
// result said "Imported 0 queued, 0 favourites and 0 playlists." with nothing about them, so a
// restore onto a full device looked like the backup had no notes. Queue, Watch later, history and
// playlists now report their cap drops; notes did not.
const assert = require('node:assert/strict'), fs = require('node:fs');
const notes = (pfx, n, idp) => { const o = {}; for (let i = 0; i < n; i++) o[idp + String(i + 1).padStart(9, '0')] = pfx + ' note ' + (i + 1); return o; };
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(x => { localStorage.setItem('vp-notes.v1', JSON.stringify(x)); localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); }, notes('Backup', 2, 'bk'));
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  assert.equal(Object.keys(data.notes || {}).length, 2, 'the file carries the two notes');
  await p.evaluate(x => { localStorage.setItem('vp-notes.v1', JSON.stringify(x)); }, notes('Phone', 200, 'ph'));
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { window.vpConfirm = null; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round3323-notes-cap-import: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  const msg = await p.evaluate(() => new Promise(resolve => {
    const el = document.getElementById('libBackupMsg'), seen = [];
    new MutationObserver(() => { seen.push(el.textContent); if (/notes list is full/.test(el.textContent)) resolve(el.textContent); }).observe(el, { childList: true, characterData: true, subtree: true });
    setTimeout(() => resolve(seen.join(' | ')), 1800);
  }));
  assert.match(msg, /Not added because the notes list is full at 200: 2/, 'the import result says the notes were left out: ' + msg);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const n = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('vp-notes.v1') || '{}')).length);
  assert.equal(n, 200, 'the device keeps its 200 notes: ' + n);
  assert.deepEqual(errors, []);
  console.log('PASS a full notes list says how many imported notes it left out');
}).catch(e => { console.error(e); process.exitCode = 1; });
