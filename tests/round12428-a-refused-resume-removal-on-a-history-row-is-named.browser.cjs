// Round 12428: removing a history row drops the saved position when that row is the one it points at, but the removal
// was never read back and the Continue card was hidden on the strength of it. With the device refusing the removal the
// row went, the note said "Removed from history.", the card stayed on screen still offering the video the person had just
// deleted, and nothing said why. Observable: the card's removal is named in the note, and the card stays where the record
// still is.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = () => p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [{ id: 'aaaaaaaaaa1', title: 'Row one', ts: Date.now() - 60000, t: 120, dur: 600 }], later: [] }));
    localStorage.setItem('vp-resume.v1', JSON.stringify({ id: 'aaaaaaaaaa1', t: 120, title: 'Row one' }));
  });
  const removeRow = () => p.evaluate(() => { const b = Array.from(document.querySelectorAll('#histList button')).filter(function (x) { return /Remove/.test(x.textContent || ''); })[0]; if (b) b.click(); });
  const state = () => p.evaluate(() => ({
    rec: localStorage.getItem('vp-resume.v1'),
    hidden: (document.getElementById('resumeBox') || {}).hidden,
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim()
  }));

  await seed();
  await boot();
  await p.waitForTimeout(1200);
  await removeRow();
  await p.waitForTimeout(800);
  let s = await state();
  assert.equal(s.rec, null, 'the saved position goes with the row it points at: ' + String(s.rec));
  assert.equal(s.hidden, true, 'and the card goes with it: ' + String(s.hidden));
  assert.ok(!/Could not remove the Continue card/.test(s.toast), 'nothing is named when nothing was refused: ' + s.toast.slice(0, 140));

  await seed();
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1300);
  const boxBefore = await p.evaluate(() => (document.getElementById('resumeBox') || {}).hidden);
  await p.evaluate(() => {
    const real = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (k) { if (String(k) === 'vp-resume.v1') { const e = new Error('SecurityError'); e.name = 'SecurityError'; throw e; } return real.call(this, k); };
  });
  await removeRow();
  await p.waitForTimeout(800);
  s = await state();
  assert.equal(boxBefore, false, 'the Continue card was on screen before the row was removed');
  assert.ok(s.rec, 'the device really refused the removal: ' + String(s.rec));
  assert.match(s.toast, /Could not remove the Continue card/, 'the refused card removal is named instead of only "Removed from history.": ' + s.toast.slice(0, 180));
  assert.equal(s.hidden, false, 'the card stays where the record still is: ' + String(s.hidden));

  assert.deepEqual(errors, []);
  console.log('PASS a history row\'s Remove drops the saved position, and a refused one names the card it could not remove');
}).catch(error => { console.error(error); process.exitCode = 1; });
