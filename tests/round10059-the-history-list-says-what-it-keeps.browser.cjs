// Round 10059: the history list says what it keeps.
//
// History is trimmed to the last N rows, and a row leaving says so at the moment it goes. A person who comes back later
// sees twenty rows out of sixty and nothing tells them the other forty were ever there. The list says what it is now.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (n) => p.evaluate((count) => {
    const rows = [];
    for (let i = 0; i < count; i++) rows.push({ id: 'vid' + String(i).padStart(8, '0'), title: 'vid ' + i, ts: 1700000000000 + i * 1000 });
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [], hist: rows, playlists: [] }));
  }, n);
  const openHistory = async () => {
    await p.evaluate(() => { const b = document.querySelector('#libScope [data-scope="hist"]'); if (b) b.click(); });
    await p.waitForTimeout(500);
    return p.evaluate(() => {
      const ul = document.getElementById('histList');
      return { rows: ul ? ul.children.length : -1, text: ul ? ul.textContent.replace(/\s+/g, ' ').trim() : 'missing' };
    });
  };

  await seed(15);
  await boot();
  await p.waitForTimeout(1400);
  const small = await openHistory();
  assert.ok(small.rows > 0, 'the history list draws the rows it holds: ' + JSON.stringify(small.text.slice(0, 120)));
  assert.ok(small.text.indexOf('History holds the last') < 0, 'a history that fits says nothing about a cap: ' + JSON.stringify(small.text.slice(0, 160)));

  await seed(60);
  await boot();
  await p.waitForTimeout(1400);
  const big = await openHistory();
  assert.ok(big.rows > 0, 'the history list still draws rows when the store was cut at load: ' + JSON.stringify(big.text.slice(0, 120)));
  // Round 15124 (w31): the forty rows the cap set aside are still in the store, and the note counts them now - the same
  // promise this guard was written for, told with the number of rows it is about.
  assert.ok(big.text.indexOf('History holds the last 20 videos - 40 older entries stay on this device and are not shown.') >= 0, 'a history cut at twenty says what it keeps and where the rest are: ' + JSON.stringify(big.text.slice(-260)));

  assert.deepEqual(errors, []);
  console.log('PASS the history list says what it keeps');
}).catch(e => { console.error(e); process.exitCode = 1; });
