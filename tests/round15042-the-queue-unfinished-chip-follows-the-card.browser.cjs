// Round 15042 (w11): the Recently-watched "Queue unfinished" chip adds the rows the card is hiding.
//
// histQueueBtn walked lib.hist, so a search or a chip that hid every row still added the hidden videos to the queue and
// said "2 videos added to the queue". Favourites' two queue chips and the Continue-watching chip read the card since rounds
// 14699 and 12534; this is the same question in the history card.
//
// The refusal moves with the rows: with qualifying videos in the store but none on screen it names the filter, and with a
// history that holds nothing half-watched it still says there are no unfinished videos.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const queue = [{ id: 'vid99860001', title: 'Queue one' }, { id: 'vid99860002', title: 'Queue two' }];
  const hist = [{ id: 'vid99860003', title: 'Seen one', ts: Date.now(), t: 60, dur: 600 },
                { id: 'vid99860004', title: 'Seen two', ts: Date.now() - 60000, t: 90, dur: 600 }];
  const seed = async (h) => {
    await p.evaluate((D) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: D.q, favs: [], later: [], hist: D.h }));
    }, { q: queue, h: h });
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(1400);
  };
  const press = async () => {
    await p.evaluate(() => {
      const t = document.getElementById('vpToast'); if (t) t.textContent = '';
      const e = document.getElementById('libError'); if (e) { e.textContent = ''; e.hidden = true; }
      try { if (window.vpExpandSection) window.vpExpandSection('library'); } catch (err) {}
      const b = document.getElementById('histQueueBtn');
      const d = b && b.closest('details'); if (d) d.open = true;
      if (b) b.click();
    });
    /* Round 17321 (lane w27) repair: this read the toast and the card's error line once, 800 ms after the press, so a loaded
       box that wrote either later made the guard red on an app that was right. It waits for one of them to be written, up to
       4 s, and the assertions are unchanged. */
    await p.waitForFunction(() => {
      const t = ((document.getElementById('vpToast') || {}).textContent || '').trim();
      const e = ((document.getElementById('libError') || {}).textContent || '').trim();
      return !!(t || e);
    },null,  { timeout: 4000 }).catch(() => {});
    return p.evaluate(() => {
      const t = document.getElementById('vpToast');
      const e = document.getElementById('libError');
      const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      return { toast: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '',
               err: e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '',
               queue: (lib.queue || []).length };
    });
  };
  // 1. the search hides every history row: nothing is added, and the refusal names the filter
  await seed(hist);
  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(600);
  const shown = await p.evaluate(() => Array.prototype.filter.call(document.querySelectorAll('#histList li[data-vid]'), (li) => li.style.display !== 'none').length);
  assert.equal(shown, 0, 'the search hides every history row');
  const hidden = await press();
  assert.equal(hidden.queue, 2, 'no hidden video reaches the queue, got: ' + JSON.stringify(hidden));
  assert.equal((hidden.err || hidden.toast), 'The filters hide every video - nothing to save.',
    'the refusal names the filter, got: ' + JSON.stringify(hidden));
  // 2. nothing hidden: the chip still adds both unfinished videos
  await p.fill('#libSearch', '');
  await p.waitForTimeout(700);
  const added = await press();
  assert.equal(added.queue, 4, 'the two unfinished videos are added, got: ' + JSON.stringify(added));
  assert.ok(/2 videos added/.test(added.toast), 'and it says how many, got: ' + JSON.stringify(added));
  // 3. a history with nothing half-watched keeps the sentence that describes it
  await seed([{ id: 'vid99860005', title: 'Done one', ts: Date.now(), done: true }]);
  const none = await press();
  assert.equal((none.err || none.toast), 'No unfinished videos to add to the queue.',
    'a finished history says there is nothing unfinished, got: ' + JSON.stringify(none));
  console.log('PASS round 15042: the Queue-unfinished chip follows the card and names the filter when it is empty');
});
