// Round 10149: the shelf holds 200 videos. A backup can carry more parked rows than that, and the import used to keep
// 200 and say nothing about the rest - the result line read "One more kind of saved data restored." while fifty parked
// videos went missing without a word. The queue, Watch later, history and playlists have all reported their cap drops
// since rounds 3319/3320/9484; the shelf was the one list that dropped in silence.
const fs = require('fs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const parked = (n) => Array.from({ length: n }, (_, i) => ({ id: 'park' + String(i).padStart(7, '0'), title: 'Parked ' + i, archTs: 1700000000000 + i }));
  const importRows = async (rows) => {
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(2400);
    const [download] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
    const file = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
    file.settings['vp-archive388.v1'] = rows;
    await p.evaluate((text) => {
      const input = document.getElementById('libImportFile');
      const dt = new DataTransfer();
      dt.items.add(new File([text], 'backup.json', { type: 'application/json' }));
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, JSON.stringify(file));
    await p.waitForTimeout(800);
    /* Round 17101 (w3): the press was never checked, so a confirm that had not painted yet left the guard measuring an
       import that never happened and blaming the app for it. The press reports whether it landed. */
    const pressed = await p.evaluate(() => {
      const bg = document.getElementById('vpAskBg');
      if (!bg) return false;
      const b = Array.from(bg.querySelectorAll('button')).find(x => (x.textContent || '').trim() === 'Import');
      if (!b) return false;
      b.click();
      return true;
    });
    assert.ok(pressed, 'the import confirm was on screen to press');
    await p.waitForTimeout(3200);
    return p.evaluate(() => {
      let a = []; try { a = JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]'); } catch (e) { a = []; }
      return { kept: (Array.isArray(a) ? a : []).length, msg: (document.getElementById('libBackupMsg') || {}).textContent.trim(), chip: document.getElementById('laterArchBtn388').textContent.trim() };
    });
  };
  await boot();
  await p.waitForTimeout(900);
  const over = await importRows(parked(250));
  assert.equal(over.kept, 200, 'the shelf keeps its 200: ' + over.kept);
  assert.equal(over.chip, '📥 Archived (200)', 'and the chip counts them: ' + over.chip);
  assert.match(over.msg, /\b50\b/, 'the result line names the 50 parked rows it left out: ' + over.msg);
  assert.match(over.msg, /archive|shelf/i, 'and says which list the cap belongs to: ' + over.msg);
  const exact = await importRows(parked(200));
  assert.equal(exact.kept, 200, 'a file that fits the shelf is kept whole: ' + exact.kept);
  assert.doesNotMatch(exact.msg, /left out/i, 'and nothing is said about rows left out when none were: ' + exact.msg);
  assert.deepEqual(errors, []);
  console.log('PASS a backup with too many parked rows says what it left out');
}).catch(error => { console.error(error); process.exitCode = 1; });
