// Round 10165: the storage card lists every vp- store with its size and can clear it, and it repainted on load, on its
// own toggle, on its own Clear, on a language change, on a resize and on a store another tab wrote (round 9807) - never
// for a store this tab changed while the card was on screen. Measured on the tip: three parked rows, the card reading
// "Archive 0.2 KB", all three unarchived from the shelf, and the card still reading 0.2 KB until it was closed and
// reopened. The card is on screen even while its details is closed (round 9154), so "open" is the normal state.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const parked = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: pre + String(i).padStart(4, '0'), title: pre + ' ' + i, archTs: 1700000000000 + i }));
  await p.evaluate((rows) => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify(rows));
  }, parked(3, 'devpark'));
  await boot();
  await p.waitForTimeout(900);
  const archiveRow = () => p.evaluate(() => {
    const rows = document.getElementById('storageRows298');
    const row = rows && Array.from(rows.children).find(r => /vp-archive388\.v1/.test(r.textContent || ''));
    return row ? (row.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40) : null;
  });
  const before = await archiveRow();
  assert.ok(before, 'the storage card lists the archive store: ' + String(before));
  assert.doesNotMatch(before, /0\.0 KB/, 'and starts with rows in it: ' + before);
  await p.click('#laterArchBtn388');
  await p.waitForTimeout(600);
  for (let i = 0; i < 3; i++) {
    await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#archList388 button')).find(x => /^Unarchive/.test(x.getAttribute('aria-label') || '')); if (b) b.click(); });
    await p.waitForTimeout(600);
  }
  const after = await archiveRow();
  const store = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]') || []).length);
  assert.equal(store, 0, 'the shelf is empty now: ' + store);
  assert.match(after || '', /0\.0 KB/, 'and the card follows the shelf without a reload or a reopen: ' + after);
  assert.deepEqual(errors, []);
  console.log('PASS the storage card follows a shelf change');
}).catch(error => { console.error(error); process.exitCode = 1; });
