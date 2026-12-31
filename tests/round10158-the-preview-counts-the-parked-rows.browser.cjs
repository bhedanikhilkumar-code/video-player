// Round 10158: the import preview says what a backup would add before it is applied - queue, favourites, Watch later,
// playlists, history - and it never counted the archived shelf. Since round 10153 the shelf merges into what the device
// holds, so a file carrying parked videos changed the library with no preview at all: the dialog was skipped because no
// *list* was mentioned. Measured on the tip before the fix: a backup with three parked rows and nothing else imported
// without a dialog, and the shelf went from empty to three.
const fs = require('fs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const parked = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: pre + String(i).padStart(4, '0'), title: pre + ' ' + i, archTs: 1700000000000 + i }));
  await p.evaluate((rows) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify(rows));
  }, parked(3, 'fileprk'));
  await boot();
  await p.waitForTimeout(800);
  const [download] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('#libExport')]);
  const file = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  // the device this backup arrives on holds nothing
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify([]));
    localStorage.removeItem('vp-lastrestore.v1');
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2000);
  const drop = () => p.evaluate((text) => {
    const input = document.getElementById('libImportFile');
    const dt = new DataTransfer();
    dt.items.add(new File([text], 'backup.json', { type: 'application/json' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, JSON.stringify(file));
  const dialog = () => p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    if (!bg) return null;
    return { text: (bg.textContent || '').trim().slice(0, 300), btns: Array.from(bg.querySelectorAll('button')).map(b => (b.textContent || '').trim()) };
  });
  await drop();
  await p.waitForTimeout(800);
  const preview = await dialog();
  assert.ok(preview, 'a file that would add parked videos gets a preview before it changes the shelf');
  assert.match(preview.text, /Archived \+3/, 'and the preview counts them: ' + preview.text.slice(0, 200));
  assert.match(preview.text, /Nothing changes until you confirm/, 'and says nothing changes until you confirm: ' + preview.text.slice(0, 200));
  await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); const b = Array.from(bg.querySelectorAll('button')).find(x => /cancel|no|close|back/i.test((x.textContent || '') + (x.getAttribute('aria-label') || ''))); if (b) b.click(); });
  await p.waitForTimeout(900);
  const declined = await p.evaluate(() => ({ titles: (JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]') || []).map(x => x.title), msg: (document.getElementById('libBackupMsg') || {}).textContent.trim() }));
  assert.deepEqual(declined.titles, [], 'declining leaves the shelf empty');
  assert.match(declined.msg, /Import cancelled - nothing changed/, 'and says so: ' + declined.msg);
  await drop();
  await p.waitForTimeout(800);
  await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); const b = Array.from(bg.querySelectorAll('button')).find(x => (x.textContent || '').trim() === 'Import'); if (b) b.click(); });
  await p.waitForTimeout(3000);
  const landed = await p.evaluate(() => ({ titles: (JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]') || []).map(x => x.title), chip: document.getElementById('laterArchBtn388').textContent.trim() }));
  assert.deepEqual(landed.titles.length, 3, 'confirming lands the three parked rows: ' + JSON.stringify(landed.titles));
  assert.match(String(landed.chip).trim(), /* iconPassW3 */ /Archived \(\d+\)$/, 'and the chip counts them: ' + landed.chip);
  assert.deepEqual(errors, []);
  console.log('PASS the preview counts the parked rows a backup would add');
}).catch(error => { console.error(error); process.exitCode = 1; });
