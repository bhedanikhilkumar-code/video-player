// Round 13393 (playlists lane, UI): one press on the favourites card's "Queue unwatched" chip adds every unwatched favourite to
// the queue and stops at the 50-video cap. Past the cap the videos were dropped and the card said only how many, which tells a
// person the size of the loss and not its shape. This drives the real chip on a real page and measures the line it leaves.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = () => p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const queue = [];
    for (let i = 1; i <= 49; i++) queue.push({ id: 'q' + String(i).padStart(10, '0'), title: 'Queued ' + i, ts: Date.now(), t: 0, dur: 60 });
    const favs = [
      { id: 'faaaaaaaaa1', title: 'Fav One', ts: Date.now(), t: 0, dur: 60, done: false },
      { id: 'faaaaaaaaa2', title: 'Fav Two', ts: Date.now(), t: 0, dur: 60, done: false },
      { id: 'faaaaaaaaa3', title: 'Fav Three', ts: Date.now(), t: 0, dur: 60, done: false },
    ];
    localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: queue, favs: favs, later: [], hist: [] }));
  });
  await seed();
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(900);
  const before = await p.evaluate(() => {
    const el = document.getElementById('libError');
    return { queue: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length, line: el ? (el.textContent || '').trim() : '' };
  });
  console.log('READING before: ' + JSON.stringify(before));
  await p.click('#favQueueUnwBtn');
  await p.waitForTimeout(900);
  const after = await p.evaluate(() => {
    const el = document.getElementById('libError');
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { queue: (lib.queue || []).length, line: el ? (el.textContent || '').trim() : '' };
  });
  console.log('READING after: ' + JSON.stringify(after));
  assert.equal(after.queue, 50, 'the press fills the queue to the cap: ' + JSON.stringify(after));
  assert.match(after.line, /Fav Two and 1 more left out - the queue holds 50 videos\./, 'and names the video the cap kept out, not just how many: ' + JSON.stringify(after.line));
});
