// Round 12448: every history undo put the saved position back and left the Continue card hidden until the next open -
// the person pressed Undo, the record came back, and the card they had been looking at did not. Restoring the data is not
// restoring the person's state. Observable: after an undo the card is back with the record, and its X still works on the
// re-shown card (a card re-shown with a dead X would be worse than one that stayed hidden).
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
  const state = () => p.evaluate(() => ({
    rec: localStorage.getItem('vp-resume.v1'),
    hidden: (document.getElementById('resumeBox') || {}).hidden,
    text: ((document.getElementById('resumeText') || {}).textContent || '').slice(0, 60)
  }));
  const undo = () => p.evaluate(() => { const u = document.querySelector('#vpToast .vp-undo'); if (u) u.click(); });

  await seed();
  await boot();
  await p.waitForTimeout(1300);
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#histList button')).filter(function (x) { return /Remove/.test(x.textContent || ''); })[0]; if (b) b.click(); });
  await p.waitForTimeout(700);
  let s = await state();
  assert.equal(s.hidden, true, 'the removal hid the card');
  await undo();
  await p.waitForTimeout(700);
  s = await state();
  assert.ok(s.rec && JSON.parse(s.rec).t === 120, 'the undo put the saved position back: ' + String(s.rec));
  assert.equal(s.hidden, false, 'and the card is back with it, instead of waiting for the next open');
  assert.match(s.text, /Row one/, 'the card names the video it got back: ' + s.text);

  await p.evaluate(() => { const x = document.getElementById('resumeX'); if (x) x.click(); });
  await p.waitForTimeout(700);
  s = await state();
  assert.equal(s.hidden, true, 'the X on the re-shown card still dismisses it');
  assert.equal(s.rec, null, 'and still removes the record it is offering: ' + String(s.rec));

  await seed();
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1300);
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#histList button')).filter(function (x) { return /Clear this day/.test(x.textContent || ''); })[0]; if (b) b.click(); });
  await p.waitForTimeout(700);
  s = await state();
  assert.equal(s.hidden, true, 'clearing the day hid the card');
  await undo();
  await p.waitForTimeout(700);
  s = await state();
  assert.equal(s.hidden, false, 'the day\'s undo brings the card back too, not just the record: ' + String(s.hidden));

  assert.deepEqual(errors, []);
  console.log('PASS a history undo brings the Continue card back with the record, and the X on the re-shown card works');
}).catch(error => { console.error(error); process.exitCode = 1; });
