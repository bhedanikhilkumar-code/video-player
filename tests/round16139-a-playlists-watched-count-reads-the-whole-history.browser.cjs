// Round 16139 (w31): a playlist's watched count reads the watched mark the device holds.
//
// Measured on the tip that carries 15399 and 15380 at 390x844, 240 history rows, the size at 200, a playlist of five videos
// whose history rows are all finished and all beyond the size: the playlist's row read "0/5 watched" and its
// "Queue playlist unwatched" chip queued all five.
//
// The guard pins, at 390 and at 320, in one seed: two playlists, the one whose five videos are finished beyond the size
// reads "5/5 watched" and queues nothing, and the one whose five videos are unwatched inside the drawn rows reads
// "0/5 watched" and queues its five.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

function hist() {
  const h = [];
  for (let i = 0; i < 240; i++) h.push({ id: 'vid' + String(i).padStart(8, '0'), title: 'history video number ' + i, ts: 1700000000000 + i * 3600000, t: 40, dur: 40, done: i >= 200 });
  return h;
}
function playlists() {
  const done = [], unwatched = [];
  for (let i = 200; i < 205; i++) done.push({ id: 'vid' + String(i).padStart(8, '0'), title: 'history video number ' + i });
  for (let i = 0; i < 5; i++) unwatched.push({ id: 'vid' + String(i).padStart(8, '0'), title: 'history video number ' + i });
  return [{ name: 'Finished', items: done }, { name: 'Open', items: unwatched }];
}

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    const seed = async () => {
      await p.evaluate(({ h, pl }) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: h, qcur: 0 }));
        localStorage.setItem('vp-playlists.v1', JSON.stringify(pl));
      }, { h: hist(), pl: playlists() });
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 60000 });
    };
    const rowText = (name) => p.evaluate((n) => {
      const l = document.getElementById('plList');
      const row = l ? Array.prototype.slice.call(l.children).find((c) => ((c.textContent || '').indexOf(n) === 0)) : null;
      return row ? ((row.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40)) : '(no row)';
    }, name);
    const queueFrom = (name) => p.evaluate((n) => {
      const l = document.getElementById('plList');
      const row = l ? Array.prototype.slice.call(l.children).find((c) => ((c.textContent || '').indexOf(n) === 0)) : null;
      const chip = row ? Array.prototype.slice.call(row.querySelectorAll('button')).find((b) => /Queue playlist unwatched/.test(b.textContent || '')) : null;
      if (!chip) return { err: 'no chip' };
      chip.click();
      return new Promise((r) => setTimeout(() => {
        const store = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
        const q = store.queue || [];
        const finished = q.filter((x) => { const h = (store.hist || []).find((y) => y.id === x.id); return h && h.done === true; }).length;
        r({ queued: q.length, finished: finished, msg: ((document.getElementById('plMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim() });
      }, 1400));
    }, name);

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed();

      const finishedRow = await rowText('Finished');
      assert.match(finishedRow, /5\/5 watched/, '(' + width + ') a playlist of finished videos counts them: ' + JSON.stringify(finishedRow));
      const openRow = await rowText('Open');
      assert.match(openRow, /0\/5 watched/, '(' + width + ') a playlist of unwatched videos counts none: ' + JSON.stringify(openRow));

      const none = await queueFrom('Finished');
      assert.equal(none.queued, 0, '(' + width + ') the finished playlist queues nothing: ' + JSON.stringify(none));

      const five = await queueFrom('Open');
      assert.equal(five.queued, 5, '(' + width + ') the open playlist queues its five: ' + JSON.stringify(five));
    }
    console.log('PASS a-playlists-watched-count-reads-the-whole-history: the watched mark is read from both halves of the history, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
