// Practice loops stop at 200 videos on import and said nothing when a restore ran into the cap,
// so the result read "Imported 0 queued, 0 favourites and 0 playlists." as if the backup held
// none. The count of what was left out is now reported beside the ones that came back.
const assert = require('node:assert/strict'), fs = require('node:fs');
const loops = (idp, n) => { const o = {}; for (let i = 0; i < n; i++) o[idp + String(i + 1).padStart(9, '0')] = [{ name: 'Chorus', a: 10, b: 20 }]; return o; };
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(x => { localStorage.setItem('vp-practice-loops.v1', JSON.stringify(x)); localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); }, loops('bk', 1));
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  assert.equal(Object.keys(data.practiceLoops || {}).length, 1, 'the file carries the one loop');
  await p.evaluate(x => { localStorage.setItem('vp-practice-loops.v1', JSON.stringify(x)); }, loops('ph', 200));
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { window.vpConfirm = null; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round3327-practice-loop-cap-import: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'loops.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  const msg = await p.evaluate(() => new Promise(resolve => {
    const el = document.getElementById('libBackupMsg'), seen = [];
    new MutationObserver(() => { seen.push(el.textContent); if (/practice loop lists are full|Reloading to apply/.test(el.textContent)) resolve(el.textContent); }).observe(el, { childList: true, characterData: true, subtree: true });
    setTimeout(() => resolve(seen.join(' | ')), 1800);
  }));
  assert.match(msg, /Not added because the practice loop lists are full: 1/, 'the result says what was left out: ' + msg);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325).catch((e) => { throw new Error('round3327-practice-loop-cap-import: the app never reached its ready flag within its timeout - every state this guard reads after it comes from the booted app, so a timeout here is the finding, not a slow box: ' + e.message); });
  const n = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('vp-practice-loops.v1') || '{}')).length);
  assert.equal(n, 200, 'the device keeps its two hundred: ' + n);
  assert.deepEqual(errors, []);
  console.log('PASS a full practice loop list says how many imported loops it left out');
}).catch(e => { console.error(e); process.exitCode = 1; });
