// The "Search all lists" chip (round 5551) appeared whenever a scope was picked and nothing
// showed in it - even when the word matched nothing in any list. It promised a match one tap
// away and the tap landed on the same "Nothing matches. Try another word." screen, now with
// no scope to blame. The chip now appears only when a list the scope left out really holds a
// match. Round 5557.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - secs * 1000, dur: secs });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [mk('aaaaaaaaaa1', 'Alpha queued', 10)],
      favs: [mk('bbbbbbbbb01', 'Zebra fav', 20)],
      later: [], hist: []
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(300);

  const state = () => p.evaluate(() => {
    const b = document.getElementById('libSearchAllBtn5551');
    return {
      msg: document.getElementById('libSearchMsg').textContent.trim(),
      chipShown: !!(b && b.style.display !== 'none' && !b.hidden && b.offsetHeight > 0),
      scope: (document.querySelector('#libScope button.active') || {}).getAttribute ? document.querySelector('#libScope button.active').getAttribute('data-scope') : null
    };
  });
  const scope = async (s) => { await p.evaluate((v) => document.querySelector('#libScope button[data-scope="' + v + '"]').click(), s); await p.waitForTimeout(300); };
  const type = async (v) => { await p.fill('#libSearch', v); await p.waitForTimeout(400); };

  // scope Queue, a word that matches nothing anywhere: no chip, nothing to promise
  await scope('queue');
  await type('zzzqqq');
  const nowhere = await state();
  assert.equal(nowhere.msg, 'Nothing matches. Try another word.', 'the word matches nothing (' + nowhere.msg + ')');
  assert.equal(nowhere.chipShown, false, 'so the chip stays away instead of promising a match');

  // the same word under All behaves the same way
  await scope('all');
  const allNowhere = await state();
  assert.equal(allNowhere.chipShown, false, 'and it stays away under All too');

  // scope Queue, a word that only the Favourites hold: the chip is back and the tap shows it
  await scope('queue');
  await type('zebra');
  const real = await state();
  // Round 8955: rounds 8431 and 8432 replaced this sentence with one that names the scope, which is
  // the state this chip exists for. The pin follows the line; the chip assertion under it is unchanged.
  assert.equal(real.msg, 'Nothing in this list. Use Search all lists to find the matches.', 'the queue really has no match (' + real.msg + ')');
  assert.equal(real.chipShown, true, 'but another list does, so the way out is offered');

  await p.evaluate(() => document.getElementById('libSearchAllBtn5551').click());
  await p.waitForTimeout(450);
  const after = await state();
  assert.equal(after.scope, 'all', 'the tap clears the scope (' + after.scope + ')');
  assert.match(after.msg, /Favourites 1/, 'and the real match is counted (' + after.msg + ')');
  assert.equal(after.chipShown, false, 'the chip goes away once the match shows');

  // a match in the Archived shelf still counts, and that shelf is not walked unless in scope
  await p.evaluate(() => {
    const now = Date.now();
    localStorage.setItem('vp-archive388.v1', JSON.stringify([{ id: 'ffffffffff1', title: 'Zebra parked', ts: now - 30000, dur: 30 }]));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(600);
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(300);
  await scope('queue');
  await type('parked');
  const parked = await state();
  assert.equal(parked.chipShown, true, 'a parked match still offers the way out (' + parked.msg + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the way-out chip only appears when a match exists');
});
