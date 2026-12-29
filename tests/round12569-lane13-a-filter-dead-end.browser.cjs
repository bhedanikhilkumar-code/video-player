// Run with: node tests/round12569-lane13-a-filter-dead-end-names-what-is-in-the-way.browser.cjs
//
// Round 12569 (lane 13): when a list's own filter hides the only match, the search says what is in the way and offers to turn it
// off - and the offer works. This is the sibling of the scoped-search way out: same idea, different cause.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const thrown = [];
  p.on('pageerror', (e) => thrown.push(String(e.message).split('\n')[0].slice(0, 160)));
  
  await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], later: [], hist: [],
      favs: [{ id: 'aaaaaaaaaaa', title: 'Alpha short', dur: 30 }, { id: 'bbbbbbbbbbb', title: 'Beta long', dur: 900 }]
    }));
  });
await boot();
  await p.waitForTimeout(1500);

  const read = () => p.evaluate(() => {
    const rows = [...document.querySelectorAll('#favList li.lib-item')].filter((li) => li.getBoundingClientRect().height > 0).map((li) => li.getAttribute('data-vid'));
    const chip = document.getElementById('libSearchLenOffBtn5556');
    return { favs: rows, msg: (document.getElementById('libSearchMsg') || {}).textContent, chipShown: !!(chip && !chip.hidden && chip.getBoundingClientRect().height > 0), chipText: chip ? (chip.textContent || '').trim() : '' };
  });

  const base = await read();
  assert.deepEqual(base.favs, ['aaaaaaaaaaa', 'bbbbbbbbbbb'], 'premise: both favourites are showing');

  const shorts = await p.evaluate(() => { const b = document.getElementById('favShortsBtn'); if (!b) return null; b.click(); return (b.textContent || '').trim(); });
  assert.equal(shorts, 'Hide shorts: on', 'premise: the list filter is on');
  await p.waitForTimeout(600);
  assert.deepEqual((await read()).favs, ['bbbbbbbbbbb'], 'and it hides the short one');

  await p.locator('#libSearch').fill('alpha');
  await p.waitForTimeout(800);
  const dead = await read();
  assert.deepEqual(dead.favs, [], 'the word is only in the row the filter hides, so nothing shows');
  assert.equal(dead.msg, 'Nothing matches while these filters are on.', 'and the line names the cause instead of blaming the word: ' + dead.msg);
  assert.equal(dead.chipShown, true, 'the way out is offered');
  assert.equal(dead.chipText, 'Turn off the list filters', 'and it says what it will do: ' + dead.chipText);

  const pressed = await p.evaluate(() => { const c = document.getElementById('libSearchLenOffBtn5556'); if (!c || c.hidden) return false; c.click(); return true; });
  assert.equal(pressed, true, 'the offer can be taken');
  await p.waitForTimeout(900);
  const after = await read();
  assert.deepEqual(after.favs, ['aaaaaaaaaaa'], 'which turns the filter off and shows the row: ' + JSON.stringify(after.favs));
  assert.equal(after.msg, 'Showing 1 of 2 videos · Favourites 1', 'the line counts it: ' + after.msg);
  assert.equal(after.chipShown, false, 'and the offer goes, because it is no longer needed');

  assert.deepEqual(thrown, [], 'the page throws nothing through any of this: ' + JSON.stringify(thrown));
  console.log('PASS a filter dead end names what is in the way, and the offer to turn it off really shows the row.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
