// The Continue watching card rebuilds itself from a dozen places - its own sort chip, the Pick
// many toggle, the finished-at choice, the history trims - and every rebuild put all the rows
// back on screen while the search box still counted "Continue watching 1". Tapping Sort in the
// middle of a search showed the videos the search had filtered out, and the count line went on
// claiming one match. The rebuilt rows now take the search's verdict as they are built.
// Round 5627.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs, watched) => ({ id, title: t, ts: now - secs * 1000, dur: secs, t: watched });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [],
      later: [], favs: [],
      hist: [mk('aaaaaaaaaa1', 'Alpha morning talk', 600, 120), mk('bbbbbbbbb01', 'Bravo cooking', 900, 300),
             mk('cccccccccc1', 'Charlie guitar', 300, 60), mk('dddddddddd1', 'Delta garden', 1200, 200)]
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(500);

  const rows = () => p.evaluate(() => {
    const ul = document.getElementById('continueList');
    if (!ul) return null;
    return [...ul.children].filter(li => li.style.display !== 'none')
      .map(li => (li.querySelector('.lib-open > span > span') || li).textContent.trim().slice(0, 24));
  });
  const msg = () => p.evaluate(() => document.getElementById('libSearchMsg').textContent.trim());
  const sortTxt = () => p.evaluate(() => (document.getElementById('contSortBtn') || {}).textContent || '');

  assert.deepEqual(await rows(), ['Alpha morning talk', 'Bravo cooking', 'Charlie guitar', 'Delta garden'],
    'the card starts with all four half-watched videos (' + JSON.stringify(await rows()) + ')');

  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(500);
  assert.deepEqual(await rows(), ['Alpha morning talk'], 'the search narrows the card to its match (' + JSON.stringify(await rows()) + ')');
  assert.match(await msg(), /Continue watching 1/, 'and the count says one (' + await msg() + ')');

  // One tap on the card's sort chip used to rebuild the rows and drop the search.
  await p.locator('#contSortBtn').click();
  await p.waitForTimeout(600);
  assert.equal(await sortTxt(), 'Sort: Almost done', 'the tap did change the order (' + await sortTxt() + ')');
  assert.deepEqual(await rows(), ['Alpha morning talk'],
    'the search still holds the card to its match after the sort (' + JSON.stringify(await rows()) + ')');
  assert.match(await msg(), /Continue watching 1/, 'and the count still says one (' + await msg() + ')');
  assert.match(await msg(), /Showing 2 of 8 matching rows/, 'with the overall count unchanged (' + await msg() + ')');

  const marks = await p.evaluate(() => {
    const li = [...document.querySelectorAll('#continueList li')].find(x => x.style.display !== 'none');
    const m = li && li.querySelector('.lshl5558');
    return m ? m.textContent : null;
  });
  assert.equal(marks, 'Alpha', 'the matched run is still marked after the sort (' + marks + ')');

  // The sort itself is live: with a word every row matches, the order follows the chip.
  await p.fill('#libSearch', 'a');
  await p.waitForTimeout(500);
  assert.equal((await rows()).length, 4, 'a word all four match shows all four (' + JSON.stringify(await rows()) + ')');
  assert.equal((await rows())[0], 'Bravo cooking', 'in the Almost done order the chip chose (' + JSON.stringify(await rows()) + ')');
  await p.locator('#contSortBtn').click();
  await p.waitForTimeout(600);
  assert.equal(await sortTxt(), 'Sort: Just started', 'the chip moves on (' + await sortTxt() + ')');
  assert.deepEqual(await rows(), ['Delta garden', 'Alpha morning talk', 'Charlie guitar', 'Bravo cooking'],
    'and the rows take the new order (' + JSON.stringify(await rows()) + ')');

  // Pick many is the other chip that rebuilds the card by hand.
  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(500);
  const picked = await p.evaluate(() => {
    const b = [...document.querySelectorAll('#continueWrap button')].find(x => /Pick many/.test(x.textContent));
    if (!b) return 'missing';
    b.click();
    return b.textContent;
  });
  assert.notEqual(picked, 'missing', 'the Pick many chip is on the card');
  await p.waitForTimeout(500);
  assert.deepEqual(await rows(), ['Alpha morning talk'], 'turning Pick many on keeps the search in force (' + JSON.stringify(await rows()) + ')');
  assert.match(await msg(), /Continue watching 1/, 'and the count still says one (' + await msg() + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the Continue watching card keeps the search when it sorts or switches to Pick many');
});
