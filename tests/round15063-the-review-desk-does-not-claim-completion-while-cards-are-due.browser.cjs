// GUARD-BUDGET: 90 s - two boots, one rating fifty cards and one rating two; measured on this box 2026-12-27
// Round 15063 (lane w17): the review desk does not say the review is complete while cards are still due.
//
// Measured on main: fifty-five cards due. "Review due cards" took fifty of them ("Card 1 of 50"), and after rating all
// fifty the desk read "Review complete" while five cards were still due - the biggest claim the card can make, and false.
// The desk now says that only when nothing is left due; otherwise it goes back to counting what is still due.
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const bootWith = async (n) => {
    const now = Date.now();
    const cards = [];
    for (let i = 0; i < n; i++) cards.push({ key: 'k' + i, q: 'Q ' + i, a: 'A ' + i, video: '', title: '', t: 0, due: now - 1000 - i, step: 0 });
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
    prog: (document.getElementById('rvProgress261') || {}).textContent || '',
    hidden: (document.getElementById('rvStage261') || {}).hidden,
    storeDue: JSON.parse(localStorage.getItem('vp-recall.v1') || '[]').filter(x => x.due <= Date.now()).length,
  }));
  const rateAll = () => p.evaluate(() => {
    const rv = document.getElementById('rvReveal261'), good = document.getElementById('rvGood261');
    let n = 0;
    for (let i = 0; i < 300; i++) { if (document.getElementById('rvStage261').hidden) break; rv.click(); good.click(); n++; }
    return n;
  });

  await bootWith(55);
  const before = await snap();
  assert.ok(/55 due now/.test(before.due), 'the desk did not count the fifty-five due cards: ' + JSON.stringify(before.due));
  await p.evaluate(() => { document.getElementById('rvStart261').click(); });
  await p.waitForTimeout(400);
  const started = await snap();
  assert.ok(/Card 1 of 50/.test(started.prog), 'the review did not take its fifty-card session: ' + JSON.stringify(started.prog));
  const rated = await rateAll();
  await p.waitForTimeout(500);
  const after = await snap();
  console.log('fifty-five due, rated ' + rated + ': ' + JSON.stringify(after));
  assert.equal(rated, 50, 'the session rated ' + rated + ' cards, not the fifty it promised');
  assert.equal(after.storeDue, 5, 'the store does not still hold five due cards: ' + JSON.stringify(after.storeDue));
  assert.ok(!/Review complete/.test(after.due), 'the desk says the review is complete while five cards are still due: ' + JSON.stringify(after.due));
  assert.ok(/5 due now/.test(after.due), 'the desk does not go back to counting the cards still due: ' + JSON.stringify(after.due));

  await bootWith(2);
  await p.evaluate(() => { document.getElementById('rvStart261').click(); });
  await p.waitForTimeout(400);
  const two = await rateAll();
  await p.waitForTimeout(500);
  const done = await snap();
  console.log('two due, rated ' + two + ': ' + JSON.stringify(done));
  assert.equal(done.storeDue, 0, 'the store still holds a due card after rating both: ' + JSON.stringify(done.storeDue));
  assert.ok(/Review complete/.test(done.due), 'the desk does not say the review is complete when nothing is left: ' + JSON.stringify(done.due));
  console.log('PASS: the desk says Review complete only when nothing is due, and counts the rest otherwise.');
});
