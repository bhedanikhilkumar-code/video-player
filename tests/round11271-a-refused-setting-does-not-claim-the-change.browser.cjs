// Round 11271: "Sort by plays" flipped its own state, saved the setting, and told the person the order had changed -
// without looking at what the save returned. With the settings write refused, the toggle stayed on, the toast claimed a
// new order, and the next load put it back: a change the app said it made and did not.
// Counted first: of 183 pressed-state controls, 90 attempt a settings write, and exactly one flips its state and says
// nothing when that write is refused - this one. So this is one control, not a family, and it is fixed on its own.
// Observable: with the settings write refused, the toggle stays where it was and the line says the save failed.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  await boot();
  await p.waitForTimeout(900);
  const state = () => p.evaluate(() => {
    const b = document.getElementById('statsPlaysBtn');
    return { pressed: b ? b.getAttribute('aria-pressed') : null, txt: b ? b.textContent.trim() : null,
      toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
      stored: (JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}') || {}).statsSortPlays };
  });
  const before = await state();
  assert.equal(before.pressed, 'false', 'the toggle starts off: ' + before.pressed);
  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    window.__realSet11271 = real;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-prefs.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
      return real.call(this, k, v);
    };
    const t = document.getElementById('vpToast'); if (t) t.textContent = '';
  });
  await p.evaluate(() => document.getElementById('statsPlaysBtn').click());
  await p.waitForTimeout(1500);
  const after = await state();
  assert.equal(after.pressed, 'false', 'the toggle stays where it was when the save is refused: ' + after.pressed);
  assert.notEqual(after.stored, true, 'and nothing claims the setting was stored: ' + after.stored);
  assert.doesNotMatch(after.toast, /now ordered by play count/, 'and it does not claim a new order: ' + after.toast);
  assert.match(after.toast, /Could not save/, 'and says the save failed: ' + after.toast);
  // the same press on a page that can save still works and still says so - a fresh load, so nothing from the refused
  // press is left in the way
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2000);
  const fresh = await state();
  assert.equal(fresh.pressed, 'false', 'the reloaded page starts off: ' + fresh.pressed);
  await p.evaluate(() => document.getElementById('statsPlaysBtn').click());
  await p.waitForTimeout(900);
  const ok = await state();
  assert.equal(ok.pressed, 'true', 'a press that lands still flips the toggle: ' + ok.pressed);
  assert.match(ok.toast, /now ordered by play count/, 'and still says the order changed: ' + ok.toast);
  assert.deepEqual(errors, []);
  console.log('PASS a refused setting does not claim the change');
}).catch(error => { console.error(error); process.exitCode = 1; });
