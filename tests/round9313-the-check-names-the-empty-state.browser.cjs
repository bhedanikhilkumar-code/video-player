// Round 9313: the unavailable-video check names the empty state instead of printing a zero.
//
// With nothing saved, the card's line read "0 saved videos to check" - a zero where a state belongs, the same shape
// as the download queue's zero counts. The card already had the sentence for that state (Check now said it when it
// found nothing to check) and that sentence carries the next step, so the line the card paints when it opens uses the
// same one. One saved video still reads "1 saved video to check": the count is the news whenever there is one.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const STATE = 'Nothing saved to check yet - save a video first.';
  const openCard = async () => {
    await p.evaluate(() => { const s = document.querySelector('#deadCard summary'); if (s) s.click(); });
    await p.waitForTimeout(400);
  };
  const msg = () => p.evaluate(() => (document.getElementById('dvMsg') || {}).textContent || '');

  // Nothing saved: the state, not a zero.
  await boot();
  await openCard();
  const empty = await msg();
  assert.equal(empty, STATE, 'an empty card names the state: ' + empty);
  assert.doesNotMatch(empty, /^0 /, 'and never prints a zero: ' + empty);

  // Check now with nothing saved says the same thing, in the same words.
  await p.locator('#dvGo').click();
  await p.waitForTimeout(400);
  assert.equal(await msg(), STATE, 'Check now with nothing saved says the same: ' + await msg());

  // One saved video: the count is the news, in the singular.
  await p.evaluate(() => { localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [{ id: 'aaaaaaaaaaa', title: 'one' }], hist: [] })); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await openCard();
  assert.equal(await msg(), '1 saved video to check', 'one saved video reads as one: ' + await msg());

  console.log('PASS the unavailable-video check names the empty state and counts one video in the singular');
}).catch(error => { console.error(error); process.exitCode = 1; });
