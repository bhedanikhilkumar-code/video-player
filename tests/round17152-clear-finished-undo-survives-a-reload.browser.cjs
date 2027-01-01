// GUARD-BUDGET: 90 s - measured 25 s alone on this box on 2027-01-01 01:0x, and it reloads the page once; the number
// is the measurement plus a margin for the landing load.
// Round 17152 (lane w27): "Clear finished" drops the finished rows and offers an Undo that says "Finished downloads
// restored". The rows a clear drops live in vp-dl-done.v1, not in the queue store, so the Undo has to put that store back
// as well - otherwise the row is on screen until the page is reloaded and then gone, which is an Undo that only looks true
// while nobody looks again. Measured on the base: clear, undo, reload - the row was still there, because the undo handler
// restores the exact text it held (round 16264). This pins it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const DONE = 'vp-dl-done.v1';
  const entry = () => ({ file: 'https://vp-downloader.onrender.com/files/t1', name: 'one.mp4', title: 'seed one', kind: 'video',
    url: 'https://soundcloud.com/one', codec: '', quality: '', started8878: Date.now() - 4000, saveOk8878: 0, at: Date.now() - 2000 });

  await p.evaluate((row) => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-dl-queue.v1', JSON.stringify([]));
    localStorage.setItem('vp-dl-done.v1', JSON.stringify([row]));
  }, entry());
  await boot();
  await p.waitForTimeout(1200);

  const rows = () => p.evaluate(() => [...document.querySelectorAll('#dlQ li')].map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60)));
  const done = () => p.evaluate((k) => { try { return (JSON.parse(localStorage.getItem(k) || '[]') || []).length; } catch (e) { return 'unreadable'; } }, DONE);
  const toast = () => p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim());

  assert.equal((await rows()).length, 1, 'premise: the card shows the finished download it kept');
  assert.equal(await done(), 1, 'premise: the finished row is held in vp-dl-done.v1');
  const chip = await p.evaluate(() => { const b = document.getElementById('dlQClearFin'); return b ? { hidden: b.hidden, off: b.offsetParent === null } : null; });
  assert.ok(chip && !chip.hidden && !chip.off, 'premise: the Clear finished chip is offered over a finished row: ' + JSON.stringify(chip));

  await p.evaluate(() => { const b = document.getElementById('dlQClearFin'); if (b) b.click(); });
  await p.waitForFunction(() => /Cleared 1 finished downloads/.test(((document.getElementById('vpToast') || {}).textContent || '')),null,  { timeout: 5000 }).catch(() => {});
  assert.match(await toast(), /Cleared 1 finished downloads/, 'the clear says what it did: ' + JSON.stringify(await toast()));
  assert.equal((await rows()).length, 0, 'and the row leaves the card');
  assert.equal(await done(), 0, 'and the store it lived in goes with it');

  const undid = await p.evaluate(() => { const u = document.querySelector('.vp-undo'); if (!u) return false; u.click(); return true; });
  assert.ok(undid, 'the clear offers an Undo');
  await p.waitForFunction(() => /Finished downloads restored/.test(((document.getElementById('vpToast') || {}).textContent || '')),null,  { timeout: 5000 }).catch(() => {});
  assert.match(await toast(), /Finished downloads restored/, 'the Undo says the rows are back: ' + JSON.stringify(await toast()));
  assert.equal((await rows()).length, 1, 'the row is back on the card');

  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  assert.equal(await done(), 1, 'the store the row lives in is back too, so a reload still has it: ' + JSON.stringify(await done()));
  assert.equal((await rows()).length, 1, 'and the row is still on the card after the reload');

  assert.deepEqual(errors, []);
  console.log('PASS clear finished, then Undo, leaves the finished row in the store a reload reads');
}).catch(error => { console.error(error); process.exitCode = 1; });
