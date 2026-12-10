// The export summary has named the practice loops since round 407 ("Practice loops
// included: N"), but the import result never mentioned them: restore a backup whose only
// saved content is practice loops and the result read "Imported 0 queued, 0 favourites and
// 0 playlists." with no sign the loops came back - the same gap round 3316 closed for the
// Recently removed bin and round 526 for Watch later.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const loops = { abcdefghijk: [{ name: 'Chorus', a: 10, b: 20 }] };
  await p.evaluate(l => { localStorage.setItem('vp-practice-loops.v1', JSON.stringify(l)); localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); }, loops);
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const saved = await p.evaluate(() => document.getElementById('libBackupMsg').textContent);
  assert.match(saved, /Practice loops included: 1/, 'the export summary names the loops: ' + saved);
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  await p.evaluate(() => { localStorage.removeItem('vp-practice-loops.v1'); });
  await boot();
  const loaded = p.waitForEvent('load').catch(() => {});
  await p.locator('#libImportFile').setInputFiles({ name: 'loops.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  const msg = await p.evaluate(() => new Promise(resolve => {
    const el = document.getElementById('libBackupMsg'), seen = [];
    new MutationObserver(() => { seen.push(el.textContent); if (/Practice loops restored/.test(el.textContent)) resolve(el.textContent); }).observe(el, { childList: true, characterData: true, subtree: true });
    setTimeout(() => resolve(seen.join(' | ')), 1100);
  }));
  assert.match(msg, /Practice loops restored: 1/, 'the import result names the practice loops: ' + msg);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const back = await p.evaluate(() => localStorage.getItem('vp-practice-loops.v1') || '');
  assert.match(back, /Chorus/, 'the loop is on the device: ' + back);
  assert.deepEqual(errors, []);
  console.log('PASS the practice loops are named in the import result');
}).catch(e => { console.error(e); process.exitCode = 1; });
