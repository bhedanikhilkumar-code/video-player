// Guard: the library's search line counts what the search actually matched, and the count is the number of distinct
// videos, not the number of rows across lists.
// Run with: node tests/round14476-the-search-line-counts-what-it-found.browser.cjs
// GUARD-BUDGET 150
//
// Measured on c5e6c477 with eight distinct videos seeded across favourites, the queue, Recently watched and Watch later, and
// one id deliberately present in three lists: "alpha" matches six rows but four distinct videos, and the line says
// "Showing 4 of 8 - Queue 2 - Watch later 1 - Favourites 1 - History 2". The guard recomputes both numbers from its own seed
// and fails if the headline counts rows, if the per-list counts disagree with the lists, or if a query with no match says
// anything other than that nothing matches.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const origin = await p.evaluate(() => location.origin);
  const seed = {
    favs: [{ id: 'dQw4w9WgXcQ', title: 'Alpha one' }, { id: '9bZkp7q19f0', title: 'Beta two' }, { id: 'kJQP7kiw5Fk', title: 'Gamma three' }],
    queue: [{ id: 'dQw4w9WgXcQ', title: 'Alpha one', t: 0 }, { id: '3JZ_D3ELwOQ', title: 'Alpha four', t: 0 }, { id: 'L_jWHffIx5E', title: 'Delta five', t: 0 }],
    hist: [{ id: 'dQw4w9WgXcQ', title: 'Alpha one', ts: 1 }, { id: 'fJ9rUzIMcZQ', title: 'Alpha six', ts: 2 }, { id: 'hTWKbfoikeg', title: 'Zeta seven', ts: 3 }],
    later: [{ id: 'OPf0YbXqDm0', title: 'Alpha eight' }],
  };
  await p.goto(origin + '/?cb=count', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(1200);
  await p.evaluate((lib) => { localStorage.setItem('vp-library.v1', JSON.stringify(lib)); }, seed);
  await p.goto(origin + '/?cb=countb', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(1800);
  const read = () => p.evaluate(() => ({
    msg: (document.getElementById('libSearchMsg') || {}).textContent || '',
    favs: [...document.querySelectorAll('#favList li.lib-item')].map((li) => li.getAttribute('data-vid')),
    queue: [...document.querySelectorAll('#queueList li.lib-item')].map((li) => li.getAttribute('data-vid')),
    hist: [...document.querySelectorAll('#histList li.lib-item')].map((li) => li.getAttribute('data-vid')),
    later: [...document.querySelectorAll('#laterList li.lib-item')].map((li) => li.getAttribute('data-vid')),
  }));
  const type = async (q) => {
    await p.evaluate((v) => {
      const b = document.getElementById('libSearch');
      b.focus(); b.value = v;
      b.dispatchEvent(new Event('input', { bubbles: true }));
    }, q);
    await p.waitForTimeout(900);
    return read();
  };
  // What the seed says the answer is, computed here rather than taken from the page.
  const all = [].concat(seed.favs, seed.queue, seed.hist, seed.later);
  const distinct = new Set(all.map((x) => x.id));
  const matches = (q) => all.filter((x) => (x.title || '').toLowerCase().indexOf(q) >= 0);
  const perList = (q) => ({
    Queue: seed.queue.filter((x) => (x.title || '').toLowerCase().indexOf(q) >= 0).length,
    'Watch later': seed.later.filter((x) => (x.title || '').toLowerCase().indexOf(q) >= 0).length,
    Favourites: seed.favs.filter((x) => (x.title || '').toLowerCase().indexOf(q) >= 0).length,
    History: seed.hist.filter((x) => (x.title || '').toLowerCase().indexOf(q) >= 0).length,
  });

  const alpha = await type('alpha');
  const aRows = matches('alpha').length, aDistinct = new Set(matches('alpha').map((x) => x.id)).size;
  assert.ok(aRows > aDistinct, 'the seed makes the two numbers different: ' + aRows + ' rows, ' + aDistinct + ' videos');
  assert.match(alpha.msg, new RegExp('Showing ' + aDistinct + ' of ' + distinct.size + '\\b'),
    'the headline counts distinct videos, not rows: ' + alpha.msg);
  for (const [name, n] of Object.entries(perList('alpha'))) {
    if (!n) continue;
    assert.match(alpha.msg, new RegExp(name + ' ' + n + '\\b'), 'the line names ' + name + ' ' + n + ': ' + alpha.msg);
  }

  const beta = await type('beta');
  const bDistinct = new Set(matches('beta').map((x) => x.id)).size;
  assert.match(beta.msg, new RegExp('Showing ' + bDistinct + ' of ' + distinct.size + '\\b'), 'a one-match query says one: ' + beta.msg);

  const none = await type('zzznomatch');
  assert.ok(!/Showing \d/.test(none.msg), 'a query with no match claims no count: ' + none.msg);
  assert.match(none.msg, /nothing matches/i, 'and it says so: ' + none.msg);

  console.log('ok - the search line counts distinct videos and names the lists that hold them');
});
