// Round 12492: the archived shelf keeps its own store, and a card that removes a video everywhere had no way to drop the
// shelf's copy - so a video the person had just removed everywhere survived on the shelf. The shelf's half is two calls:
// take the row off the shelf and hand it back, so the card can drop it and put it back on its own Undo. Observable: take
// removes the row from the shelf's store and returns it, put returns it to the same place, and a refused shelf write
// leaves the shelf exactly as the store has it.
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

  await seed();
  await boot();
  await p.waitForTimeout(1300);
  assert.deepEqual(await arch(), ['aaaaaaaaaa1', 'bbbbbbbbbb2'], 'the shelf starts with two rows');

  const took = await p.evaluate(() => {
    if (typeof window.__vpArchiveTake388 !== 'function') return { missing: true };
    var t = window.__vpArchiveTake388('aaaaaaaaaa1');
    window.__tookR = t;
    return { id: t && t.entry && t.entry.id, at: t && t.at, ok: t && t.ok };
  });
  assert.ok(!took.missing, 'the shelf offers a way to take a row off it');
  assert.equal(took.id, 'aaaaaaaaaa1', 'take hands the row back: ' + JSON.stringify(took));
  assert.equal(took.ok, true, 'and the shelf write took: ' + JSON.stringify(took));
  assert.deepEqual(await arch(), ['bbbbbbbbbb2'], 'the row is gone from the shelf store: ' + JSON.stringify(await arch()));
  const back = await p.evaluate(() => window.__vpArchivePut388(window.__tookR));
  assert.equal(back, true, 'put puts the row back: ' + String(back));
  assert.deepEqual(await arch(), ['aaaaaaaaaa1', 'bbbbbbbbbb2'], 'in its own place: ' + JSON.stringify(await arch()));

  assert.deepEqual(await arch(), ['aaaaaaaaaa1', 'bbbbbbbbbb2'], 'and it is back in its own place: ' + JSON.stringify(await arch()));

  await seed();
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1300);
  await p.evaluate(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (String(k) === 'vp-archive388.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return real.call(this, k, v); };
  });
  const refused = await p.evaluate(() => { var t = window.__vpArchiveTake388('aaaaaaaaaa1'); return { ok: t && t.ok, id: t && t.entry && t.entry.id }; });
  assert.equal(refused.ok, false, 'a refused shelf write reports itself: ' + JSON.stringify(refused));
  assert.deepEqual(await arch(), ['aaaaaaaaaa1', 'bbbbbbbbbb2'], 'and the shelf store is untouched: ' + JSON.stringify(await arch()));

  assert.deepEqual(errors, []);
  console.log('PASS the shelf can hand a row to a card that removes a video everywhere, and take it back on Undo');
}).catch(error => { console.error(error); process.exitCode = 1; });
