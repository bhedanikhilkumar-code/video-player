// Round 9444: both halves of Clear log told the person it worked whatever the device did. A refused clear emptied the card and
// said "Activity log cleared" while the store still held every row; a refused undo said "Activity log restored" over a store
// that was empty.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const rows = () => p.evaluate(() => document.querySelectorAll('#alList li').length);
  const stored = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-activity.v1') || '[]') || []).length);
  const seed = () => p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [], qcur: null }));
    localStorage.setItem('vp-activity.v1', JSON.stringify([
      { t: Date.now() - 60000, l: 'queue', k: 'a', x: ['A'], n: 1 },
      { t: Date.now() - 120000, l: 'later', k: 'a', x: ['B'], n: 1 }
    ]));
  });
  const boot2 = async () => { await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(800); };
  const openCard = () => p.evaluate(() => { const d = document.getElementById('activityCard'); if (d) { d.open = true; d.dispatchEvent(new Event('toggle')); } });
  const watchToast = () => p.evaluate(() => {
    window.__n9444 = [];
    window.__t9444 = setInterval(() => {
      const el = document.getElementById('vpToast');
      const t = el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '';
      if (t && window.__n9444[window.__n9444.length - 1] !== t) window.__n9444.push(t);
    }, 60);
  });
  const notes = () => p.evaluate(() => window.__n9444 || []);
  await boot();
  // A. the clear itself is refused
  await seed();
  await boot2();
  await openCard();
  await p.waitForTimeout(200);
  await watchToast();
  const a = await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-activity.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return real.call(this, k, v); };
    let threw = false;
    try { localStorage.setItem('vp-activity.v1', '[]'); } catch (e) { threw = true; }
    document.getElementById('alClear').click();
    Storage.prototype.setItem = real;
    return { threw: threw };
  });
  assert.equal(a.threw, true, 'the refusal is really in place before the clear');
  await p.waitForTimeout(500);
  assert.equal(await stored(), 2, 'the store still holds both rows');
  assert.equal(await rows(), 2, 'and the card still shows them, instead of an empty log the device never took: ' + await rows());
  const saidA = await notes();
  assert.ok(!saidA.some((t) => /Activity log cleared/.test(t)), 'the clear is not claimed: ' + JSON.stringify(saidA.slice(0, 4)));
  assert.ok(saidA.some((t) => /Device storage may be full|storage is full or blocked/.test(t)), 'and the storage note is said: ' + JSON.stringify(saidA.slice(0, 4)));
  // B. the clear lands, the undo is refused
  await seed();
  await boot2();
  await openCard();
  await p.waitForTimeout(200);
  await watchToast();
  const b = await p.evaluate(() => {
    document.getElementById('alClear').click();
    return true;
  });
  await p.waitForTimeout(400);
  assert.equal(await stored(), 0, 'the clear landed');
  const refused = await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-activity.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return real.call(this, k, v); };
    window.__restore9444 = () => { Storage.prototype.setItem = real; };
    return true;
  });
  const clickedUndo = await p.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('#vpToast button'));
    const u = btns.find((b) => /Undo/.test(b.textContent));
    if (u) { u.click(); return true; }
    return false;
  });
  assert.equal(clickedUndo, true, 'the undo button was found and pressed');
  await p.waitForTimeout(600);
  await p.evaluate(() => window.__restore9444 && window.__restore9444());
  const saidB = await notes();
  assert.equal(await stored(), 0, 'the undo did not land, so the store is still empty');
  assert.ok(!saidB.some((t) => /Activity log restored/.test(t)), 'the undo is not claimed: ' + JSON.stringify(saidB.slice(0, 6)));
  assert.ok(saidB.some((t) => /Device storage may be full|storage is full or blocked/.test(t)), 'and the storage note is said instead: ' + JSON.stringify(saidB.slice(0, 6)));
  console.log('PASS the activity log clear waits for its write');
}).catch(e => { console.error(e); process.exitCode = 1; });
