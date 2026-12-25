// Lyrics stop at 100 videos on import and said nothing when a restore ran into the cap, so the
// result read "Imported 0 queued, 0 favourites and 0 playlists." as if the backup held none.
const assert = require('node:assert/strict'), fs = require('node:fs');
const lyr = (pfx, n, idp) => { const o = {}; for (let i = 0; i < n; i++) o[idp + String(i + 1).padStart(9, '0')] = pfx + ' lyric line ' + (i + 1); return o; };
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(x => { localStorage.setItem('vp-lyrics.v1', JSON.stringify(x)); localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); }, lyr('Backup', 2, 'bk'));
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  assert.equal(Object.keys(data.lyrics || {}).length, 2, 'the file carries the two lyrics');
  await p.evaluate(x => { localStorage.setItem('vp-lyrics.v1', JSON.stringify(x)); }, lyr('Phone', 100, 'ph'));
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { window.vpConfirm = null; });
  await p.locator('#libImportFile').setInputFiles({ name: 'lyr.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  const msg = await p.evaluate(() => new Promise(resolve => {
    const el = document.getElementById('libBackupMsg'), seen = [];
    new MutationObserver(() => { seen.push(el.textContent); if (/lyrics list is full|Reloading to apply/.test(el.textContent)) resolve(el.textContent); }).observe(el, { childList: true, characterData: true, subtree: true });
    setTimeout(() => resolve(seen.join(' | ')), 1800);
  }));
  assert.match(msg, /Not added because the lyrics list is full at 100: 2/, 'the result names the lyrics: ' + msg);
  await p.waitForFunction(() => window.__vpMainOk325).catch((e) => { throw new Error('round3325-lyrics-cap-import: the app never reached its ready flag within its timeout - every state this guard reads after it comes from the booted app, so a timeout here is the finding, not a slow box: ' + e.message); });
  const n = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('vp-lyrics.v1') || '{}')).length);
  assert.equal(n, 100, 'the device keeps its hundred: ' + n);
  assert.deepEqual(errors, []);
  console.log('PASS a full lyrics list says how many imported lyrics it left out');
}).catch(e => { console.error(e); process.exitCode = 1; });
