// Round 16285 (w2): Clear is the person asking for the whole list, and the save merges this tab's copy with the store.
// The history keeps a size, so a store can hold rows the list never drew: measured on the base at 390x844 with 25 rows in
// the store and a size of 20, Clear history said "History cleared", the list emptied, and the five rows the tab had never
// drawn were still in the store and back on screen after a reload - the same class as round 16271, one press further on.
//
// Two cases, because the fix and its neighbour are one seam: Clear history takes everything (including rows this tab never
// drew), and Clear this day still takes only its own day, which is what round 16271 was for.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const DAY = 24 * 60 * 60 * 1000;
  const now = Date.now();
  const rows = [];
  for (let i = 0; i < 20; i++) rows.push({ id: 'tod' + String(i).padStart(8, '0'), title: 'Today ' + i, ts: now - i * 1000, done: i < 3, dur: 100 });
  for (let i = 0; i < 5; i++) rows.push({ id: 'old' + String(i).padStart(8, '0'), title: 'Older ' + i, ts: now - 3 * DAY - i * 1000, done: true, dur: 100 });
  await p.evaluate((r) => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: r, favs: [], queue: [], later: [] }));
    const k = 'vp-prefs.v1';
    const v = JSON.parse(localStorage.getItem(k) || '{}');
    v.histCap = 20; v.lang = 'en'; v.langPick360 = true; v.lowFxHinted = true;
    localStorage.setItem(k, JSON.stringify(v));
    localStorage.setItem('vp-tour.v1', '1');
  }, rows);
  await boot();
  await p.waitForTimeout(2500);

  const store = () => p.evaluate(() => {
    let l = {};
    try { l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); } catch (e) {}
    const h = l.hist || [];
    return { total: h.length, today: h.filter((x) => (x.id || '').indexOf('tod') === 0).length, older: h.filter((x) => (x.id || '').indexOf('old') === 0).length };
  });
  const shown = () => p.evaluate(() => [...document.querySelectorAll('#histList .lib-item')].length);
  const confirm = async () => {
    await p.waitForTimeout(700);
    const said = await p.evaluate(() => {
      const bg = document.getElementById('vpAskBg');
      if (!bg) return 'no dialog';
      const b = [...bg.querySelectorAll('button')].find((x) => /^(Clear|Save|हटाएं)$/i.test((x.textContent || '').trim()));
      if (!b) return 'no confirm button';
      b.click();
      return (b.textContent || '').trim();
    });
    assert.notEqual(said, 'no dialog', 'premise: the clear asks first, and the dialog was not there');
    await p.waitForTimeout(1500);
    return said;
  };

  const seed = async () => {
    await p.evaluate((r) => {
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: r, favs: [], queue: [], later: [] }));
      const k = 'vp-prefs.v1';
      const v = JSON.parse(localStorage.getItem(k) || '{}');
      v.histCap = 20; v.lang = 'en'; v.langPick360 = true; v.lowFxHinted = true;
      localStorage.setItem(k, JSON.stringify(v));
      localStorage.setItem('vp-tour.v1', '1');
    }, rows);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(2500);
  };

  const before = await store();
  assert.equal(before.total, 25, 'premise: the store holds 25 history rows, it held ' + before.total);
  assert.equal(await shown(), 20, 'premise: the list drew 20 of them, it drew ' + (await shown()));

  // case 1, the promise: Clear history takes everything, including the rows this tab never drew
  await p.evaluate(() => { const b = document.getElementById('clearHistBtn'); if (b) b.click(); });
  await confirm();
  const afterAll = await store();
  assert.equal(afterAll.total, 0, 'Clear history empties the store, it still held ' + afterAll.total + ' row(s)');
  assert.equal(await shown(), 0, 'and the list is empty, it drew ' + (await shown()));
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  const reloadedAll = await store();
  assert.equal(reloadedAll.total, 0, 'and nothing comes back on the next open, the store held ' + reloadedAll.total);

  // The neighbour - Clear this day takes only its own day - is pinned by the two guards round 16271 landed with, so this
  // one holds the Clear chip's own promise: the store goes to nothing, the list goes to nothing, and a reload brings
  // neither back.

  console.log('PASS Clear history empties the store of all 25 rows, including the 5 the list never drew, and a reload brings none of them back');
});
