// Round 3319 pinned the old rule: an import onto a phone whose history already held its size dropped the
// file's extra rows and named the drop ("Not added because history is full at 20: 3").
//
// Round 3319 (w31, test-only repair): the app changed under that pin. The history size now governs what the list
// DRAWS, and the rows over it stay in the store for a search and a backup (the round that changed this left its
// reason in the render path: "25 stored at cap 20 drew 20 ... the rows over it stay in the store for a search and a
// backup"). So an import adds every row the file carries and has nothing to drop, and the line says so:
// "History restored: 3". Measured on the tip at 390x844: store 23 at size 20, the three file rows in it, 20 rows
// drawn, and no "Not added because history is full" sentence. This guard pins that contract.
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
  /* Round 3319 (w31, test-only): the app now keeps the rows over the size in the store - the list draws its cap and the
     extra rows stay for a search and a backup - so an import adds every row the file carries and has nothing to drop.
     The line names what came in, the store holds the three over the size, the list still draws the size, and nothing
     claims a drop that did not happen. */
  assert.match(msg, /History restored: 3/, 'the import result names the three history rows it restored: ' + msg);
  assert.doesNotMatch(msg, /Not added because history is full/, 'and claims no drop, because nothing was dropped: ' + msg);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const hist = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []);
  assert.equal(hist.length, 23, 'the store holds the three restored rows over the size of 20: ' + hist.length);
  assert.equal(hist.filter(x => /^backu/.test(x.id)).length, 3, 'and they are the rows the file carried');
  const drawn = await p.evaluate(() => document.querySelectorAll('#histList li[data-vid]').length);
  assert.equal(drawn, 20, 'the list still draws its size and no more: ' + drawn);
  assert.deepEqual(errors, []);
  console.log('PASS a full history keeps the imported rows over the size, draws its size, and claims no drop');
}).catch(e => { console.error(e); process.exitCode = 1; });
