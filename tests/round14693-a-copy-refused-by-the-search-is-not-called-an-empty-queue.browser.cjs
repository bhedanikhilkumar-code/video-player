// Round 14693 (w11): a copy the library search emptied is not a copy of an empty queue.
//
// The queue's "Copy the whole queue" path asks libSearchNarrow5638 for the rows it may copy and, when that comes back
// empty, says "Queue is empty. Add links with Add to queue." - even when the queue holds rows and a filter hid them. The
// two handlers beside it (rounds 9457) already choose between the two sentences: "The filters hide every video - nothing
// to save." when the queue has rows, the empty sentence only when it really is empty.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const rows = [
    { id: 'vid94000001', title: 'Alpha one' },
    { id: 'vid94000002', title: 'Beta two' },
    { id: 'vid94000003', title: 'Gamma three' }
  ];
  await p.evaluate((Q) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: Q, favs: [], later: [], hist: [] }));
  }, rows);
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1200);
  const before = await p.evaluate(() => document.querySelectorAll('#queueList li[data-vid]').length);
  assert.equal(before, 3, 'the queue draws its three rows, got: ' + before);
  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(400);
  const hidden = await p.evaluate(() => ({
    visible: Array.prototype.filter.call(document.querySelectorAll('#queueList li[data-vid]'), (li) => li.style.display !== 'none').length,
    said: (document.getElementById('libSearchMsg') || {}).textContent || ''
  }));
  assert.equal(hidden.visible, 0, 'the search hides every row, got: ' + JSON.stringify(hidden));
  await p.evaluate(() => { const b = document.getElementById('copyQueueBtn'); const d = b && b.closest('details'); if (d) d.open = true; if (b) b.scrollIntoView(); });
  await p.waitForTimeout(400);
  await p.evaluate(() => { try { if (window.vpExpandSection) window.vpExpandSection('library'); } catch (e) {} var b = document.getElementById('copyQueueBtn'); var d = b && b.closest('details'); if (d) d.open = true; if (b) b.click(); });
  await p.waitForTimeout(600);
  const out = await p.evaluate(() => {
    const e = document.getElementById('libError');
    return { said: e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '', queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.length };
  });
  assert.equal(out.queue, 3, 'the queue still holds its three rows, got: ' + out.queue);
  assert.ok(!/Queue is empty/.test(out.said), 'the refusal does not call the queue empty, got: ' + JSON.stringify(out.said));
  assert.ok(/filters hide/.test(out.said), 'the refusal names the filter, got: ' + JSON.stringify(out.said));
  console.log('PASS round 14693: a copy refused by the search is not called an empty queue');
});
