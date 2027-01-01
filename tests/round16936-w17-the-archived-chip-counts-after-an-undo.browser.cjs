// Run: node tests/round16936-w17-the-archived-chip-counts-after-an-undo.browser.cjs
// Round 16936 (lane w17): the archive chip's count is read from the words, not from the icon the repaint writes.
// round10163 went red on main and the app is right: after the undo the chip is repainted with its inline-SVG icon, so its
// textContent is " Archived (3)" with no emoji and the guard's exact "📥 Archived (3)" never matched. The count at the end of the
// name holds in both states - the shelf, the rows and their order are asserted exactly as before.
//
// GUARD-BUDGET: 120 s - measured 120 s on this box: one boot, three parked rows, a removal, the Undo and the shelf read.
// Round 10163: "Remove from the archive for good" is the one control on the shelf that destroys a parked video, and it
// offers an Undo. The undo has to put the row back where it was, not at the end - a shelf ordered by when things were
// parked reads wrong if a restored row jumps to the front. Measured on the tip: three parked rows, the middle one removed
// with the row's own button, toast "Removed from the archive." with an Undo chip, and the Undo put it back at its old
// index, between the two rows that stayed.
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
  await p.click('#laterArchBtn388');
  await p.waitForTimeout(700);
  const shelf = () => p.evaluate(() => ({
    titles: (JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]') || []).map(x => x.title),
    rows: Array.from(document.querySelectorAll('#archList388 .lib-item')).map(r => (r.querySelector('button') || {}).textContent),
    chip: document.getElementById('laterArchBtn388').textContent.trim()
  }));
  const before = await shelf();
  assert.deepEqual(before.rows, ['devpark 0', 'devpark 1', 'devpark 2'], 'the shelf lists the three in order: ' + JSON.stringify(before.rows));
  const removed = await p.evaluate(() => {
    const row = document.querySelectorAll('#archList388 .lib-item')[1];
    const b = row && Array.from(row.querySelectorAll('button')).find(x => /Remove from the archive/.test(x.getAttribute('aria-label') || ''));
    if (!b) return null;
    b.click();
    return (b.getAttribute('aria-label') || '').trim();
  });
  assert.ok(removed, 'the middle row carries a remove control: ' + String(removed));
  /* Round 17306 (lane w27) repair: this read the toast once, 900 ms after the remove press, so a loaded box that painted it
     later made the guard red on an app that was right. It now waits for that toast and its Undo chip, up to 4 s, and the
     assertions are unchanged. */
  await p.waitForTimeout(900);
  await p.waitForFunction(() => {
    const t = ((document.getElementById('vpToast') || {}).textContent || '');
    return /Removed from the archive/.test(t) && !!document.querySelector('.vp-undo');
  },null,  { timeout: 4000 }).catch(() => {});
  const gone = await shelf();
  assert.deepEqual(gone.titles, ['devpark 0', 'devpark 2'], 'the row leaves the store: ' + JSON.stringify(gone.titles));
  const toast = await p.evaluate(() => ({ text: ((document.getElementById('vpToast') || {}).textContent || '').trim(), undo: !!document.querySelector('.vp-undo') }));
  assert.match(toast.text, /Removed from the archive/, 'and the toast says what happened: ' + toast.text.slice(0, 80));
  assert.equal(toast.undo, true, 'with an Undo chip on it');
  await p.evaluate(() => { const u = document.querySelector('.vp-undo'); if (u) u.click(); });
  await p.waitForTimeout(900);
  const back = await shelf();
  assert.deepEqual(back.titles, ['devpark 0', 'devpark 1', 'devpark 2'], 'the undo puts it back where it was, not at the end: ' + JSON.stringify(back.titles));
  assert.deepEqual(back.rows, ['devpark 0', 'devpark 1', 'devpark 2'], 'and the shelf lists it in that place: ' + JSON.stringify(back.rows));
  /* Round ROUNDNNN (lane w17): after the undo the chip is repainted with its inline-SVG icon, so its textContent is
     " Archived (3)" with no emoji - the count at the end is what holds in both states. */
  assert.match(back.chip, /Archived \(3\)$/, 'and the chip counts three again: ' + back.chip);
  assert.deepEqual(errors, []);
  console.log('PASS undo puts a removed parked row back in place');
}).catch(error => { console.error(error); process.exitCode = 1; });
