// The length filters (Hide shorts in Watch later, and the Length chips on Watch later,
// Favourites and Playlists) looked a video's length up in the learned cache and then in the
// history row. A video whose length only its own row carries - saved with its duration and
// never played - counted as unknown, so Hide shorts stayed on and the clip stayed on screen.
// The row's own length is now the last source. A row with no length anywhere still stays, as
// the filter promises. Round 5561.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - secs * 1000, dur: secs });
    const bare = (id, t) => ({ id, title: t, ts: now - 90000 });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], hist: [],
      later: [mk('cccccccccc1', 'Short clip', 30), mk('cccccccccc2', 'Long lesson', 900), bare('cccccccccc3', 'Unknown length')],
      favs: [mk('bbbbbbbbb01', 'Long favourite', 1500), bare('bbbbbbbbb02', 'Unmeasured favourite')]
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(400);

  const rows = (sel) => p.evaluate((s) => [...document.querySelectorAll(s + ' > li')]
    .filter(li => !li.querySelector('.lib-empty'))
    .map(li => (li.style.display === 'none' ? 'H' : 'V') + ':' + li.textContent.trim().slice(0, 16)), sel);

  // Hide shorts: the 30 second row goes, the 15 minute row and the unmeasured row stay
  await p.click('#laterShortsBtn330');
  await p.waitForTimeout(500);
  const shorts = await rows('#laterList');
  assert.ok(!shorts.some(r => r.startsWith('V:Short clip')), 'the short clip is hidden (' + shorts.join(' | ') + ')');
  assert.ok(shorts.some(r => r.startsWith('V:Long lesson')), 'the long lesson stays (' + shorts.join(' | ') + ')');
  assert.ok(shorts.some(r => r.startsWith('V:Unknown length')), 'a row with no length anywhere still stays (' + shorts.join(' | ') + ')');

  // the Watch later Length chip answers from the row too: under 10 min keeps only the clip
  await p.click('#laterShortsBtn330');
  await p.waitForTimeout(300);
  await p.click('#laterLenBtn');
  await p.waitForTimeout(500);
  const laterLen = await rows('#laterList');
  assert.ok(laterLen.some(r => r.startsWith('V:Short clip')), 'under 10 min keeps the 30 second row (' + laterLen.join(' | ') + ')');
  assert.ok(!laterLen.some(r => r.startsWith('V:Long lesson')), 'and drops the 15 minute one (' + laterLen.join(' | ') + ')');

  // Favourites Length chip: the 25 minute favourite is known only from its row
  await p.click('#favLenBtn304');
  await p.waitForTimeout(500);
  const favs = await rows('#favList');
  assert.ok(!favs.some(r => r.startsWith('V:Long favourite')), 'under 10 min drops the long favourite (' + favs.join(' | ') + ')');
  assert.ok(favs.some(r => r.startsWith('V:Unmeasured')), 'and keeps the favourite whose length is unknown (' + favs.join(' | ') + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the length filters read a row\'s own length');
});
