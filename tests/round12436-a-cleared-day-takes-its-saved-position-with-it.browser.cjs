// Round 12436: "Clear this day" drops a whole day of history, and the saved position was left behind when it pointed
// at one of those rows - so the day was gone from the list, the note said "Day removed from history.", and the Continue
// card still offered a video the person had just cleared. The other history removals (Clear history, Clear today, a
// row's Remove) already take the record with the row they drop, and this one did not. Observable: the record goes with
// the day, the undo puts it back, and a refused removal is named with the card left where the record still is.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = () => p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const now = Date.now();
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [{ id: 'aaaaaaaaaa1', title: 'Row one', ts: now - 60000, t: 120, dur: 600 }, { id: 'bbbbbbbbbb2', title: 'Row two', ts: now - 90000, t: 30, dur: 300 }], later: [] }));
    localStorage.setItem('vp-resume.v1', JSON.stringify({ id: 'aaaaaaaaaa1', t: 120, title: 'Row one' }));
  });
  const clearDay = () => p.evaluate(() => { const b = Array.from(document.querySelectorAll('#histList button')).filter(function (x) { return /Clear this day/.test(x.textContent || ''); })[0]; if (b) b.click(); });
  const state = () => p.evaluate(() => ({
    rec: localStorage.getItem('vp-resume.v1'),
    hidden: (document.getElementById('resumeBox') || {}).hidden,
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim()
  }));

  await seed();
  await boot();
  await p.waitForTimeout(1300);
  await clearDay();
  await p.waitForTimeout(800);
  let s = await state();
  assert.equal(s.rec, null, 'the saved position goes with the day it was in: ' + String(s.rec));
  assert.equal(s.hidden, true, 'and the card goes with it: ' + String(s.hidden));

  await p.evaluate(() => { const u = document.querySelector('#vpToast .vp-undo'); if (u) u.click(); });
  await p.waitForTimeout(700);
  s = await state();
  assert.ok(s.rec && JSON.parse(s.rec).t === 120, 'the undo puts the saved position back with the day: ' + String(s.rec));

  await seed();
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1300);
  const boxBefore = await p.evaluate(() => (document.getElementById('resumeBox') || {}).hidden);
  await p.evaluate(() => {
    const real = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (k) { if (String(k) === 'vp-resume.v1') { const e = new Error('SecurityError'); e.name = 'SecurityError'; throw e; } return real.call(this, k); };
  });
  await clearDay();
  await p.waitForTimeout(800);
  s = await state();
  assert.equal(boxBefore, false, 'the Continue card was on screen before the day was cleared');
  assert.ok(s.rec, 'the device really refused the removal: ' + String(s.rec));
  assert.match(s.toast, /Could not remove the Continue card/, 'the refused card removal is named instead of only "Day removed from history.": ' + s.toast.slice(0, 180));
  assert.equal(s.hidden, false, 'the card stays where the record still is: ' + String(s.hidden));

  assert.deepEqual(errors, []);
  console.log('PASS clearing a day takes its saved position with it, the undo brings it back, and a refusal is named');
}).catch(error => { console.error(error); process.exitCode = 1; });
