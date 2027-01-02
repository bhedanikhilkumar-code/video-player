// Round 17715 (lane w11): the queue keeps every saved row it was given, and says when a store is over its 50 cap.
//
// The queue is capped at 50 by design, but a store that already held more was cut to 50 at load and again on every save,
// so a restored backup lost rows without a word. Measured on the base with 500 seeded queue rows: the app counts
// window.__vpOverLoad9429 = {queue: 450, later: 0} at boot and says nothing, and one save (Sort A to Z) leaves the store
// holding 50 rows - 450 saved videos gone silently. This is the same defect round 17686 fixed for Watch later.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const SEED = 500;
  await p.addInitScript((n) => {
    try {
      if (localStorage.getItem('vp-library.v1')) return;
      const q = [];
      for (let i = 0; i < n; i++) q.push({ id: 'qprobe' + String(i).padStart(5, '0'), title: 'Queue probe ' + i, dur: 100 });
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: q, favs: [], later: [], hist: [], playlists: [] }));
    } catch (e) {}
  }, SEED);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  await p.waitForTimeout(1500);
  const store = () => p.evaluate(() => { const d = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); return { q: (d.queue || []).length, over: window.__vpOverLoad9429 || null }; });
  const seeded = await store();
  assert.equal(seeded.q, SEED, 'the store starts with the seeded rows: ' + JSON.stringify(seeded));
  assert.ok(seeded.over && seeded.over.queue === SEED - 50, 'the app counts the rows over its 50 cap: ' + JSON.stringify(seeded.over));
  // rule 39: the note is polled in 200 ms steps for three seconds
  const lines = await p.evaluate(async () => {
    const seen = [];
    for (let i = 0; i < 15; i++) {
      ['libListMsg', 'vpToast'].forEach((id) => { const e = document.getElementById(id); const v = e ? (e.textContent || '').trim() : ''; if (v && !seen.includes(id + ': ' + v)) seen.push(id + ': ' + v); });
      await new Promise((r) => setTimeout(r, 200));
    }
    return seen;
  });
  assert.ok(lines.some((s) => s.includes(String(SEED - 50))), 'the library names the ' + (SEED - 50) + ' saved videos that are over the 50 cap: ' + JSON.stringify(lines));
  const afterBoot = await store();
  assert.equal(afterBoot.q, SEED, 'the store still holds every saved row after boot: ' + JSON.stringify(afterBoot));
  // a save: sorting the queue writes the library
  await p.evaluate(() => { const b = document.getElementById('sortAzQueueBtn'); if (b) b.click(); });
  await p.waitForTimeout(1500);
  const afterSort = await store();
  assert.equal(afterSort.q, SEED, 'a sort writes the whole list back, not the 50 it draws: ' + JSON.stringify(afterSort));
  console.log('PASS the queue keeps every saved row and names the ' + (SEED - 50) + ' over its cap (store ' + afterBoot.q + ' -> ' + afterSort.q + ')');
});
