// Round 16312 (lane w27): a playlist queued "next" keeps the order it was given.
//
// plQueueNext202 builds the queue as prefix + playlist + tail, but every save merges the list against the store with the
// baseline read at load (libMergeList7472), and that merge re-places the rows it has just added: measured on the base,
// one queued row and a three-video playlist came out [pp1, qq1, pp2, pp3] instead of [pp1, pp2, pp3, qq1].
const assert = require('node:assert/strict');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const r = (i, pre) => ({ id: (pre || 'pp') + String(i).padStart(9, '0'), title: 'T' + i, dur: 600 });
  const items = [1, 2, 3].map((i) => r(i, 'pp'));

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
    await p.waitForTimeout(300);
  };

  const press = async (re) => {
    const label = await p.evaluate((rx) => {
      const b = Array.prototype.slice.call(document.querySelectorAll('button'))
        .filter((x) => new RegExp(rx).test((x.getAttribute('aria-label') || '').trim()))[0];
      if (!b) return 'none';
      const l = b.getAttribute('aria-label');
      b.scrollIntoView({ block: 'center' }); b.click(); return l;
    }, re);
    await p.waitForTimeout(900);
    return label;
  };

  const store = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => x.id));
  const ids = (list) => list.map((x) => x.id);

  // A. nothing queued: the playlist is the whole queue, in its own order.
  await seed([]);
  const label = await press('^Queue playlist next: ');
  assert.notEqual(label, 'none', 'A: the chip is there');
  const toast = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.match(toast, /\(3\)/, 'A: the toast still counts the three it lined up: ' + toast);
  assert.deepEqual(await store(), ids(items), 'A: an empty queue takes the playlist in its own order: ' + JSON.stringify(await store()));

  // B. one row queued: the playlist comes first, whole, and the row that was there follows it.
  await seed([r(1, 'qq')]);
  await press('^Queue playlist next: ');
  assert.deepEqual(await store(), ids(items).concat([r(1, 'qq').id]), 'B: the playlist stays whole and the old row follows it: ' + JSON.stringify(await store()));

  // C. two rows queued: the playlist is still whole, and the old rows keep their own order after it.
  await seed([r(1, 'qq'), r(2, 'qq')]);
  await press('^Queue playlist next: ');
  assert.deepEqual(await store(), ids(items).concat([r(1, 'qq').id, r(2, 'qq').id]), 'C: the playlist stays whole before both old rows: ' + JSON.stringify(await store()));

  // D. another tab adds a row after the reorder: the merge that is there for that tab must not re-place my rows, and
  // the other tab's row must still arrive.
  await seed([r(1, 'qq')]);
  await press('^Queue playlist next: ');
  await p.evaluate((other) => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    lib.queue = lib.queue.concat([other]);
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { id: r(9, 'zz').id, title: 'T9', dur: 600 });
  // a save from this tab runs the merge; the save keeps my order (the same chip, same three rows)
  const again = await press('^Queue playlist next: ');
  assert.notEqual(again, 'none', 'D: the chip is there for the second save');
  await p.waitForTimeout(600);
  const after = await store();
  assert.deepEqual(after, ids(items).concat([r(1, 'qq').id, r(9, 'zz').id]), 'D: my playlist keeps its places through the merge: ' + JSON.stringify(after));

  // E. the class witness: another chip that reorders on purpose (Reverse) still reverses.
  const four = [1, 2, 3, 4].map((i2) => r(i2, 'rv'));
  await seed(four);
  const clicked = await p.evaluate(() => { const b = document.getElementById('reverseQueueBtn'); if (!b) return false; b.scrollIntoView({ block: 'center' }); b.click(); return true; });
  assert.ok(clicked, 'E: the Reverse chip is there');
  await p.waitForTimeout(700);
  const rev = [4, 3, 2, 1].map((i2) => r(i2, 'rv').id);
  assert.deepEqual(await store(), rev, 'E: Reverse still reverses the store: ' + JSON.stringify(await store()));

  console.log('PASS a playlist queued next keeps its order, through the merge too');
});
