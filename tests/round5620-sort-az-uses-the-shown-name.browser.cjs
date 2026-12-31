// A-Z sorting read the saved YouTube title, but every row shows your own name for the video
// when you have renamed it. So a list sorted A to Z could read Zulu, Alpha - the order was
// right for words that were not on screen. The sort now orders by the name the row shows,
// like the rows themselves do. Round 5620.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - secs * 1000, dur: secs });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [mk('cccccccccc1', 'Zebra queue', 10), mk('dddddddddd1', 'Apple queue', 20)],
      later: [], hist: [],
      favs: [mk('bbbbbbbbb01', 'Apple lesson', 40), mk('aaaaaaaaaa1', 'Zebra lesson', 30)]
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({
      lang: 'en', langPick360: true, lowFxHinted: true,
      customNames480: { 'aaaaaaaaaa1': 'Alpha notes', 'bbbbbbbbb01': 'Zulu notes', 'cccccccccc1': 'Aardvark queue', 'dddddddddd1': 'Zebra queue two' }
    }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(300);

  const favNames = () => p.evaluate(() => [...document.querySelectorAll('#favList > li')]
    .filter(li => li.style.display !== 'none' && !li.querySelector('.lib-empty'))
    .map(li => (li.querySelector('.lib-open span span') || {}).textContent));
  const queueIds = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map(x => x.id));

  assert.deepEqual(await favNames(), ['Zulu notes', 'Alpha notes'], 'the rows show your names, in the order they were saved');
  assert.deepEqual(await queueIds(), ['cccccccccc1', 'dddddddddd1'], 'the queue starts in saved order');

  // Favourites A-Z view sort: Alpha notes comes before Zulu notes, whatever the titles say.
  await p.click('#favSortBtn');
  await p.waitForTimeout(400);
  assert.deepEqual(await favNames(), ['Alpha notes', 'Zulu notes'], 'A to Z orders by the names the rows show (' + (await favNames()).join(' | ') + ')');
  if (process.env.VP_SORT_NAME_SHOT) await p.locator('#favList').screenshot({ path: process.env.VP_SORT_NAME_SHOT });

  // Queue A-Z sort: Aardvark queue comes before Zebra queue two.
  await p.click('#sortAzQueueBtn');
  await p.waitForTimeout(400);
  assert.deepEqual(await queueIds(), ['cccccccccc1', 'dddddddddd1'], 'the queue A to Z orders by the names the rows show (' + (await queueIds()).join(',') + ')');

  assert.deepEqual(errors, []);
  console.log('PASS A-Z sorting follows the names the rows show');
});
