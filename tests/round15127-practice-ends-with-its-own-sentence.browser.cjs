// GUARD-BUDGET: 90 s - two boots, one practice run and one review run; measured on this box 2026-12-28
// Round 15127 (lane w17): practice ends with its own sentence.
//
// Measured on main: a practice run changes no due dates, so after the last card the desk said nothing but "2 due now",
// which reads as work still owed. Practice now ends with "Practice done - your schedule is unchanged." and the due line
// stays the count; a review still ends with "Review complete".
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const bootWith = async (n) => {
    const now = Date.now();
    const cards = [];
    for (let i = 0; i < n; i++) cards.push({ key: 'k' + i, q: 'Q ' + i, a: 'A ' + i, video: '', title: '', t: 0, due: now - 2000 - i, step: 0 });
    await p.evaluate((cards) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [], hist: [] }));
      localStorage.setItem('vp-recall.v1', JSON.stringify(cards));
    }, cards);
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
    await p.waitForTimeout(400);
  };
  const snap = () => p.evaluate(() => ({
    due: (document.getElementById('rvDue261') || {}).textContent || '',
    q: (document.getElementById('rvQ261') || {}).textContent || '',
    stageShown: (() => { const st = document.getElementById('rvStage261'); return st ? !st.hidden && st.getClientRects().length > 0 : false; })(),
    store: JSON.parse(localStorage.getItem('vp-recall.v1') || '[]').map(x => ({ due: x.due, step: x.step })),
    now: Date.now(),
  }));
  const rateAll = () => p.evaluate(() => {
    const rv = document.getElementById('rvReveal261'), good = document.getElementById('rvGood261');
    let n = 0;
    for (let i = 0; i < 20; i++) { if (document.getElementById('rvStage261').hidden || (document.getElementById('rvProgress261') || {}).textContent === '') break; rv.click(); good.click(); n++; }
    return n;
  });

  await bootWith(2);
  const before = await snap();
  await p.evaluate(() => { document.getElementById('rvAll261').click(); });
  await p.waitForTimeout(400);
  const rated = await rateAll();
  await p.waitForTimeout(500);
  const practice = await snap();
  console.log('practice: rated ' + rated + ' ' + JSON.stringify({ due: practice.due, q: practice.q, stageShown: practice.stageShown }));
  assert.equal(rated, 2, 'the practice run did not rate both cards');
  assert.ok(/Practice done - your schedule is unchanged\./.test(practice.q), 'practice does not end with its own sentence: ' + JSON.stringify(practice.q));
  assert.equal(practice.stageShown, true, 'the sentence is not on screen at the end of the practice run');
  assert.ok(/2 due now/.test(practice.due), 'the due count stopped naming the cards that are still due: ' + JSON.stringify(practice.due));
  const stillDue = practice.store.filter(x => x.due <= practice.now).length;
  assert.equal(stillDue, 2, 'practice changed a due date: ' + JSON.stringify(practice.store));

  await bootWith(2);
  await p.evaluate(() => { document.getElementById('rvStart261').click(); });
  await p.waitForTimeout(400);
  const rated2 = await rateAll();
  await p.waitForTimeout(500);
  const review = await snap();
  console.log('review: rated ' + rated2 + ' ' + JSON.stringify({ due: review.due, q: review.q, stageShown: review.stageShown }));
  assert.equal(rated2, 2, 'the review did not rate both cards');
  assert.ok(/Review complete/.test(review.due), 'a finished review no longer says Review complete: ' + JSON.stringify(review.due));
  assert.ok(!/Practice done/.test(review.q), 'a finished review shows the practice sentence: ' + JSON.stringify(review.q));
  console.log('PASS: practice ends with its own sentence, the count stays, and a review still says Review complete.');
});
