// Round 222 made the Continue watching card's chips act on the rows the card shows instead of the
// whole history, on the rule that what you see is what the tap touches. The search box narrows the
// card too, and the chips kept acting on every half-watched video: with "alpha" in the box, Clear
// all wiped four saved positions while one row was on screen, and Queue all queued the four. The
// chips follow the rows the card is showing now, and act on all of them when the box is empty.
// Round 5630.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, ts, watched) => ({ id, title: t, ts, dur: 600, t: watched });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], later: [], favs: [],
      hist: [mk('aaaaaaaaaa1', 'Alpha talk', now - 1000, 120), mk('bbbbbbbbb01', 'Bravo talk', now - 2000, 200),
             mk('cccccccccc1', 'Charlie talk', now - 3000, 300), mk('dddddddddd1', 'Delta talk', now - 4000, 400)]
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(500);

  const rows = () => p.evaluate(() => [...document.querySelectorAll('#continueList li')]
    .filter(li => li.style.display !== 'none')
    .map(li => (li.querySelector('.lib-open > span > span') || li).textContent.trim().slice(0, 14)));
  const saved = () => p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1'));
    const t = {};
    lib.hist.forEach(h => { t[h.id.slice(0, 5)] = h.t; });
    return { t, queue: lib.queue.map(q => q.id.slice(0, 5)) };
  });
  const click = (label) => p.evaluate((lab) => {
    const b = [...document.querySelectorAll('#continueWrap button')].find(x => x.textContent.trim().replace(/^\S+\s+/, '') === lab || x.textContent.trim() === lab);
    if (!b) return 'missing';
    b.click();
    return b.textContent.trim();
  }, label);

  assert.equal((await rows()).length, 4, 'all four half-watched videos start on the card (' + JSON.stringify(await rows()) + ')');

  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(500);
  assert.deepEqual(await rows(), ['Alpha talk'], 'the search narrows the card to one row (' + JSON.stringify(await rows()) + ')');

  assert.notEqual(await click('Clear all'), 'missing', 'the Clear all chip is on the card');
  await p.waitForTimeout(700);
  const afterClear = await saved();
  assert.deepEqual(afterClear.t, { aaaaa: 0, bbbbb: 200, ccccc: 300, ddddd: 400 },
    'Clear all clears the one row on screen and leaves the others saved (' + JSON.stringify(afterClear.t) + ')');
  assert.deepEqual(await rows(), [], 'and that row leaves the card with the search still on (' + JSON.stringify(await rows()) + ')');

  await p.fill('#libSearch', '');
  await p.waitForTimeout(600);
  assert.deepEqual(await rows(), ['Bravo talk', 'Charlie talk', 'Delta talk'],
    'the three the chip did not touch are still there when the box is cleared (' + JSON.stringify(await rows()) + ')');

  await p.fill('#libSearch', 'bravo');
  await p.waitForTimeout(500);
  assert.notEqual(await click('Queue all'), 'missing', 'the Queue all chip is on the card');
  await p.waitForTimeout(700);
  const afterQueue = await saved();
  assert.deepEqual(afterQueue.queue, ['bbbbb'],
    'Queue all queues the one matching row, not the whole card (' + JSON.stringify(afterQueue.queue) + ')');

  await p.fill('#libSearch', '');
  await p.waitForTimeout(600);
  assert.deepEqual(await rows(), ['Bravo talk', 'Charlie talk', 'Delta talk'], 'the card is unchanged otherwise (' + JSON.stringify(await rows()) + ')');
  assert.deepEqual((await saved()).t, { aaaaa: 0, bbbbb: 200, ccccc: 300, ddddd: 400 }, 'and no other saved position moved');

  assert.deepEqual(errors, []);
  console.log('PASS the card chips act on the rows the search leaves on screen');
});
