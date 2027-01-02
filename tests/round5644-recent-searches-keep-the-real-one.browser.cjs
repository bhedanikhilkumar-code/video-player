// The search box remembers what you typed 1.2 seconds after you stop, so "jazz" typed at a normal
// pace was stored as "ja", "jaz" and "jazz" - three recent searches for one search, half the row
// spent on prefixes of it. A query that continues the newest entry replaces it now.
// Round 5644. Round 5661: the favourites are named so every word this test types matches one -
// a word that matches nothing is no longer remembered at all.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t) => ({ id, title: t, dur: 600, ts: now - 10 });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [mk('ffffffffff1', 'Fav jazz one'), mk('ffffffffff3', 'Fav piano lesson three')], hist: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
  await p.waitForTimeout(700);
  const chips = () => p.evaluate(() => [...document.querySelectorAll('#rsChips .chip')].map((b) => b.textContent.trim()));
  const typeAndSettle = async (q) => { await p.fill('#libSearch', q); await p.waitForTimeout(1500); };
  const clearBox = async () => { await p.fill('#libSearch', ''); await p.waitForTimeout(500); };

  // Typing one search at a normal pace leaves one chip, not its prefixes.
  await typeAndSettle('ja');
  await typeAndSettle('jaz');
  await typeAndSettle('jazz');
  await clearBox();
  assert.deepEqual(await chips(), ['jazz'], 'one search leaves one recent chip (' + JSON.stringify(await chips()) + ')');

  // A separate search adds its own chip, newest first.
  await typeAndSettle('piano');
  await clearBox();
  assert.deepEqual(await chips(), ['piano', 'jazz'], 'a second search sits beside it (' + JSON.stringify(await chips()) + ')');

  // A search that continues the newest entry replaces it rather than piling up.
  await typeAndSettle('piano lesson');
  await clearBox();
  assert.deepEqual(await chips(), ['piano lesson', 'jazz'], 'a longer version of the newest replaces it (' + JSON.stringify(await chips()) + ')');

  // Pressing a chip still re-runs it, moves it to the front, and does not duplicate it.
  await p.evaluate(() => { const bs = [...document.querySelectorAll('#rsChips .chip')]; const b = bs.find((x) => x.textContent.trim() === 'jazz'); if (b) b.click(); });
  await p.waitForTimeout(700);
  assert.equal(await p.evaluate(() => document.getElementById('libSearch').value), 'jazz', 'the chip runs its own search');
  assert.match(await p.evaluate(() => document.getElementById('libSearchMsg').textContent.trim()), /Showing 1 of 2 (?:matching rows|videos)\.? · Favourites 1/, 'and the search really applies (' + await p.evaluate(() => document.getElementById('libSearchMsg').textContent.trim()) + ')');
  await clearBox();
  assert.deepEqual(await chips(), ['jazz', 'piano lesson'], 'pressing it moves it to the front without duplicating (' + JSON.stringify(await chips()) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS recent searches keep the search you made, not its prefixes');
});
