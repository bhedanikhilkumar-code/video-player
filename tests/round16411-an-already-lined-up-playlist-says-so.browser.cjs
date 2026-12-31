// Round 16411 (lane w27): a playlist that is already lined up next says so.
//
// plQueueNext202 counts every row it puts in the queue, including the rows that were already there and already in that
// order, and then offers Undo for the write. Measured on the base: a queue that already held [p1, p2, p3, q9] with the
// playlist "Mix" (p1, p2, p3) said "Playlist lined up next: Mix (3) - press Alt+Z to undo" and the queue did not change.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const vid = (c, n) => c + String(n).padStart(10, '0');
  const items = [1, 2, 3].map((n) => ({ id: vid('p', n), title: 'P' + n }));

  const seed = async (queue) => {
    await p.evaluate(({ items, queue }) => {
      localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix', items }]));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue, favs: [], later: [], hist: [] }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    }, { items, queue });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    if (await p.locator('#library').evaluate((e) => e.classList.contains('sec-collapsed'))) {
      await p.locator('#library .sec-toggle').click();
    }
    await p.waitForTimeout(350);
  };
  const press = () => p.evaluate(async () => {
    const b = Array.prototype.slice.call(document.querySelectorAll('button'))
      .filter((x) => /^Queue playlist next: /.test((x.getAttribute('aria-label') || '').trim()))[0];
    if (!b) return 'none';
    const t = document.getElementById('vpToast'); if (t) { t.textContent = ''; t.classList.remove('show'); }
    const m = document.getElementById('plMsg'); if (m) m.textContent = '';
    b.scrollIntoView({ block: 'center' }); b.click();
    await new Promise((r) => setTimeout(r, 700));
    return b.getAttribute('aria-label');
  });
  const store = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => x.id));
  const said = () => p.evaluate(() => ({
    plMsg: (document.getElementById('plMsg') || {}).textContent || '',
    toast: (document.getElementById('vpToast') || {}).textContent || '',
    undo: !!document.querySelector('#vpToast .vp-undo')
  }));

  // A. the queue already holds this playlist, at the front, in its own order: nothing to do, and the app says so.
  const atFront = items.concat([{ id: vid('q', 9), title: 'Q9' }]);
  await seed(atFront);
  assert.notEqual(await press(), 'none', 'A: the chip is there');
  const a = await said();
  assert.match(a.plMsg, /already lined up next/i, 'A: the app says the playlist is already lined up: ' + JSON.stringify(a));
  assert.equal(a.undo, false, 'A: no Undo is offered for a write that changed nothing: ' + JSON.stringify(a));
  assert.deepEqual(await store(), atFront.map((x) => x.id), 'A: the queue is left exactly as it was: ' + JSON.stringify(await store()));

  // B. the playlist sits behind another row: it is lined up, counted, and Undo is offered.
  await seed([{ id: vid('q', 9), title: 'Q9' }].concat(items));
  await press();
  const b = await said();
  assert.match(b.toast, /\(3\)/, 'B: the toast still counts the three it lined up: ' + b.toast);
  assert.equal(b.undo, true, 'B: a real reorder still offers Undo: ' + JSON.stringify(b));
  assert.deepEqual(await store(), items.concat([{ id: vid('q', 9) }]).map((x) => x.id), 'B: the playlist is first and the other row follows: ' + JSON.stringify(await store()));

  // C. an empty queue is still filled, and still says the count.
  await seed([]);
  await press();
  const c = await said();
  assert.match(c.toast, /\(3\)/, 'C: an empty queue is filled and counted: ' + c.toast);
  assert.deepEqual(await store(), items.map((x) => x.id), 'C: the playlist is the whole queue: ' + JSON.stringify(await store()));

  console.log('PASS a playlist already lined up next says so, and a real one still lines up');
});
