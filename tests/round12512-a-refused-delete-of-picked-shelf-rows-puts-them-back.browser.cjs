// Round 12512: "Delete picked" on the archived shelf drops the picked rows in memory and lets the shelf's write fail
// under them. The single row's Remove was fixed for exactly this in round 11255 - a refused write leaves the shelf showing
// one video fewer than the store holds, and the next archive save persists the in-memory copy, destroying a video the
// person was told nothing about. Observable: a refused delete puts the rows back on the shelf and says so.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = () => p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify([{ id: 'aaaaaaaaaa1', title: 'Row one', archTs: Date.now() - 5000 }, { id: 'bbbbbbbbbb2', title: 'Row two', archTs: Date.now() - 9000 }]));
  });
  const arch = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]').map(function (x) { return x.id; }));
  const rows = () => p.evaluate(() => Array.from(document.querySelectorAll('#archList388 li')).length);

  await seed();
  await boot();
  await p.waitForTimeout(1400);
  await p.evaluate(() => { const b = document.getElementById('laterArchBtn388'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const b = document.getElementById('archManyBtn392'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); });
  await p.waitForTimeout(400);
  await p.evaluate(() => { const b = document.getElementById('archManyAll392'); if (b) b.click(); });
  await p.waitForTimeout(400);
  const count = await p.evaluate(() => ((document.getElementById('archManyCount392') || {}).textContent || '').trim());
  assert.match(count, /2/, 'both shelf rows are picked: ' + count);

  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (String(k) === 'vp-archive388.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return real.call(this, k, v); };
  });
  await p.evaluate(() => { const b = document.getElementById('archManyDel392'); if (b) b.click(); });
  /* Round 17108 (lane w27) repair: this sampled the toast None, 300 ms apart - a 2.7 s window - so a loaded box that painted
     the refusal later than that made the guard red on an app that was right. It now keeps sampling until the refusal is
     said or 8 s have gone, and the assertions below are unchanged. */
  const notes = [];
  const until = Date.now() + 8000;
  do {
    await p.waitForTimeout(300);
    const t = await p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim());
    if (t && notes.indexOf(t) < 0) notes.push(t);
    if (notes.some(function (n) { return /Could not remove them/.test(n); })) break;
  } while (Date.now() < until);
  assert.deepEqual(await arch(), ['aaaaaaaaaa1', 'bbbbbbbbbb2'], 'the store still holds both, because the write was refused: ' + JSON.stringify(await arch()));
  assert.equal(await rows(), 2, 'and the shelf still shows both, instead of showing them gone over a store that has them');
  assert.ok(notes.some(function (t) { return /Could not remove them/.test(t); }), 'the refusal is named: ' + JSON.stringify(notes).slice(0, 300));

  assert.deepEqual(errors, []);
  console.log('PASS a refused delete of picked shelf rows puts them back and says so');
}).catch(error => { console.error(error); process.exitCode = 1; });
