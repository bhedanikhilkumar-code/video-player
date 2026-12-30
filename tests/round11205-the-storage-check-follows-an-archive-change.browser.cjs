// Round 11205: the archived shelf writes vp-archive388.v1 through saveArch388, which reported whether the write landed
// (round 7449) and announced nothing. So the only surfaces that could follow it were the two that were told by hand -
// the shelf itself and, since round 10165, the storage card. The storage check panel, which lists every vp- store with
// its size, registered twelve change names in round 10169 and the archive's was not one of them, because there was no
// event to register. Removing a parked video for good changes nothing but that store.
// Observable: the panel's Archive row has to shrink when a parked video is removed for good, with no reload and no
// second store written to hide behind.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const parked = (n) => Array.from({ length: n }, (_, i) => ({ id: 'devpark' + String(i).padStart(4, '0'), title: 'devpark ' + i + ' ' + 'z'.repeat(1500), archTs: 1700000000000 + i }));
  await p.evaluate((rows) => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify(rows));
  }, parked(30));
  await boot();
  await p.waitForTimeout(900);
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); if (b) b.click(); });
  await p.waitForTimeout(500);
  const archiveRow = () => p.evaluate(() => {
    const panel = document.getElementById('storChkPanel');
    const row = panel && Array.from(panel.querySelectorAll('.bin-row')).find(r => /Archive/.test(r.textContent || ''));
    return row ? (row.textContent || '').replace(/\s+/g, ' ').trim() : null;
  });
  const before = await archiveRow();
  assert.ok(before, 'the check panel lists the archive store: ' + JSON.stringify(before));
  await p.click('#laterArchBtn388');
  await p.waitForTimeout(700);
  const removed = await p.evaluate(() => {
    const row = document.querySelectorAll('#archList388 .lib-item')[0];
    const b = row && Array.from(row.querySelectorAll('button')).find(x => /Remove from the archive/.test(x.getAttribute('aria-label') || ''));
    if (!b) return null;
    b.click();
    return (b.getAttribute('aria-label') || '').trim();
  });
  assert.ok(removed, 'the shelf row carries a remove control: ' + String(removed));
  await p.waitForTimeout(900);
  const store = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]') || []).length);
  const after = await archiveRow();
  assert.equal(store, 29, 'the parked video is gone from the store: ' + store);
  assert.notEqual(after, before, 'and the panel follows the archive without a reload: before ' + before + ' after ' + after);
  assert.deepEqual(errors, []);
  console.log('PASS the storage check follows an archive change');
}).catch(error => { console.error(error); process.exitCode = 1; });
