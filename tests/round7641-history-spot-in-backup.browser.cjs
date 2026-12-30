// Run: node tests/round7641-history-spot-in-backup.browser.cjs
// Round 7641: the backup comment promises "Recently watched (with the spot each video stopped at)", but the
// history row builder dropped `pos` on both sides - the export wrote id, title, ts, t, dur, done and keep, and
// the import rebuilt the row from the same list. A restore on a new device brought the video back with its
// place lost, so Continue watching started every unfinished video from the beginning.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], later: [],
      hist: [{ id: 'hhh11111111', title: 'half watched', ts: 1700000000000, pos: 42, dur: 300 }]
    }));
  });
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const raw = fs.readFileSync(await download.path(), 'utf8');
  const backup = JSON.parse(raw);
  const row = (backup.history || []).filter(x => x && x.id === 'hhh11111111')[0] || {};
  assert.equal(row.pos, 42, 'the export must carry the saved spot; the history row holds ' + JSON.stringify(row));
  // and the same file must bring it back
  await p.evaluate(() => localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })));
  await boot();
  const file = '/tmp/vp-history-spot-7641.json';
  fs.writeFileSync(file, raw);
  await p.setInputFiles('#libImportFile', file);
  let confirmed = false;
  for (let i = 0; i < 20; i++) {
    confirmed = await p.evaluate(() => {
      const bg = document.getElementById('vpAskBg'); if (!bg) return false;
      const btns = Array.prototype.slice.call(bg.querySelectorAll('button'));
      const ok = btns.filter(b => (b.textContent || '').trim() === 'Import')[0] || btns[btns.length - 1];
      if (ok) { ok.click(); return true; }
      return false;
    });
    if (confirmed) break;
    await p.waitForTimeout(150);
  }
  await p.waitForTimeout(1500);
  const back = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []).filter(x => x.id === 'hhh11111111')[0] || {});
  assert.equal(back.pos, 42, 'the import must bring the saved spot back; the restored row holds ' + JSON.stringify(back));
  assert.equal(back.dur, 300, 'and the length it was measured against');
  assert.deepEqual(errors, []);
  console.log('PASS the saved spot in a history row rides the backup both ways');
}).catch(e => { console.error(e); process.exitCode = 1; });
