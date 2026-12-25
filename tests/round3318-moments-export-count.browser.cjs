// The import result has named the restored moments since round 261 ("Moments restored: N"),
// but the export summary never counted them: save a backup whose only saved content is
// moments and the summary read "Backup saved (0 queued, 0 favourites, 0 playlists)." with no
// sign the moments went in - the mirror of round 3316/3317 on the export side.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const marks = { abcdefghijk: [{ t: 12, name: 'Intro' }, { t: 61, name: 'Chorus' }] };
  await p.evaluate(m => { localStorage.setItem('vp-marks.v1', JSON.stringify(m)); localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); }, marks);
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const saved = await p.evaluate(() => document.getElementById('libBackupMsg').textContent);
  assert.match(saved, /Moments included: 2/, 'the export summary names the moments: ' + saved);
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  assert.equal(Object.keys(data.moments || {}).length, 1, 'the file really carries the moments');
  await p.evaluate(() => { localStorage.removeItem('vp-marks.v1'); });
  await boot();
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round3318-moments-export-count: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'moments.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  const msg = await p.evaluate(() => new Promise(resolve => {
    const el = document.getElementById('libBackupMsg'), seen = [];
    new MutationObserver(() => { seen.push(el.textContent); if (/Moments restored/.test(el.textContent)) resolve(el.textContent); }).observe(el, { childList: true, characterData: true, subtree: true });
    setTimeout(() => resolve(seen.join(' | ')), 1800);
  }));
  assert.match(msg, /Moments restored: 2/, 'the import result names the moments: ' + msg);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  assert.deepEqual(errors, []);
  console.log('PASS the moments are counted in the export summary and named in the import result');
}).catch(e => { console.error(e); process.exitCode = 1; });
