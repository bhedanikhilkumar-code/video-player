// Round 12500: the single row's Archive chip on Watch later has the same hole the batch had - it takes the row out of
// Watch later and puts it on the shelf, reads both verdicts and reverts neither, so with the shelf refusing the write the
// video leaves Watch later in the store and never arrives on the shelf: lost between the two stores. Observable: a refused
// write leaves the row in Watch later and says so.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = () => p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [{ id: 'aaaaaaaaaa1', title: 'Row one', ts: Date.now() - 60000 }] }));
    localStorage.removeItem('vp-archive388.v1');
  });
  const stores = () => p.evaluate(() => ({
    later: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later.map(function (x) { return x.id; }),
    arch: JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]').map(function (x) { return x.id; })
  }));
  const hasChip = () => p.evaluate(() => Array.from(document.querySelectorAll('#laterList button')).some(function (x) { return /Archive - hide from Watch later/.test(x.getAttribute('aria-label') || ''); }));
  const archiveChip = () => p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#laterList button')).filter(function (x) { return /Archive - hide from Watch later/.test(x.getAttribute('aria-label') || ''); })[0];
    if (b) b.click();
    return !!b;
  });

  await seed();
  await boot();
  await p.waitForTimeout(1400);
  assert.equal(await hasChip(), true, 'the row has its Archive chip');

  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (String(k) === 'vp-archive388.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return real.call(this, k, v); };
  });
  await archiveChip();
  /* Round 17223 (lane w27) repair: this sampled the toast eight times, 300 ms apart - a 2.4 s window - so a loaded box
     that painted the refusal later made the guard red on an app that was right. It now keeps sampling until the refusal
     is said or 8 s have gone, and the assertions below are unchanged. */
  const notes = [];
  const until = Date.now() + 8000;
  do {
    await p.waitForTimeout(300);
    const t = await p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim());
    if (t && notes.indexOf(t) < 0) notes.push(t);
    if (notes.some(function (n) { return /Could not archive it/.test(n); })) break;
  } while (Date.now() < until);
  const s = await stores();
  assert.deepEqual(s.arch, [], 'the shelf refused the write, so it holds nothing: ' + JSON.stringify(s.arch));
  assert.deepEqual(s.later, ['aaaaaaaaaa1'], 'and the video is still in Watch later, not lost between the two stores: ' + JSON.stringify(s.later));
  assert.ok(notes.some(function (t) { return /Could not archive it/.test(t); }), 'the refusal is named: ' + JSON.stringify(notes).slice(0, 300));
  assert.ok(!notes.some(function (t) { return /^Archived\./.test(t); }), 'and nothing claims it was archived: ' + JSON.stringify(notes).slice(0, 300));

  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1200);
  assert.deepEqual((await stores()).later, ['aaaaaaaaaa1'], 'still in Watch later after a reload');

  assert.deepEqual(errors, []);
  console.log('PASS a refused single-row archive keeps the video in Watch later and says so');
}).catch(error => { console.error(error); process.exitCode = 1; });
