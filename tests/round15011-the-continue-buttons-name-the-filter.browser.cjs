// Round 15011 (w11): the Continue-watching text export and queue chip say there is nothing to continue while the search
// hides every row.
//
// contVisible() already follows the search, so with a search that hides both unfinished videos the text export and the
// queue chip find nothing - and both answer "Nothing to continue yet. Watch any video for 10 seconds and it will wait for
// you here.", which sends the person to watch a video that is already in their history and only hidden from the card. The
// copy button got the filter sentence in round 15009; these two are the rest of the card.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const hist = [{ id: 'vid99700001', title: 'Seen one', ts: Date.now(), t: 60, dur: 600 },
                { id: 'vid99700002', title: 'Seen two', ts: Date.now() - 90000, t: 120, dur: 600 }];
  await p.evaluate((H) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: H }));
  }, hist);
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1400);
  await p.evaluate(() => {
    var o = URL.createObjectURL;
    URL.createObjectURL = function (b) { window.__blob = b; return o.call(URL, b); };
  });
  const press = async (id) => {
    await p.evaluate((bid) => {
      const t = document.getElementById('vpToast'); if (t) t.textContent = '';
      const e = document.getElementById('libError'); if (e) { e.textContent = ''; e.hidden = true; }
      window.__blob = null;
      try { if (window.vpExpandSection) window.vpExpandSection('library'); } catch (err) {}
      const b = document.getElementById(bid);
      const d = b && b.closest('details'); if (d) d.open = true;
      if (b) b.click();
    }, id);
    await p.waitForTimeout(800);
    return p.evaluate(() => {
      const t = document.getElementById('vpToast');
      const e = document.getElementById('libError');
      const q = JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [];
      return { toast: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '',
               err: e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '',
               file: !!window.__blob, queue: q.length };
    });
  };
  const FILTER = 'The filters hide every video - nothing to save.';
  // 1. the search hides every row: both buttons name the filter, and neither writes a file nor touches the queue
  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(600);
  const txt = await press('contTxtBtn');
  assert.equal((txt.err || txt.toast), FILTER, 'the text export names the filter, got: ' + JSON.stringify(txt));
  assert.equal(txt.file, false, 'and writes no file over rows the card is hiding, got: ' + JSON.stringify(txt));
  const chip = await press('contQueueBtn');
  assert.equal((chip.err || chip.toast), FILTER, 'the queue chip names the filter, got: ' + JSON.stringify(chip));
  assert.equal(chip.queue, 0, 'and adds nothing to the queue, got: ' + JSON.stringify(chip));
  // 2. nothing hidden: both still do their work
  await p.fill('#libSearch', '');
  await p.waitForTimeout(700);
  const txt2 = await press('contTxtBtn');
  assert.equal(txt2.file, true, 'with the search cleared the text export writes its file, got: ' + JSON.stringify(txt2));
  const chip2 = await press('contQueueBtn');
  assert.equal(chip2.queue, 2, 'and the queue chip adds the two videos, got: ' + JSON.stringify(chip2));
  console.log('PASS round 15011: the Continue-watching text export and queue chip name the filter when the search hides every row');
});
