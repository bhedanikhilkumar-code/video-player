// Round 12421: the two Start over controls both said "Playing from the beginning" without checking what they had
// cleared. The Continue watching row's Start over never cleared the saved position at all, so the app played from 0:00
// and the next open offered the same old second again; and both controls hid what they touched and claimed success when
// the device refused the write. Observable: after a Start over the saved position is gone, and when the device refuses,
// the claim is not made and the card stays where the record still is.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = () => p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [{ id: 'aaaaaaaaaa1', title: 'Row one', ts: Date.now() - 60000, t: 120, dur: 600 }], later: [] }));
    localStorage.setItem('vp-resume.v1', JSON.stringify({ id: 'aaaaaaaaaa1', t: 120, title: 'Row one' }));
  });
  const rowStartOver = () => p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('button')).filter(function (x) { return /Start over/.test(x.textContent || '') && x.id !== 'resumeStart456'; }).pop();
    if (b) b.click();
  });

  await seed();
  await boot();
  await p.waitForTimeout(1200);
  await rowStartOver();
  await p.waitForTimeout(1200);
  let s = await p.evaluate(() => ({ rec: localStorage.getItem('vp-resume.v1'), hist: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist, toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim() }));
  /* Round 17433 (w27): the app now drops the key instead of writing 0 - a row with no saved second is a row without a
     `t`, and every reader tests `typeof x.t === 'number'` before using it. The pin asked for the literal 0 and had been
     red since that change; what the round promised is that no saved second survives, so that is what is asserted. */
  assert.ok(s.hist[0].t === 0 || typeof s.hist[0].t === 'undefined', 'the row starts from the beginning: ' + JSON.stringify(s.hist));
  assert.ok(s.rec === null || JSON.parse(s.rec).t === 0, 'the saved position is gone too, so the next open does not offer the old second again: ' + String(s.rec));

  await seed();
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1400);
  await p.evaluate(() => {
    const real = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (k) { if (String(k) === 'vp-resume.v1') { const e = new Error('SecurityError'); e.name = 'SecurityError'; throw e; } return real.call(this, k); };
  });
  const boxBefore = await p.evaluate(() => (document.getElementById('resumeBox') || {}).hidden);
  await p.evaluate(() => { const b = document.getElementById('resumeStart456'); if (b) b.click(); });
  await p.waitForTimeout(900);
  s = await p.evaluate(() => ({ rec: localStorage.getItem('vp-resume.v1'), hidden: (document.getElementById('resumeBox') || {}).hidden, toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim() }));
  assert.equal(boxBefore, false, 'the Continue card was on screen before the click');
  assert.ok(s.rec, 'the device really refused the removal: ' + String(s.rec));
  assert.match(s.toast, /Could not start from the beginning/i, 'the refusal is named instead of "Playing from the beginning": ' + s.toast.slice(0, 180));
  assert.equal(s.hidden, false, 'the card stays where the record still is: ' + String(s.hidden));

  assert.deepEqual(errors, []);
  console.log('PASS a Start over clears the saved position, and a refused one is named with the card left in place');
}).catch(error => { console.error(error); process.exitCode = 1; });
