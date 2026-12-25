// The library search covers the Archived shelf (round 393), but the four "matches" chips
// next to the search box (Queue matches, Copy matches, playlist matches, Watch later
// matches) never looked at it, so a search that matched a parked video showed it in the
// results and then said "Everything that matches is already in the queue".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t) => ({ id, title: t, ts: now - Math.floor(Math.random() * 1e6) });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [mk('aaaaaaaaaa2', 'Queue Beta')],
      favs: [], later: [], hist: []
    }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify([mk('eeeeeeeee01', 'Parked Alpha lecture')]));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(250);
  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(400);
  const state = await p.evaluate(() => ({
    msg: document.getElementById('libSearchMsg').textContent,
    shelfOpen: !document.getElementById('archList388').hidden,
    shelfRows: [...document.getElementById('archList388').children].filter(li => li.style.display !== 'none').length
  }));
  assert.match(state.msg, /Archived 1/, 'the search finds the parked video and counts it (' + JSON.stringify(state) + ')');
  assert.equal(state.shelfOpen, true, 'and opens the shelf so the match is visible');
  assert.equal(state.shelfRows, 1, 'with the matching row shown');

  await p.evaluate(() => document.getElementById('libQueueMatchBtn').click());
  await p.waitForTimeout(400);
  const q = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).queue.map(x => x.id));
  assert.deepEqual(q, ['aaaaaaaaaa2', 'eeeeeeeee01'], 'Queue matches queues the archived video the search found, not just the queue rows (' + JSON.stringify(q) + ')');

  // The other chip that writes to a list must see it too.
  await p.evaluate(() => document.getElementById('libLaterMatchBtn').click());
  await p.waitForTimeout(400);
  const later = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).later.map(x => x.id));
  assert.deepEqual(later, ['eeeeeeeee01'], 'Watch later matches saves the archived video too (' + JSON.stringify(later) + ')');

  // But a narrowed search must still leave the shelf alone.
  await p.evaluate(() => {
    const L = JSON.parse(localStorage.getItem('vp-library.v1'));
    L.queue = [{ id: 'aaaaaaaaaa2', title: 'Queue Beta', ts: Date.now() }];
    localStorage.setItem('vp-library.v1', JSON.stringify(L));
    document.querySelector('#libScope button[data-scope="favs"]').click();
  });
  await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('libQueueMatchBtn').click());
  await p.waitForTimeout(400);
  const narrowed = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).queue.map(x => x.id));
  assert.deepEqual(narrowed, ['aaaaaaaaaa2'], 'with Search in set to Favourites the shelf is out of scope, so nothing from it is queued (' + JSON.stringify(narrowed) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the match chips follow the search into the Archived shelf, and only when it is in scope');
});
