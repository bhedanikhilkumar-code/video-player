// is:short and is:long asked for a video's length through the same lookup the length filters
// used - the learned cache and then the history row - so a video whose length only its own
// list row carries counted as unknown and neither operator found it, while the length filters
// had just been taught to read that row. The row's own length is now the last source here too.
// Round 5563.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - secs * 1000, dur: secs });
    const bare = (id, t) => ({ id, title: t, ts: now - 90000 });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], hist: [],
      later: [mk('cccccccccc1', 'Short clip', 30)],
      favs: [mk('bbbbbbbbb01', 'Long favourite', 900), bare('bbbbbbbbb02', 'Unmeasured favourite')]
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(400);

  const shown = () => p.evaluate(() => {
    const out = [];
    ['#laterList', '#favList'].forEach(sel => {
      [...document.querySelectorAll(sel + ' > li')].forEach(li => {
        if (li.querySelector('.lib-empty') || li.style.display === 'none') return;
        out.push(li.textContent.trim().slice(0, 18));
      });
    });
    return out;
  });
  const type = async (v) => { await p.fill('#libSearch', v); await p.waitForTimeout(450); };

  await type('is:short');
  const short = await shown();
  assert.equal(short.length, 1, 'is:short finds one row (' + short.join(' | ') + ')');
  assert.ok(short[0].startsWith('Short clip'), 'the 30 second row whose length is only on its row (' + short.join(' | ') + ')');

  await type('is:long');
  const long = await shown();
  assert.equal(long.length, 1, 'is:long finds one row (' + long.join(' | ') + ')');
  assert.ok(long[0].startsWith('Long favourite'), 'the 15 minute favourite, found the same way (' + long.join(' | ') + ')');

  await type('is:short unmeasured');
  assert.deepEqual(await shown(), [], 'the unmeasured row is not claimed as short');
  await type('is:long unmeasured');
  assert.deepEqual(await shown(), [], 'nor as long');

  assert.deepEqual(errors, []);
  console.log('PASS is:short and is:long read a row\'s own length');
});
