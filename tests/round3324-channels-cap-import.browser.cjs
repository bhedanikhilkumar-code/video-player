// A backup's channels were dropped in silence once the device already held its 30: the import
// result said "Imported 0 queued, 0 favourites and 0 playlists." with nothing about them, so a
// restore onto a full device looked like the backup had no channels. Queue, Watch later, history,
// playlists and notes now report their cap drops; channels did not.
const assert = require('node:assert/strict'), fs = require('node:fs');
const chans = (pfx, n) => Array.from({ length: n }, (_, i) => ({ n: pfx + ' channel ' + (i + 1), u: 'https://www.youtube.com/@' + pfx.toLowerCase() + (i + 1) }));
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(x => { localStorage.setItem('vp-chans.v1', JSON.stringify(x)); localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); }, chans('Backup', 2));
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  assert.equal((data.channels || []).length, 2, 'the file carries the two channels');
  await p.evaluate(x => { localStorage.setItem('vp-chans.v1', JSON.stringify(x)); }, chans('Phone', 30));
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { window.vpConfirm = null; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round3324-channels-cap-import: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'chans.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  const msg = await p.evaluate(() => new Promise(resolve => {
    const el = document.getElementById('libBackupMsg'), seen = [];
    new MutationObserver(() => { seen.push(el.textContent); if (/channel list is full/.test(el.textContent)) resolve(el.textContent); }).observe(el, { childList: true, characterData: true, subtree: true });
    setTimeout(() => resolve(seen.join(' | ')), 1800);
  }));
  assert.match(msg, /Not added because the channel list is full at 30: 2/, 'the import result says the channels were left out: ' + msg);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const n = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-chans.v1') || '[]').length);
  assert.equal(n, 30, 'the device keeps its 30 channels: ' + n);
  assert.deepEqual(errors, []);
  console.log('PASS a full channel list says how many imported channels it left out');
}).catch(e => { console.error(e); process.exitCode = 1; });
