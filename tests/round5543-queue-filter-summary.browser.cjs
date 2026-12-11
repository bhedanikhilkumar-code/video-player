// The queue's own Filter box (round 297) hid queue rows without telling the library
// summary, so the line kept counting a queue match that was no longer on screen
// ("Showing 2 of 3 matching rows. Queue 1" over an empty queue). The box now refreshes
// the summary through a hook instead of a full re-render on every keystroke.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t) => ({ id, title: t, ts: now - Math.floor(Math.random() * 1e6) });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [mk('aaaaaaaaaa1', 'Queue Alpha'), mk('aaaaaaaaaa2', 'Queue Beta')],
      favs: [mk('bbbbbbbbb02', 'Alpha tune')],
      later: [],
      hist: []
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(250);
  const msg = () => p.evaluate(() => document.getElementById('libSearchMsg').textContent);
  const visible = () => p.evaluate(() => [...document.getElementById('queueList').children]
    .filter(li => li.style.display !== 'none' && !li.querySelector('.lib-empty')).length);

  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(300);
  const start = await msg();
  assert.match(start, /Queue 1/, 'the search counts its queue match to begin with (' + start + ')');
  assert.equal(await visible(), 1, 'and the queue shows that one row');

  await p.fill('#qFilter297', 'beta');
  await p.waitForTimeout(300);
  const hidden = await msg();
  assert.equal(await visible(), 0, 'the queue Filter hides the row the search matched');
  assert.ok(!/Queue 1/.test(hidden), 'the summary stops claiming a queue match it just hid (' + hidden + ')');
  assert.match(hidden, /Showing 1 of 3/, 'it counts only what is on screen (' + hidden + ')');
  assert.match(hidden, /Favourites 1/, 'the favourite that is still shown is still counted (' + hidden + ')');

  await p.fill('#qFilter297', '');
  await p.waitForTimeout(300);
  const back = await msg();
  assert.match(back, /Queue 1/, 'clearing the queue Filter brings the queue match back into the summary (' + back + ')');
  assert.equal(await visible(), 1, 'and the row is shown again');

  assert.deepEqual(errors, []);
  console.log('PASS the library summary follows the queue Filter box');
});
