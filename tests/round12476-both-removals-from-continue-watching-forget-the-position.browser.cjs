// Round 12476: two controls take a video out of Continue watching - the row's Remove and the card's Remove for picked
// rows - and both cleared the row's saved second while leaving the saved position itself alone. So the list stopped
// offering the video and the card, and the next open, still did: the position was never really forgotten. Observable: the
// record goes with the row, the undo puts it back, and a refused removal is named with the card left where the record is.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = () => p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const now = Date.now();
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [{ id: 'aaaaaaaaaa1', title: 'Row one', ts: now - 60000, t: 120, dur: 600 }], later: [] }));
    localStorage.setItem('vp-resume.v1', JSON.stringify({ id: 'aaaaaaaaaa1', t: 120, title: 'Row one' }));
  });
  const state = () => p.evaluate(() => ({
    rec: localStorage.getItem('vp-resume.v1'),
    hidden: (document.getElementById('resumeBox') || {}).hidden,
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim()
  }));
  const rowRemove = () => p.evaluate(() => {
    const li = Array.from(document.querySelectorAll('#continueList li'))[0];
    const b = li && Array.from(li.querySelectorAll('button')).filter(function (x) { return /Remove/.test(x.textContent || ''); })[0];
    if (b) b.click();
  });

  await seed();
  await boot();
  await p.waitForTimeout(1400);
  assert.equal((await state()).hidden, false, 'the Continue card is on screen to begin with');
  await rowRemove();
  await p.waitForTimeout(800);
  let s = await state();
  assert.equal(s.rec, null, 'removing the row forgets the saved position too: ' + String(s.rec));
  assert.equal(s.hidden, true, 'and the card goes with it: ' + String(s.hidden));

  await p.evaluate(() => { const u = document.querySelector('#vpToast .vp-undo'); if (u) u.click(); });
  await p.waitForTimeout(700);
  s = await state();
  assert.ok(s.rec && JSON.parse(s.rec).t === 120, 'the undo puts the saved position back: ' + String(s.rec));

  await seed();
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1400);
  await p.evaluate(() => {
    const real = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (k) { if (String(k) === 'vp-resume.v1') { const e = new Error('SecurityError'); e.name = 'SecurityError'; throw e; } return real.call(this, k); };
  });
  await rowRemove();
  await p.waitForTimeout(800);
  s = await state();
  assert.ok(s.rec, 'the device really refused the removal: ' + String(s.rec));
  assert.match(s.toast, /Could not remove the Continue card/, 'the refused card removal is named: ' + s.toast.slice(0, 180));
  assert.equal(s.hidden, false, 'and the card stays where the record still is: ' + String(s.hidden));

  await seed();
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1400);
  await p.evaluate(() => { const b = document.getElementById('contManyBtn333'); if (b) b.click(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const li = Array.from(document.querySelectorAll('#continueList li'))[0]; const open = li && li.querySelector('.lib-open'); if (open) open.click(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const b = document.getElementById('contManyRm333'); if (b) b.click(); });
  await p.waitForTimeout(800);
  s = await state();
  assert.equal(s.rec, null, 'the card\'s Remove for picked rows forgets the saved position too: ' + String(s.rec));

  assert.deepEqual(errors, []);
  console.log('PASS both ways of removing a video from Continue watching forget the saved position, and a refusal is named');
}).catch(error => { console.error(error); process.exitCode = 1; });
