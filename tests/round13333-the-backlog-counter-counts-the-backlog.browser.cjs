// Round 13333 (w11): the Rate backlog card's counter counted favourites only, while the list under it draws favourites AND
// history. With one rated favourite and three unrated history videos the card read "1/1 of your favourite is rated" directly
// above three videos asking for stars - a sentence saying the backlog is clear, printed over the backlog.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

test(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(1500);
  await p.evaluate(() => {
    localStorage.clear();
    const V = (id, t) => ({ id: id, title: t, name: t });
    const fav = [V('aaaaaaaaaaa', 'Favourite one')];
    const hist = [V('bbbbbbbbbbb', 'History one'), V('ccccccccccc', 'History two'), V('ddddddddddd', 'History three')];
    localStorage.setItem('vp-library.v1', JSON.stringify({ videos: fav.concat(hist), queue: [], qcur: null, later: [], favs: fav, hist: hist }));
    localStorage.setItem('vp-rate.v1', JSON.stringify({ aaaaaaaaaaa: 4 }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(2200);
  await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
  await p.waitForTimeout(700);

  const openCard = async () => {
    await p.evaluate(() => {
      const c = document.getElementById('rbCount');
      const card = c && c.closest('details');
      if (card && !card.open) { card.open = true; card.dispatchEvent(new Event('toggle')); }
    });
    await p.waitForTimeout(500);
  };
  const read = async () => p.evaluate(() => {
    const list = document.getElementById('rbList');
    return {
      count: (document.getElementById('rbCount') || {}).textContent || '',
      rows: list ? Array.from(list.children).map((c) => c.textContent.replace(/\s+/g, ' ').trim()) : null,
    };
  });

  await openCard();
  const first = await read();
  assert.ok(first.rows && first.rows.length === 3, 'the list draws the three unrated history videos: ' + JSON.stringify(first.rows));
  assert.ok(first.rows.every((r) => /History/.test(r)), 'and only those: ' + JSON.stringify(first.rows));

  // The defect: the counter described the favourites (1/1, which reads as "all rated") and said nothing about the three
  // videos the list is asking for.
  assert.ok(/^3 videos have no rating yet/.test(first.count),
    'the counter names the pile the list draws, before anything else: "' + first.count + '"');
  assert.ok(/1\/1 of your favourite is rated/.test(first.count),
    'and it still carries the favourites figure, in its own words: "' + first.count + '"');

  // Rating one of them takes it out of the list and the counter follows it down.
  const rated = await p.evaluate(() => {
    const list = document.getElementById('rbList');
    const row = list && list.children[0];
    const btn = row && row.querySelector('button');
    if (!btn) return false;
    btn.click();
    return true;
  });
  assert.equal(rated, true, 'the first unrated row has a star button');
  await p.waitForTimeout(700);
  const second = await read();
  assert.ok(/^2 videos have no rating yet/.test(second.count), 'rating one drops the count to two: "' + second.count + '"');
  assert.ok(second.rows && second.rows.length === 2, 'and the row leaves the list: ' + JSON.stringify(second.rows));
  console.log('round 13333: the Rate backlog counter names the videos the list is asking about, and follows it as they are rated');
});
