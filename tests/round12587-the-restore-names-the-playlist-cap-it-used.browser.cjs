// Round 12587: a backup's playlist that holds more than 50 videos loses rows at the cap, and the restore names the cap
// it used. The question before the import asks that sentence with 50; the result line filled the same sentence with
// PL_MAX, which is the number of playlists a device keeps (30) - so one drop was told two ways, and the second named a
// rule the app does not have. This measures both halves of the same import.
const fs = require('fs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const rows = (n) => Array.from({ length: n }, (_, i) => ({ id: 'prow' + String(i).padStart(7, '0'), title: 'Row ' + i }));
  const importFile = async (file) => {
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(2400);
    const [download] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
    const backup = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
    backup.playlists = file;
    await p.evaluate((text) => {
      const input = document.getElementById('libImportFile');
      const dt = new DataTransfer();
      dt.items.add(new File([text], 'backup.json', { type: 'application/json' }));
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, JSON.stringify(backup));
    await p.waitForTimeout(900);
    const asked = await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); return bg ? bg.textContent.replace(/\s+/g, ' ').trim() : ''; });
    await p.evaluate(() => {
      const bg = document.getElementById('vpAskBg');
      if (!bg) return;
      const b = Array.from(bg.querySelectorAll('button')).find(x => (x.textContent || '').trim() === 'Import');
      if (b) b.click();
    });
    // Round 15537 (w3-storage): the result line is waited for where the app paints it. After an import the note reads
    // "...Reloading to apply...", then goes empty for 1.2-2.5 s while the page comes back, and only then carries the
    // line - a fixed 3.2 s wait read whichever of the three happened to be on screen, so the guard went red on a
    // restore that had said the sentence. Waiting for the sentence's own shape is the claim, not a delay.
    await p.waitForFunction(() => {
      const m = document.getElementById('libBackupMsg');
      const t = m ? m.textContent.replace(/\s+/g, ' ').trim() : '';
      if (!t || /Reloading to apply/i.test(t)) { window.__vpSettle12587 = ''; return false; }
      const same = window.__vpSettle12587 === t;
      window.__vpSettle12587 = t;
      return same;
    }, null, { timeout: 25000 });
    const after = await p.evaluate(() => {
      let pls = []; try { pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'); } catch (e) { pls = []; }
      return {
        kept: (Array.isArray(pls) && pls[0] && Array.isArray(pls[0].items)) ? pls[0].items.length : -1,
        msg: (document.getElementById('libBackupMsg') || {}).textContent.trim()
      };
    });
    after.asked = asked;
    return after;
  };
  await boot();
  await p.waitForTimeout(900);
  const over = await importFile([{ name: 'Long list', items: rows(60) }]);
  assert.equal(over.kept, 50, 'the playlist keeps its 50 rows: ' + over.kept);
  assert.match(over.asked, /holds 50 videos at most/, 'the question names the cap a playlist has (50): ' + over.asked);
  assert.match(over.msg, /holds 50 videos at most/, 'and the result names the same cap, not the playlist count: ' + over.msg);
  assert.doesNotMatch(over.msg, /holds 30 videos at most/, 'the number of playlists a device keeps is not the number of videos one holds: ' + over.msg);
  assert.match(over.msg, /: 10\./, 'the result names the 10 rows it left out: ' + over.msg);
  const fits = await importFile([{ name: 'Short list', items: rows(50) }]);
  assert.equal(fits.kept, 50, 'a file that fits the cap is kept whole: ' + fits.kept);
  assert.doesNotMatch(fits.msg, /videos at most/, 'and nothing is said about a cap when none was reached: ' + fits.msg);
  assert.deepEqual(errors, []);
  console.log('PASS the restore names the playlist cap it used');
}).catch(error => { console.error(error); process.exitCode = 1; });
