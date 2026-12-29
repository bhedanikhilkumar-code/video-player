// A backup's history rows beyond the device's history cap were dropped in silence: the import
// result said "History restored: 0" and nothing else, so a restore onto a phone whose history
// already held its cap looked like the backup simply had no history. The queue and Watch later
// have reported their cap drops ("Not added because the list holds 50 at most: N"); history
// never did.
const assert = require('node:assert/strict'), fs = require('node:fs');
const rows = (pfx, n) => Array.from({ length: n }, (_, i) => ({ id: pfx + String(i + 1).padStart(6, '0'), title: pfx + ' ' + (i + 1), ts: Date.now() - i * 60000 }));
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const backupRows = rows('backu', 3);
  await p.evaluate(h => { localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: h })); }, backupRows);
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  assert.equal((data.history || []).length, 3, 'the file carries the three history rows');
  await p.evaluate(h => { localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: h })); }, rows('hist0', 20));
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  // The round 243 gate asks before an import that would add rows; with it removed the file
  // goes straight to the import this test is about (the cap drop, not the dialog).
  await p.evaluate(() => { window.vpConfirm = null; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round3319-history-full-import: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'hist.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  const msg = await p.evaluate(() => new Promise(resolve => {
    const el = document.getElementById('libBackupMsg'), seen = [];
    new MutationObserver(() => { seen.push(el.textContent); if (/history is full/.test(el.textContent)) resolve(el.textContent); }).observe(el, { childList: true, characterData: true, subtree: true });
    // Round 10112: a file that carries settings reloads the page 1.2 s after the import (round 9413 keeps the line
    // across that reload), so this read has to settle before the navigation or the context is destroyed under it.
    setTimeout(() => resolve(seen.join(' | ')), 900);
  }));
  assert.match(msg, /Not added because history is full at 20: 3/, 'the import result says the history rows were left out: ' + msg);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const hist = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []);
  assert.equal(hist.length, 20, 'the phone history is unchanged at its cap: ' + hist.length);
  assert.deepEqual(errors, []);
  console.log('PASS a full history says how many imported rows it left out');
}).catch(e => { console.error(e); process.exitCode = 1; });
