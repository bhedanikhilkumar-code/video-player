// Round 15263 (w5): the Watch later chips queue what the card shows, not the rows a search hides.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const seed = async () => {
    await p.evaluate(() => {
      localStorage.clear(); sessionStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true, dsHinted: true, battHinted: true, langPick360: true }));
      const rows = [['A', 'Alpha one'], ['B', 'Beta two'], ['G', 'Gamma three']];
      const items = rows.map(([p1, t], i) => ({ id: (p1 + i + 'wwwwwwwwww').slice(0, 11), title: t }));
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [], favs: [], later: items, pls: [],
        hist: items.map((x) => ({ id: x.id, title: x.title, ts: Date.now(), t: 30, dur: 200, done: false }))
      }));
      const rates = {}; items.forEach((x) => { rates[x.id] = 5; });
      localStorage.setItem('vp-rate.v1', JSON.stringify(rates));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1800);
  };
  const queued = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((x) => x.title));
  await seed();
  await p.fill('#libSearch', 'Alpha'); await p.waitForTimeout(900);
  const visible = await p.evaluate(() => Array.from(document.querySelectorAll('#laterList li')).filter((li) => li.style.display !== 'none' && !li.querySelector('.lib-empty')).length);
  assert.equal(visible, 1, 'the search leaves one Watch later row on screen');
  await p.evaluate(() => document.getElementById('laterQueueTopBtn').click());
  await p.waitForTimeout(1000);
  const top = await queued();
  assert.deepEqual(top, ['Alpha one'], 'Queue top rated queues the row the card shows, not the hidden two (' + JSON.stringify(top) + ')');
  await seed();
  await p.fill('#libSearch', 'Alpha'); await p.waitForTimeout(900);
  await p.evaluate(() => document.getElementById('laterQuickBtn').click());
  await p.waitForTimeout(1000);
  const quick = await queued();
  assert.deepEqual(quick, ['Alpha one'], 'Quick wins queues the row the card shows too (' + JSON.stringify(quick) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the Watch later chips queue what the card shows');
});
