// Round 12461: the Continue card's Start over cleared the saved position and played from 0:00, but the history row for
// that same video kept its saved second - so the list still read "Resume 2:00" and opening it from the row resumed at
// 2:00 again, which is exactly what Start over was asked to prevent. Observable: the row's saved second goes with the
// card's, the undo puts both back, and a refused write is named with the card left where the record still is.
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
  const cardStartOver = () => p.evaluate(() => { const b = document.getElementById('resumeStart456'); if (b) b.click(); });
  const state = () => p.evaluate(() => ({
    rec: localStorage.getItem('vp-resume.v1'),
    hist: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist,
    rowText: (Array.from(document.querySelectorAll('#histList li')).map(function (li) { return (li.textContent || '').replace(/\s+/g, ' ').trim(); }).filter(function (t) { return /Row one/.test(t); })[0] || '').slice(0, 40)
  }));

  await seed();
  await boot();
  await p.waitForTimeout(1300);
  assert.match((await state()).rowText, /Resume 2:00/, 'the row starts with a saved second: ' + (await state()).rowText);
  await cardStartOver();
  await p.waitForTimeout(900);
  let s = await state();
  assert.equal(s.rec, null, 'the card cleared the saved position: ' + String(s.rec));
  assert.equal(s.hist[0].t, 0, 'and the row it belongs to forgets it too, instead of resuming at 2:00 next time: ' + JSON.stringify(s.hist));
  assert.ok(!/Resume 2:00/.test(s.rowText), 'the row no longer advertises a saved second: ' + s.rowText);

  await p.evaluate(() => { const u = document.querySelector('#vpToast .vp-undo'); if (u) u.click(); });
  await p.waitForTimeout(700);
  s = await state();
  assert.ok(s.rec && JSON.parse(s.rec).t === 120, 'the undo puts the saved position back: ' + String(s.rec));
  assert.equal(s.hist[0].t, 120, 'and the row with it: ' + JSON.stringify(s.hist));

  await seed();
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1300);
  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (String(k) === 'vp-library.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return real.call(this, k, v); };
  });
  await cardStartOver();
  await p.waitForTimeout(900);
  s = await state();
  assert.match(s.rowText, /Resume 2:00/, 'a refused write leaves the row exactly as the store has it: ' + s.rowText);

  assert.deepEqual(errors, []);
  console.log('PASS the card\'s Start over clears the saved second in the row too, the undo restores both, and a refusal changes neither');
}).catch(error => { console.error(error); process.exitCode = 1; });
