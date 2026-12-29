// Round 13609 (playlists lane, UI): one press on the Watch later card's "Queue top rated" chip adds every matching row to the queue and stops at the 50-video cap.
// Past the cap the rows were dropped and the card said only how many, which tells a person the size of the loss and not its
// shape. This drives the real chip on a real page and measures the line it leaves.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const queue = [];
    for (let i = 1; i <= 49; i++) queue.push({ id: 'q' + String(i).padStart(10, '0'), title: 'Queued ' + i, ts: Date.now(), t: 0, dur: 60 });
    const rows = [{ id: 'lratedfivex', title: 'Rated Five', ts: Date.now(), t: 0, dur: 60 }, { id: 'lratedfourx', title: 'Rated Four', ts: Date.now(), t: 0, dur: 60 }, { id: 'lratedthree', title: 'Rated Three', ts: Date.now(), t: 0, dur: 60 }];
    localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
    localStorage.setItem('vp-rate.v1', JSON.stringify({ 'lratedfivex': 5, 'lratedfourx': 4, 'lratedthree': 4 }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: queue, later: rows, hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(900);
  const before = await p.evaluate(() => {
    const el = document.getElementById('libError');
    return { queue: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length, line: el ? (el.textContent || '').trim() : '' };
  });
  console.log('READING before: ' + JSON.stringify(before));
  const clicked = await p.evaluate(() => {
    const b = document.querySelector('#laterQueueTopBtn');
    if (!b) return 'no chip';
    b.click();
    return 'clicked';
  });
  assert.equal(clicked, 'clicked', 'the card offers the chip: ' + clicked);
  await p.waitForTimeout(900);
  const after = await p.evaluate(() => {
    const el = document.getElementById('libError');
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { queue: (lib.queue || []).length, line: el ? (el.textContent || '').trim() : '' };
  });
  console.log('READING after: ' + JSON.stringify(after));
  assert.equal(after.queue, 50, 'the press fills the queue to the cap: ' + JSON.stringify(after));
  assert.match(after.line, /Rated Four and 1 more left out - the queue holds 50 videos\./, 'and names the video the cap kept out, not just how many: ' + JSON.stringify(after.line));
});
