// Round 12496: "Restore picked" on the archived shelf takes the picked rows off the shelf and puts them back in Watch
// later. It reads both writes' verdicts but reverts neither, so with the Watch later write refused the rows left the shelf
// in the store and never arrived in Watch later - gone from both lists after a reload. Observable: a refused write leaves
// the rows on the shelf and says so.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = () => p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify([{ id: 'aaaaaaaaaa1', title: 'Row one', archTs: Date.now() - 5000 }, { id: 'bbbbbbbbbb2', title: 'Row two', archTs: Date.now() - 9000 }]));
  });
  const openShelfAndPickFirst = async () => {
    await p.evaluate(() => { const b = document.getElementById('laterArchBtn388'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); });
    await p.waitForTimeout(500);
    await p.evaluate(() => { const b = document.getElementById('archManyBtn392'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); });
    await p.waitForTimeout(400);
    await p.evaluate(() => { const li = Array.from(document.querySelectorAll('#archList388 li'))[0]; const box = li && li.querySelector('button'); if (box) box.click(); });
    await p.waitForTimeout(400);
  };
  const stores = () => p.evaluate(() => ({
    later: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later.map(function (x) { return x.id; }),
    arch: JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]').map(function (x) { return x.id; })
  }));

  await seed();
  await boot();
  await p.waitForTimeout(1400);
  await openShelfAndPickFirst();
  const count = await p.evaluate(() => ((document.getElementById('archManyCount392') || {}).textContent || '').trim());
  assert.match(count, /1/, 'one shelf row is picked: ' + count);

  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (String(k) === 'vp-library.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return real.call(this, k, v); };
  });
  await p.evaluate(() => { const b = document.getElementById('archManyRe392'); if (b) b.click(); });
  /* Round 17095 (lane w27) repair: this sampled the toast eight times, 300 ms apart - a 2.4 s window - so a loaded box
     that painted the refusal at 3 s made the guard red on an app that was right. It now keeps sampling until the refusal
     is said or 8 s have gone, and the two assertions below are unchanged. */
  const notes = [];
  const until = Date.now() + 8000;
  do {
    await p.waitForTimeout(300);
    const t = await p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim());
    if (t && notes.indexOf(t) < 0) notes.push(t);
    if (notes.some(function (n) { return /Could not put them back/.test(n); })) break;
  } while (Date.now() < until);
  const s = await stores();
  assert.deepEqual(s.later, [], 'the Watch later write was refused, so nothing arrived there: ' + JSON.stringify(s.later));
  assert.deepEqual(s.arch, ['aaaaaaaaaa1', 'bbbbbbbbbb2'], 'and the rows are still on the shelf, not lost between the two stores: ' + JSON.stringify(s.arch));
  assert.ok(notes.some(function (t) { return /Could not put them back/.test(t); }), 'the refusal is named: ' + JSON.stringify(notes).slice(0, 300));
  assert.ok(!notes.some(function (t) { return /^Back in Watch later/.test(t); }), 'and nothing claims they came back: ' + JSON.stringify(notes).slice(0, 300));

  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1200);
  const after = await stores();
  assert.deepEqual(after.arch, ['aaaaaaaaaa1', 'bbbbbbbbbb2'], 'still on the shelf after a reload: ' + JSON.stringify(after.arch));

  assert.deepEqual(errors, []);
  console.log('PASS a refused Watch later write leaves the picked rows on the shelf and says so');
}).catch(error => { console.error(error); process.exitCode = 1; });
