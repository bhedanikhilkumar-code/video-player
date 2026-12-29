// Moments stop at 200 videos on import and said nothing when a restore ran into the cap, so the
// result read "Imported 0 queued, 0 favourites and 0 playlists." as if the backup held none.
const assert = require('node:assert/strict'), fs = require('node:fs');
const mkv = (idp, n) => { const o = {}; for (let i = 0; i < n; i++) o[idp + String(i + 1).padStart(9, '0')] = [{ t: 10, name: 'A' }, { t: 40, name: 'B' }]; return o; };
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(x => { localStorage.setItem('vp-marks.v1', JSON.stringify(x)); localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); }, mkv('bk', 1));
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  assert.equal(Object.keys(data.moments || {}).length, 1, 'the file carries the moments video');
  await p.evaluate(x => { localStorage.setItem('vp-marks.v1', JSON.stringify(x)); }, mkv('ph', 200));
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { window.vpConfirm = null; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round3326-moments-cap-import: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'mom.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  const msg = await p.evaluate(() => new Promise(resolve => {
    const el = document.getElementById('libBackupMsg'), seen = [];
    new MutationObserver(() => { seen.push(el.textContent); if (/moment lists are full|Reloading to apply/.test(el.textContent)) resolve(el.textContent); }).observe(el, { childList: true, characterData: true, subtree: true });
    setTimeout(() => resolve(seen.join(' | ')), 1800);
  }));
  assert.match(msg, /Not added because the moment lists are full: 2/, 'the result names the moments: ' + msg);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325).catch((e) => { throw new Error('round3326-moments-cap-import: the app never reached its ready flag within its timeout - every state this guard reads after it comes from the booted app, so a timeout here is the finding, not a slow box: ' + e.message); });
  const n = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('vp-marks.v1') || '{}')).length);
  assert.equal(n, 200, 'the device keeps its two hundred: ' + n);
  assert.deepEqual(errors, []);
  console.log('PASS a full moments list says how many imported moments it left out');
}).catch(e => { console.error(e); process.exitCode = 1; });
