// Round 10412: the moments finder stops listing a moment that has been cleared.
//
// Measured on the tree before this fix: search "chorus" in Find in all moments and the finder says "Showing 1 of 1" with the
// row "▶ vid one - 0:30 chorus"; press Clear all for that video (the store goes to {}) and the row and its count stayed,
// pointing at a moment that no longer exists. The same defect round 10409 fixed in the lyrics finder: results built only
// when the query changed.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ vid00000001: [{ t: 5, name: 'intro' }, { t: 30, name: 'chorus' }] }));
  });
  await boot();
  await p.waitForTimeout(1200);
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
  await p.waitForTimeout(1400);
  const finder = () => p.evaluate(() => ({
    out: (document.getElementById('markFindOut') || {}).textContent.replace(/\s+/g, ' '),
    msg: (document.getElementById('markFindMsg') || {}).textContent,
    store: localStorage.getItem('vp-marks.v1') || ''
  }));
  await p.evaluate(() => { const q = document.getElementById('markFindIn'); q.value = 'chorus'; q.dispatchEvent(new Event('input')); });
  await p.waitForTimeout(900);
  const found = await finder();
  assert.ok(found.out.indexOf('chorus') >= 0 && /Showing 1 of 1/.test(found.msg), 'the search finds the moment: ' + JSON.stringify({ out: found.out.slice(0, 60), msg: found.msg }));

  await p.evaluate(() => { const b = document.getElementById('markClearBtn'); if (b) b.click(); });
  await p.waitForTimeout(1800);
  const cleared = await finder();
  assert.equal(cleared.store, '{}', 'the store is empty after Clear all: ' + JSON.stringify(cleared.store.slice(0, 40)));
  assert.ok(cleared.out.indexOf('chorus') < 0, 'the finder stops listing the moment that was cleared: ' + JSON.stringify(cleared.out.slice(0, 80)));
  assert.ok(/No moments match/.test(cleared.msg), 'and says there is no match, in its own words: ' + JSON.stringify(cleared.msg));

  // the person's query box is untouched by the rebuild: same text, still focused, caret where they left it
  const box = await p.evaluate(() => {
    const q = document.getElementById('markFindIn');
    q.focus();
    q.setSelectionRange(1, 4);
    return { value: q.value, focused: document.activeElement === q, start: q.selectionStart, end: q.selectionEnd };
  });
  await p.evaluate(() => { const t = document.getElementById('markPasteText'); if (t) { t.value = '2:00 new one'; document.getElementById('markPasteAdd').click(); } });
  await p.waitForTimeout(1600);
  const boxAfter = await p.evaluate(() => { const q = document.getElementById('markFindIn'); return { value: q.value, focused: document.activeElement === q, start: q.selectionStart, end: q.selectionEnd }; });
  assert.deepEqual(boxAfter, box, 'the rebuild leaves the query box, its focus and its caret alone: ' + JSON.stringify({ box, boxAfter }));

  assert.deepEqual(errors, []);
  console.log('PASS the moments finder drops a cleared moment');
}).catch(e => { console.error(e); process.exitCode = 1; });
