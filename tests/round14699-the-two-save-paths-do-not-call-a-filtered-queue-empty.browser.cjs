// Round 14699 (w11): the two "save the whole queue" buttons do not call a filtered queue empty.
//
// queueToLaterBtn and queueToFavBtn both narrow with libSearchNarrow5638 - which follows the library search only, never the
// queue's own filter box - and both answer "Queue is empty. Add links with Add to queue." when nothing is left, over a
// queue that still holds rows. Round 14693 fixed the copy path beside them the same way: read libVisibleRows9457 and
// choose between the two sentences the app already has.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const rows = [
    { id: 'vid95000001', title: 'Alpha one' },
    { id: 'vid95000002', title: 'Beta two' },
    { id: 'vid95000003', title: 'Gamma three' }
  ];
  await p.evaluate((Q) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: Q, favs: [], later: [], hist: [] }));
  }, rows);
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1200);
  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(400);
  for (const btn of ['queueToFavBtn', 'queueToLaterBtn']) {
    const out = await p.evaluate((id) => {
      const e = document.getElementById('libError');
      if (e) { e.textContent = ''; e.hidden = true; }
      try { if (window.vpExpandSection) window.vpExpandSection('library'); } catch (err) {}
      const b = document.getElementById(id);
      const d = b && b.closest('details'); if (d) d.open = true;
      if (b) b.click();
      return { queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.length };
    }, btn);
    await p.waitForTimeout(500);
    const said = await p.evaluate(() => { const e = document.getElementById('libError'); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
    assert.equal(out.queue, 3, btn + ': the queue still holds its three rows, got: ' + out.queue);
    assert.ok(!/Queue is empty/.test(said), btn + ': the refusal does not call the queue empty, got: ' + JSON.stringify(said));
    assert.ok(/filters hide/.test(said), btn + ': the refusal names the filter, got: ' + JSON.stringify(said));
  }
  console.log('PASS round 14699: the two save paths name the filter that emptied the queue');
});
