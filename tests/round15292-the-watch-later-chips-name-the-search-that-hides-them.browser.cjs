// Round 15292 (w5): the Watch later chips no longer say there is nothing when the search is hiding it.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const seed = async () => {
    await p.evaluate(() => {
      localStorage.clear(); sessionStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true, dsHinted: true, battHinted: true, langPick360: true }));
      const items = [['A', 'Alpha one'], ['B', 'Beta two']].map(([p1, t], i) => ({ id: (p1 + i + 'wwwwwwwwww').slice(0, 11), title: t }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: items, pls: [], hist: items.map((x) => ({ id: x.id, title: x.title, ts: Date.now(), t: 30, dur: 200, done: false })) }));
      const rates = {}; items.forEach((x) => { rates[x.id] = 5; });
      localStorage.setItem('vp-rate.v1', JSON.stringify(rates));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1800);
  };
  const said = () => p.evaluate(() => ({ err: (document.getElementById('libError') || {}).textContent, toast: (document.querySelector('#vpToast .vp-toast-text3391') || {}).textContent || null, queue: JSON.parse(localStorage.getItem('vp-library.v1')).queue.length }));
  await seed();
  await p.fill('#libSearch', 'zzzznomatch'); await p.waitForTimeout(900);
  await p.evaluate(() => document.getElementById('laterQueueTopBtn').click());
  await p.waitForTimeout(900);
  const top = await said();
  assert.equal(top.queue, 0, 'nothing is queued while the search hides every row');
  assert.equal(top.err, 'The filters hide every video - nothing to save.', 'Queue top rated names the search as the reason (' + JSON.stringify(top.err) + ')');
  await p.evaluate(() => document.getElementById('laterQuickBtn').click());
  await p.waitForTimeout(900);
  const quick = await said();
  assert.equal(quick.queue, 0, 'Quick wins queues nothing either');
  assert.equal(quick.toast, 'The filters hide every video - nothing to save.', 'Quick wins names the search too (' + JSON.stringify(quick.toast) + ')');
  await p.fill('#libSearch', ''); await p.waitForTimeout(900);
  await p.evaluate(() => document.getElementById('laterQueueTopBtn').click());
  await p.waitForTimeout(1000);
  const real = await said();
  assert.equal(real.queue, 2, 'with the search cleared it queues the two rows');
  assert.deepEqual(errors, []);
  console.log('PASS the Watch later chips name the search when it hides every row');
});
