// Round 8986: an empty length range in Watch later said "No saved videos in this length range. The app
// learns each length once you play a video - Length: All brings everything back." When every saved row
// already carries its length, playing a video again changes nothing about the range - the range is what
// emptied the list, and the line named a cause that would leave the screen as it was. That is the test
// round 8435 used for the length sort on these same cards. Favourites and history already say the range
// and nothing else; Watch later follows them when the lengths are known, and keeps the learning sentence
// for the case it was written for: a saved row whose length is still unknown.
const assert = require('node:assert/strict');

const RANGE = 'Nothing here is in this length range - turn the length filter off to see the full list.';
const LEARNS = 'No saved videos in this length range. The app learns each length once you play a video - Length: All brings everything back.';
const mk = (k, t, d) => {
  const r = { id: ('l' + String(k).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: t, ts: Date.now() - k * 60000 };
  if (d) r.dur = d;
  return r;
};

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const boot = async (later) => {
    await p.evaluate((rows) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], hist: [], favs: [], later: rows }));
    }, later);
    await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
  };
  const state = () => p.evaluate(() => {
    const ul = document.getElementById('laterList');
    const rows = [...ul.querySelectorAll('li.lib-item')].filter((li) => li.getBoundingClientRect().height > 0).length;
    const card = [...ul.querySelectorAll('.lib-empty')].filter((e) => !e.querySelector('button')).map((e) => (e.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
    const chip = document.getElementById('laterLenBtn');
    return { rows: rows, card: card, chip: chip ? (chip.textContent || '').trim() : '' };
  });
  const clickLen = async () => { await p.evaluate(() => { const b = document.getElementById('laterLenBtn'); if (b) b.click(); }); await p.waitForTimeout(800); };

  // 1. Every length known: the empty range names the range.
  await boot([mk(1, 'alpha ten', 600), mk(2, 'bravo ten', 600)]);
  let s = await state();
  assert.equal(s.rows, 2, 'known lengths: two rows (' + s.rows + ')');
  await clickLen();
  s = await state();
  assert.equal(s.chip, 'Length: under 10 min', 'known lengths: the chip is on the first range (' + s.chip + ')');
  assert.equal(s.rows, 0, 'known lengths: nothing is under ten minutes (' + s.rows + ')');
  assert.deepEqual(s.card, [RANGE], 'known lengths: the card names the range, not the learning (' + JSON.stringify(s.card) + ')');

  // 2. The middle range holds them again, so the card is silent.
  await clickLen();
  s = await state();
  assert.equal(s.rows, 2, 'the ten-to-thirty range holds both rows (' + s.rows + ')');
  assert.deepEqual(s.card, [], 'and the card has nothing to say (' + JSON.stringify(s.card) + ')');

  // 3. The last range is empty too, and says the same true thing.
  await clickLen();
  s = await state();
  assert.equal(s.rows, 0, 'nothing is over thirty minutes (' + s.rows + ')');
  assert.deepEqual(s.card, [RANGE], 'the last range names the range too (' + JSON.stringify(s.card) + ')');

  // 4. A row whose length is still unknown keeps the learning sentence - there, playing it again is
  //    exactly what would put it in a range.
  await boot([mk(1, 'alpha unknown'), mk(2, 'bravo unknown')]);
  await clickLen();
  s = await state();
  assert.equal(s.rows, 0, 'unknown lengths: nothing can be placed in a range (' + s.rows + ')');
  assert.deepEqual(s.card, [LEARNS], 'unknown lengths: the card keeps the learning sentence (' + JSON.stringify(s.card) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS an empty length range in Watch later names the range when the lengths are known, and the learning when they are not');
}).catch((e) => { console.error(e); process.exitCode = 1; });
