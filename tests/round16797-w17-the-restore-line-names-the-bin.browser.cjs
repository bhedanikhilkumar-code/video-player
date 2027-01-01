// Run: node tests/round7650b-restore-line-names-what-matters.browser.cjs
// Round 16797 (lane w17): this is the repaired round7650 - the bin is named on the restore line since round 13049, and the
// storage card has to be repainted before it shows the last restore.
// Round 7650: the restore line had grown to sixteen clauses and read as a ledger. It now names the lists and the
// stores whose loss a person would notice - history, notes, moments, per-file memories, chapters, tags - then says
// how many other kinds of saved data came back, and keeps the full ledger in the storage card. Counts are still
// what landed: the refused case leaves its store out of the count.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'qqq00000001', title: 'q1' }], favs: [], later: [{ id: 'lll00000001', title: 'l1', ts: 1700000000000 }], hist: [{ id: 'hhh00000001', title: 'h1', ts: 1700000000000, pos: 42, dur: 300 }] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ dQw4w9WgXcQ: 'note one', '9bZkp7q19f0': 'note two' }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ dQw4w9WgXcQ: [{ t: 30, name: 'chorus' }] }));
    localStorage.setItem('vp-vmem.v1', JSON.stringify({ dQw4w9WgXcQ: { speed: 1.5, vol: 40, ts: 1700000000000 } }));
    localStorage.setItem('vp-chapters.v1', JSON.stringify({ dQw4w9WgXcQ: [{ t: 0, name: 'intro' }] }));
    localStorage.setItem('vp-tags.v1', JSON.stringify({ dQw4w9WgXcQ: ['music'] }));
    localStorage.setItem('vp-lpspeeds.v1', JSON.stringify({ dQw4w9WgXcQ: 1.25 }));
    localStorage.setItem('vp-bin.v1', JSON.stringify([{ list: 'favs', at: Date.now() - 1000, item: { id: 'bbb00000002', title: 'removed' } }]));
  });
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const file = '/tmp/vp-restore-line-7650b.json';
  fs.copyFileSync(await download.path(), file);
  await p.evaluate(() => { ['vp-notes.v1', 'vp-marks.v1', 'vp-vmem.v1', 'vp-chapters.v1', 'vp-tags.v1', 'vp-lpspeeds.v1', 'vp-bin.v1'].forEach(k => localStorage.removeItem(k)); localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); });
  await boot();
  await p.evaluate(() => {
    sessionStorage.removeItem('vpMsg7650b');
    new MutationObserver(() => { const el = document.getElementById('libBackupMsg'); const t = (el && el.textContent) || ''; if (t) sessionStorage.setItem('vpMsg7650b', t); }).observe(document.body, { childList: true, characterData: true, subtree: true });
  });
  await p.setInputFiles('#libImportFile', file);
  for (let i = 0; i < 20; i++) {
    const hit = await p.evaluate(() => {
      const bg = document.getElementById('vpAskBg'); if (!bg) return false;
      const btns = Array.prototype.slice.call(bg.querySelectorAll('button'));
      const ok = btns.filter(b => (b.textContent || '').trim() === 'Import')[0] || btns[btns.length - 1];
      if (ok) { ok.click(); return true; }
      return false;
    });
    if (hit) break;
    await p.waitForTimeout(150);
  }
  await p.waitForTimeout(2200);
  const said = await p.evaluate(() => sessionStorage.getItem('vpMsg7650b') || '');
  // what a person would notice, named
  assert.match(said, /Watch later restored: 1/, 'the lists are named; it said ' + JSON.stringify(said));
  assert.match(said, /History restored: 1/, 'history is named; it said ' + JSON.stringify(said));
  assert.match(said, /Notes restored: 2/, 'notes are named; it said ' + JSON.stringify(said));
  assert.match(said, /Moments restored: 1/, 'moments are named; it said ' + JSON.stringify(said));
  assert.match(said, /Per-file memories restored: 1/, 'per-file memories are named; it said ' + JSON.stringify(said));
  assert.match(said, /Chapters restored: 1/, 'chapters are named; it said ' + JSON.stringify(said));
  assert.match(said, /Video tags restored: 1/, 'tags are named; it said ' + JSON.stringify(said));
  // the rest is one clause with a count: speed per file and the bin came back, so two kinds
 /* Round 16797 (lane w17): the bin is named on the line now - round 13049 made its clause matter, because hiding
    it put the Recently removed rows back in the panel under a line that did not mention them. One unnamed kind is left
    (the per-file speed), and the bin is named: the guard's "two unnamed kinds" is what went stale, not the app. */
 assert.match(said, /One more kind of saved data restored\./, 'the rest is one clause with a count; it said ' + JSON.stringify(said));
  assert.ok(!/Speed per file restored/.test(said), 'the per-file speed is not spelled out; it said ' + JSON.stringify(said));
 assert.match(said, /Recently removed restored: 1/, 'the bin is named since round 13049; it said ' + JSON.stringify(said));
  // the full ledger is kept and the storage card shows it
  const ledger = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || '');
  assert.match(ledger, /Speed per file restored: 1/, 'the ledger keeps what the line leaves out; it holds ' + JSON.stringify(ledger));
  assert.match(ledger, /Recently removed restored: 1/, 'and the bin; it holds ' + JSON.stringify(ledger));
 /* Round 16797 (lane w17): the chip TOGGLES the panel, and the import leaves it open on some paths - an unconditional
    click closed it again, so the line the guard reads was gone. Open it only when it is closed. */
 /* Round 16797 (lane w17): the panel is painted when it opens, and the restore record is written after that paint, so the
    first open shows no Last restore line. Close it and open it again to repaint from the record. */
 await p.evaluate(() => { const b = document.getElementById('storChkBtn'); const panel = document.getElementById('storChkPanel');
   if (b && panel && !panel.hidden) b.click(); });
 await p.waitForTimeout(250);
 await p.evaluate(() => { const b = document.getElementById('storChkBtn'); if (b) b.click(); });
  let card = '';
  for (let i = 0; i < 12 && !card; i++) {
    await p.evaluate(() => { const b = document.getElementById('storChkBtn'); const panel = document.getElementById('storChkPanel');
      if (b && panel && panel.hidden) b.click(); });
    await p.waitForTimeout(300);
    card = await p.evaluate(() => (document.getElementById('lastRestore7650') || {}).textContent || '');
  }
  assert.match(card, /Last restore: .*Speed per file restored: 1/, 'the storage card shows the ledger; it shows ' + JSON.stringify(card));
  assert.deepEqual(errors, []);
  console.log('PASS the restore line names what matters and leaves the full ledger in the storage card');
}).catch(e => { console.error(e); process.exitCode = 1; });
