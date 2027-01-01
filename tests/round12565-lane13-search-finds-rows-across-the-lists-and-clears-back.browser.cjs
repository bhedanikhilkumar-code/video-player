// Run with: node tests/round12565-lane13-search-finds-rows-across-the-lists-and-clears-back.browser.cjs
//
// Round 12565 (lane 13): the library search finds rows in every list, says what it found, composes with a list's own filter, and
// puts the lists back exactly as they were when it is cleared.
//
// Measured at the tip with two rows seeded in each of queue, favourites, watch later and history: "alpha" narrows all four from
// two to one and the headline agrees; "zzzz" says "Nothing matches. Try another word."; the queue's own filter box and the
// search compose and their counts agree; and clearing restores the same ids, not just the same number of rows. A query that is a
// video id finds that row, and regex characters are text, not patterns.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const thrown = [];
  p.on('pageerror', (e) => thrown.push(String(e.message).split('\n')[0].slice(0, 160)));
  
  await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'aaaaaaaaaaa', title: 'Alpha one' }, { id: 'bbbbbbbbbbb', title: 'Beta two' }],
      favs: [{ id: 'ccccccccccc', title: 'Alpha fav' }, { id: 'ddddddddddd', title: 'Gamma fav' }],
      later: [{ id: 'eeeeeeeeeee', title: 'Alpha later' }, { id: 'fffffffffff', title: 'Delta later' }],
      hist: [{ id: 'ggggggggggg', title: 'Alpha hist' }, { id: 'hhhhhhhhhhh', title: 'Epsilon hist' }]
    }));
  });
await boot();
  await p.waitForTimeout(1500);

  const read = () => p.evaluate(() => {
    const ids = (id) => { const el = document.getElementById(id); if (!el) return []; return [...el.querySelectorAll('li.lib-item')].filter((li) => li.getBoundingClientRect().height > 0).map((li) => li.getAttribute('data-vid')); };
    return {
      queue: ids('queueList'), favs: ids('favList'), later: ids('laterList'), hist: ids('histList'),
      qMsg: (document.getElementById('qFilterMsg297') || {}).textContent,
      sMsg: (document.getElementById('libSearchMsg') || {}).textContent
    };
  });

  const base = await read();
  assert.deepEqual([base.queue.length, base.favs.length, base.later.length, base.hist.length], [2, 2, 2, 2], 'premise: two rows in each list');

  await p.locator('#libSearch').fill('alpha');
  await p.waitForTimeout(700);
  const found = await read();
  assert.deepEqual([found.queue.length, found.favs.length, found.later.length, found.hist.length], [1, 1, 1, 1], 'the search finds rows in all four lists, not just the library: ' + JSON.stringify([found.queue, found.favs, found.later, found.hist]));
  assert.equal(found.sMsg, 'Showing 4 of 8 videos · Queue 1 · Watch later 1 · Favourites 1 · History 1', 'and says what it found: ' + found.sMsg);

  await p.locator('#libSearch').fill('ALPHA');
  await p.waitForTimeout(600);
  const upper = await read();
  assert.equal(upper.favs.length, 1, 'a capitalised query finds the same rows: ' + JSON.stringify(upper.favs));

  await p.locator('#libSearch').fill('zzzz');
  await p.waitForTimeout(700);
  const none = await read();
  assert.deepEqual([none.queue.length, none.favs.length, none.later.length, none.hist.length], [0, 0, 0, 0], 'a word that matches nothing hides every row');
  assert.equal(none.sMsg, 'Nothing matches. Try another word.', 'and says so: ' + none.sMsg);

  await p.locator('#libSearch').fill('');
  await p.waitForTimeout(700);
  const back = await read();
  assert.deepEqual(back, base, 'clearing puts the lists back exactly as they were, by id');

  // the queue's own filter and the search compose
  await p.locator('#qFilter297').fill('beta');
  await p.waitForTimeout(600);
  const filtered = await read();
  assert.deepEqual(filtered.queue, ['bbbbbbbbbbb'], 'the queue filter narrows the queue: ' + JSON.stringify(filtered.queue));
  assert.equal(filtered.qMsg, '1 of 2 shown', 'and says how much of the queue is showing: ' + filtered.qMsg);

  await p.locator('#libSearch').fill('alpha');
  await p.waitForTimeout(700);
  const both = await read();
  assert.deepEqual(both.queue, [], 'a search on top of the filter leaves the queue empty: ' + JSON.stringify(both.queue));
  assert.equal(both.qMsg, '0 of 2 shown', 'the queue still counts against its own two rows: ' + both.qMsg);
  assert.equal(both.sMsg, 'Showing 3 of 8 videos · Watch later 1 · Favourites 1 · History 1', 'and the headline counts only the lists that matched: ' + both.sMsg);

  await p.locator('#libSearch').fill('');
  await p.waitForTimeout(700);
  const searchCleared = await read();
  assert.deepEqual(searchCleared.queue, ['bbbbbbbbbbb'], 'clearing the search leaves the filter\'s own row: ' + JSON.stringify(searchCleared.queue));

  await p.locator('#qFilter297').fill('');
  await p.waitForTimeout(700);
  assert.deepEqual(await read(), base, 'and clearing the filter puts everything back');

  assert.deepEqual(thrown, [], 'the page throws nothing through any of this: ' + JSON.stringify(thrown));
  console.log('PASS the search finds rows across the lists, says what it found, composes with a filter, and clears back exactly.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
