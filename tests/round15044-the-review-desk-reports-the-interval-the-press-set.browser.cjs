// GUARD-BUDGET: 70 s - one boot, two cards rated through the desk's own controls; measured on this box 2026-12-27
// Round 15044 (lane w17): the review desk reports the interval the press set.
//
// Measured on main: two cards due now, k1 step 0 and k2 step 2 (days=[1,3,7,14,30,60,60]). Rating the second card
// "Remembered" set its due date 7 days out and stepped it to 3, and the desk then read "Next review in 14 days" beside
// "Review complete" - the interval of the card's next step, not the one the press had just set. The line now reports the
// interval the press set, until the next reveal or the next review.
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const cards = (now) => ([
    { key: 'k1', q: 'Q one', a: 'A one', video: '', title: '', t: 0, due: now - 2000, step: 0 },
    { key: 'k2', q: 'Q two', a: 'A two', video: '', title: '', t: 0, due: now - 1000, step: 2 },
  ]);
  const now = Date.now();
  await p.evaluate((cards) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [], hist: [] }));
    localStorage.setItem('vp-recall.v1', JSON.stringify(cards));
  }, cards(now));
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
  await p.waitForTimeout(500);
  const snap = () => p.evaluate(() => ({
    due: (document.getElementById('rvDue261') || {}).textContent || '',
    sched: (document.getElementById('rvSchedule261') || {}).textContent || '',
    prog: (document.getElementById('rvProgress261') || {}).textContent || '',
    q: (document.getElementById('rvQ261') || {}).textContent || '',
    store: JSON.parse(localStorage.getItem('vp-recall.v1') || '[]').map(x => ({ key: x.key, due: x.due, step: x.step })),
    now: Date.now(),
  }));
  const press = async (id) => { await p.evaluate((id) => { document.getElementById(id).click(); }, id); await p.waitForTimeout(600); };

  const first = await snap();
  assert.ok(/2 due now/.test(first.due), 'the desk did not count the two due cards: ' + JSON.stringify(first.due));
  await press('rvStart261');
  const started = await snap();
  assert.ok(/Card 1 of 2/.test(started.prog), 'the review did not start on the first card: ' + JSON.stringify(started.prog));
  assert.ok(/Next review in 1 day/.test(started.sched), 'an unrated card at step 0 does not read its own interval: ' + JSON.stringify(started.sched));
  await press('rvReveal261');
  await press('rvAgain261');
  const second = await snap();
  const k1 = second.store.find(x => x.key === 'k1');
  assert.ok(k1 && Math.abs((k1.due - second.now) - 600000) < 120000, '"Again in 10 minutes" did not set a 10-minute due date: ' + JSON.stringify(k1));
  assert.equal(k1.step, 0, '"Again in 10 minutes" did not reset the step: ' + JSON.stringify(k1));
  assert.ok(/Card 2 of 2/.test(second.prog), 'the review did not move to the second card: ' + JSON.stringify(second.prog));

  await press('rvReveal261');
  await press('rvGood261');
  const last = await snap();
  const k2 = last.store.find(x => x.key === 'k2');
  const daysOut = k2 ? (k2.due - last.now) / 86400000 : NaN;
  console.log('last card: ' + JSON.stringify({ sched: last.sched, due: last.due, prog: last.prog, k2: k2 && { daysOut: Math.round(daysOut * 100) / 100, step: k2.step } }));
  assert.ok(k2 && Math.abs(daysOut - 7) < 0.1, '"Remembered" on a step-2 card did not set a 7-day due date: ' + JSON.stringify(k2));
  assert.equal(k2.step, 3, '"Remembered" did not step the card from 2 to 3: ' + JSON.stringify(k2));
  assert.ok(!/14 days/.test(last.sched), 'the desk says the card comes back in 14 days when the press set 7: ' + JSON.stringify(last.sched));
  assert.ok(last.sched === '' || /Next review in 7 days/.test(last.sched), 'the desk does not report the interval the press set: ' + JSON.stringify(last.sched));
  console.log('PASS: the desk reports the interval the press set, not the card\'s next step.');
});
