// Round 12444: "Mark watched up to here" marks a run of rows watched and zeroes their saved seconds, but the saved
// position was left behind when it pointed at one of those rows - so the note said "Marked 2 videos as watched up to this
// row" while the Continue card still offered Row one at 2:00, the very second the mark had just set to zero. Observable:
// the record goes with the rows, the undo puts it back, and a refused removal is named with the card left where the
// record still is.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = () => p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const now = Date.now();
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [{ id: 'aaaaaaaaaa1', title: 'Row one', ts: now - 60000, t: 120, dur: 600 }, { id: 'bbbbbbbbbb2', title: 'Row two', ts: now - 120000, t: 60, dur: 300 }], later: [] }));
    localStorage.setItem('vp-resume.v1', JSON.stringify({ id: 'aaaaaaaaaa1', t: 120, title: 'Row one' }));
  });
  const markUpTo = () => p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#histList button')).filter(function (x) { return (x.getAttribute('aria-label') || '').indexOf('Mark watched up to here') >= 0; }).pop();
    if (b) b.click();
  });
  const state = () => p.evaluate(() => ({
    rec: localStorage.getItem('vp-resume.v1'),
    hidden: (document.getElementById('resumeBox') || {}).hidden,
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim()
  }));

  await seed();
  await boot();
  await p.waitForTimeout(1300);
  await markUpTo();
  await p.waitForTimeout(800);
  let s = await state();
  assert.equal(s.rec, null, 'the saved position goes with the rows the mark took: ' + String(s.rec));
  assert.equal(s.hidden, true, 'and the card goes with it, instead of offering the second the mark just zeroed: ' + String(s.hidden));

  await p.evaluate(() => { const u = document.querySelector('#vpToast .vp-undo'); if (u) u.click(); });
  // Round 17131 (w11): the undo's result was read after a fixed 700 ms sleep, so a loaded box could read it before the
  // app had put the record back. The read waits for the app's own store to hold the position again, 8 s ceiling.
  await p.waitForFunction(() => { const r = localStorage.getItem('vp-resume.v1'); try { return !!r && JSON.parse(r).t === 120; } catch (e) { return false; } }, null, { timeout: 8000 });
  s = await state();
  assert.ok(s.rec && JSON.parse(s.rec).t === 120, 'the undo puts the saved position back with the rows: ' + String(s.rec));

  await seed();
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1300);
  const boxBefore = await p.evaluate(() => (document.getElementById('resumeBox') || {}).hidden);
  await p.evaluate(() => {
    const real = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (k) { if (String(k) === 'vp-resume.v1') { const e = new Error('SecurityError'); e.name = 'SecurityError'; throw e; } return real.call(this, k); };
  });
  await markUpTo();
  await p.waitForTimeout(800);
  s = await state();
  assert.equal(boxBefore, false, 'the Continue card was on screen before the mark');
  assert.ok(s.rec, 'the device really refused the removal: ' + String(s.rec));
  assert.match(s.toast, /Could not remove the Continue card/, 'the refused card removal is named instead of only the mark: ' + s.toast.slice(0, 180));
  assert.equal(s.hidden, false, 'the card stays where the record still is: ' + String(s.hidden));

  assert.deepEqual(errors, []);
  console.log('PASS marking watched up to a row takes its saved position, the undo brings it back, and a refusal is named');
}).catch(error => { console.error(error); process.exitCode = 1; });
