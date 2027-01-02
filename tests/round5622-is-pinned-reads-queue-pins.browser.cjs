// Queue rows can be pinned (round 297) so the clean-up chips keep them, but is:pinned only
// looked at favourites and Watch later. A pinned queue row was pinned everywhere except in
// the search box that answers "what have I pinned" - is:pinned did not find it and
// -is:pinned did not leave it out. The operator reads queue pins too. Round 5622.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - secs * 1000, dur: secs });
    const pinnedQueue = mk('aaaaaaaaaa1', 'Pinned queue row', 10); pinnedQueue.pin = true;
    const pinnedFav = mk('cccccccccc1', 'Pinned favourite', 30); pinnedFav.pin = true;
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [pinnedQueue, mk('bbbbbbbbb01', 'Plain queue row', 20)],
      later: [mk('dddddddddd1', 'Plain later row', 40)],
      favs: [pinnedFav],
      hist: []
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(300);

  const shown = () => p.evaluate(() => {
    const out = [];
    ['#queueList', '#favList', '#laterList'].forEach(sel => {
      [...document.querySelectorAll(sel + ' > li')].forEach(li => {
        if (li.style.display === 'none' || li.querySelector('.lib-empty')) return;
        out.push((li.querySelector('.lib-open span span') || {}).textContent);
      });
    });
    return out;
  });
  const type = async (v) => { await p.fill('#libSearch', v); await p.waitForTimeout(400); };

  await type('is:pinned');
  assert.deepEqual(await shown(), ['Pinned queue row', 'Pinned favourite'], 'is:pinned finds the queue pin and the favourite pin (' + (await shown()).join(' | ') + ')');
  if (process.env.VP_PINNED_SHOT) await p.locator('#queueList').screenshot({ path: process.env.VP_PINNED_SHOT });

  await type('-is:pinned');
  assert.deepEqual(await shown(), ['Plain queue row', 'Plain later row'], '-is:pinned leaves the pinned rows out, the queue one included (' + (await shown()).join(' | ') + ')');

  await type('');
  assert.equal((await shown()).length, 4, 'clearing the box brings every row back');

  assert.deepEqual(errors, []);
  console.log('PASS is:pinned reads queue pins too');
});
