// Run with: node tests/round12566-lane13-a-scoped-search-offers-the-way-to-the-list-that-has-it.browser.cjs
//
// Round 12566 (lane 13): a search narrowed to one list, where the word is in another list, says so and offers the way there -
// and the way there works. The chip is not offered when the word matches nothing anywhere, because a chip that leads back to
// "Nothing matches" is worse than no chip.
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
    const chip = document.getElementById('libSearchAllBtn5551');
    return { queue: ids('queueList'), favs: ids('favList'), later: ids('laterList'), hist: ids('histList'), msg: (document.getElementById('libSearchMsg') || {}).textContent, chipShown: !!(chip && !chip.hidden && chip.getBoundingClientRect().height > 0) };
  });

  const picked = await p.evaluate(() => {
    const b = [...document.querySelectorAll('button[data-scope]')].find((x) => /fav/i.test(x.getAttribute('data-scope') + (x.textContent || '')));
    if (!b) return null;
    b.click();
    return b.getAttribute('data-scope');
  });
  assert.equal(picked, 'favs', 'premise: the search can be narrowed to Favourites');

  await p.locator('#libSearch').fill('epsilon');
  await p.waitForTimeout(800);
  const scoped = await read();
  assert.deepEqual([scoped.queue.length, scoped.favs.length, scoped.later.length, scoped.hist.length], [0, 0, 0, 0], 'nothing shows in the narrowed list');
  assert.equal(scoped.msg, 'Nothing in this list. Use Search all lists to find the matches.', 'and the line names the way out: ' + scoped.msg);
  assert.equal(scoped.chipShown, true, 'the way out is offered');

  const tapped = await p.evaluate(() => { const c = document.getElementById('libSearchAllBtn5551'); if (!c || c.hidden) return false; c.click(); return true; });
  assert.equal(tapped, true, 'and it can be pressed');
  await p.waitForTimeout(900);
  const after = await read();
  assert.deepEqual(after.hist, ['hhhhhhhhhhh'], 'which finds the row in the list that has it: ' + JSON.stringify(after.hist));
  assert.equal(after.msg, 'Showing 1 of 8 videos · History 1', 'and the line counts it: ' + after.msg);
  assert.equal(after.chipShown, false, 'with the way out gone, because it is no longer needed');

  await p.evaluate(() => {
    const b = [...document.querySelectorAll('button[data-scope]')].find((x) => /fav/i.test(x.getAttribute('data-scope') + (x.textContent || '')));
    if (b) b.click();
  });
  await p.locator('#libSearch').fill('zzzz');
  await p.waitForTimeout(800);
  const nowhere = await read();
  assert.equal(nowhere.msg, 'Nothing matches. Try another word.', 'a word that is nowhere says so: ' + nowhere.msg);
  assert.equal(nowhere.chipShown, false, 'and no chip promises a match one tap away');

  assert.deepEqual(thrown, [], 'the page throws nothing through any of this: ' + JSON.stringify(thrown));
  console.log('PASS a scoped search names the way out, the way out finds the row, and a word that is nowhere offers no chip.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
