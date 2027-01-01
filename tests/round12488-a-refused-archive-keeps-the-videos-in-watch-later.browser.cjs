// Round 12488: "Archive picked" took the picked videos out of Watch later and put them on the archived shelf, and it
// read the Watch later write's verdict but not the shelf's. With the shelf refusing the write, the videos left Watch later
// in the store and never arrived on the shelf - gone from both lists after a reload, which is a lost video, not a nuisance.
// Observable: a refused archive write puts them back in Watch later and says so.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = () => p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const now = Date.now();
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [{ id: 'aaaaaaaaaa1', title: 'Row one', ts: now - 60000 }, { id: 'bbbbbbbbbb2', title: 'Row two', ts: now - 90000 }] }));
    localStorage.removeItem('vp-archive388.v1');
  });
  const pickFirst = async () => {
    await p.evaluate(() => { const b = document.getElementById('laterManyBtn332'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); });
    await p.waitForTimeout(400);
    await p.evaluate(() => { const li = Array.from(document.querySelectorAll('#laterList li'))[0]; const box = li && li.querySelector('.q-pick-box332, .cont-pick-box333, button'); if (box) box.click(); });
    await p.waitForTimeout(400);
  };
  const state = () => p.evaluate(() => ({
    later: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later.map(function (x) { return x.id; }),
    arch: JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]').map(function (x) { return x.id; }),
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim()
  }));

  await seed();
  await boot();
  await p.waitForTimeout(1400);
  await pickFirst();
  const picked = await p.evaluate(() => ((document.getElementById('laterManyCount332') || {}).textContent || '').trim());
  assert.match(picked, /1/, 'one row is picked: ' + picked);

  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (String(k) === 'vp-archive388.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return real.call(this, k, v); };
  });
  await p.evaluate(() => { const b = document.getElementById('laterManyArch390'); if (b) b.click(); });
  /* Round 17107 (lane w27) repair: this sampled the toast None, 300 ms apart - a 2.4 s window - so a loaded box that painted
     the refusal later than that made the guard red on an app that was right. It now keeps sampling until the refusal is
     said or 8 s have gone, and the assertions below are unchanged. */
  const notes = [];
  const until = Date.now() + 8000;
  do {
    await p.waitForTimeout(300);
    const t = await p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim());
    if (t && notes.indexOf(t) < 0) notes.push(t);
    if (notes.some(function (n) { return /Could not archive them/.test(n); })) break;
  } while (Date.now() < until);
  const s = await state();
  assert.deepEqual(s.arch, [], 'the shelf store refused the write, so it holds nothing: ' + JSON.stringify(s.arch));
  assert.deepEqual(s.later, ['aaaaaaaaaa1', 'bbbbbbbbbb2'], 'and the videos are still in Watch later, not lost between the two lists: ' + JSON.stringify(s.later));
  assert.ok(notes.some(function (t) { return /Could not archive them/.test(t); }), 'the refusal is named instead of "Archived.": ' + JSON.stringify(notes).slice(0, 300));
  assert.ok(!notes.some(function (t) { return /^Archived\./.test(t); }), 'and nothing claims the archive happened: ' + JSON.stringify(notes).slice(0, 300));

  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1200);
  const after = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later.map(function (x) { return x.id; }));
  assert.deepEqual(after, ['aaaaaaaaaa1', 'bbbbbbbbbb2'], 'and they are still there after a reload: ' + JSON.stringify(after));

  assert.deepEqual(errors, []);
  console.log('PASS a refused archive write leaves the picked videos in Watch later and says so');
}).catch(error => { console.error(error); process.exitCode = 1; });
