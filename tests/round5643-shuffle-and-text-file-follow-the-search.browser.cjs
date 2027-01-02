// The last two chips that swept a whole card ignored the search: Shuffle play replaced the queue
// with favourites the card was hiding, and Save as text file listed them. Both take the rows on
// screen now, in the card's order.
// Round 5643.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  const seed = () => p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t) => ({ id, title: t, dur: 600, ts: now - 10 });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [],
      later: [mk('llllllllll1', 'Later jazz one'), mk('llllllllll2', 'Later piano two')],
      favs: [mk('ffffffffff1', 'Fav jazz one'), mk('ffffffffff2', 'Fav jazz two'), mk('ffffffffff3', 'Fav piano three')],
      hist: [],
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  const queued = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((x) => x.title));
  const grab = async (id) => {
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }), p.evaluate((i) => document.getElementById(i).click(), id)]);
    const path = await dl.path();
    return fs.readFileSync(path, 'utf8');
  };

  await seed();
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(800);

  // A search that hides one favourite and one Watch later row.
  await p.fill('#libSearch', 'jazz');
  await p.waitForTimeout(800);

  await p.evaluate(() => document.getElementById('favShufBtn').click());
  await p.waitForTimeout(900);
  const q = await queued();
  assert.equal(q.length, 2, 'the shuffle fills the queue with the two matches (' + JSON.stringify(q) + ')');
  assert.ok(!q.includes('Fav piano three'), 'and never the hidden favourite (' + JSON.stringify(q) + ')');

  let text = await grab('favTxtBtn');
  assert.ok(/Fav jazz one/.test(text) && /Fav jazz two/.test(text), 'the favourites file lists both matches (' + text.slice(0, 80) + ')');
  assert.ok(!/Fav piano three/.test(text), 'and not the hidden one (' + text.slice(0, 160) + ')');

  text = await grab('laterTxtBtn');
  assert.ok(/Later jazz one/.test(text) && !/Later piano two/.test(text), 'the Watch later file lists the one match (' + text.slice(0, 160) + ')');

  // Clearing the search puts the whole card back in reach.
  await p.fill('#libSearch', '');
  await p.waitForTimeout(800);
  text = await grab('favTxtBtn');
  assert.ok(/Fav piano three/.test(text), 'with no search the file lists the whole card (' + text.slice(0, 160) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS Shuffle play and Save as text file follow the search');
});
