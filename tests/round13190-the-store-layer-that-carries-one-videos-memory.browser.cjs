// Round 13190 (w3-storage): the store layer that carries one video's memory between devices.
//
// A person can move everything with a full backup, and nothing with one video's settings. This is the layer under the two
// chips: one function reads a video's row out of all six per-video stores, one puts a row back into the store that owns it.
// Putting it back goes through each module's own restore hook (rounds 278, 13133 and 13134), so the order key that decides
// eviction travels with the value - a raw localStorage write lands the value and leaves the order behind, which is the defect
// round 13156 fixed on the backup path.
//
// The guard drives both functions directly, which is what a layer guard should do: the chips arrive in the round above this
// one. Red on the base: neither function exists.
//
// GUARD-BUDGET: 120 s - it boots the page twice (a second device means a fresh page) and reads six stores back.
const assert = require('node:assert/strict');

const ID = 'dQw4w9WgXcQ';
const SIX = ['vp-vmem.v1', 'vp-abmem.v1', 'vp-rotmem.v1', 'vp-picmem.v1', 'vp-zoommem.v1', 'vp-speedmem.v1'];

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(({ id }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-vmem.v1', JSON.stringify({ [id]: { speed: 1.25, vol: 0.4, ts: Date.now() } }));
    localStorage.setItem('vp-abmem.v1', JSON.stringify({ [id]: { a: 5, b: 10 } })); localStorage.setItem('vp-abmem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-rotmem.v1', JSON.stringify({ [id]: 90 })); localStorage.setItem('vp-rotmem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-picmem.v1', JSON.stringify({ [id]: { b: 1, c: 1, s: 1 } })); localStorage.setItem('vp-picmem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-zoommem.v1', JSON.stringify({ [id]: 1.3 })); localStorage.setItem('vp-zoommem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-speedmem.v1', JSON.stringify({ [id]: 1.5 })); localStorage.setItem('vp-speedmem.v1.o', JSON.stringify([id]));
  }, { id: ID });
  await boot();
  await p.waitForTimeout(1000);

  const row = await p.evaluate(({ id }) => (typeof window.__vpCarryRow13190 === 'function' ? window.__vpCarryRow13190(id) : 'no layer'), { id: ID });
  assert.notEqual(row, 'no layer', 'the store layer is on the page: ' + JSON.stringify(row));
  assert.equal(row.id, ID, 'the row names the video: ' + JSON.stringify(row && row.id));
  const missing = SIX.filter((k) => !(k in (row.rows || {})));
  assert.deepEqual(missing, [], 'and carries a row for every store that had something: ' + JSON.stringify(Object.keys(row.rows || {})));

  await p.evaluate(({ six }) => { six.forEach((k) => { localStorage.removeItem(k); localStorage.removeItem(k + '.o'); }); }, { six: SIX });
  await p.reload();
  await p.waitForTimeout(1500);

  const applied = await p.evaluate(({ row }) => {
    if (typeof window.__vpApplyRow13190 !== 'function') return 'no layer';
    return window.__vpApplyRow13190(row);
  }, { row });
  assert.notEqual(applied, 'no layer', 'and the layer that puts it back is on the page too');
  assert.equal(applied, true, 'the row went in cleanly: ' + JSON.stringify(applied));

  const back = await p.evaluate(({ id, six }) => {
    const out = {};
    six.forEach((k) => { const m = JSON.parse(localStorage.getItem(k) || '{}'); out[k] = m[id] === undefined ? 'absent' : m[id]; });
    out.orders = six.filter((k) => k !== 'vp-vmem.v1').map((k) => k + ':' + (JSON.parse(localStorage.getItem(k + '.o') || '[]').indexOf(id) >= 0));
    return out;
  }, { id: ID, six: SIX });
  assert.equal(back['vp-rotmem.v1'], 90, 'the rotation came back: ' + JSON.stringify(back));
  assert.equal(back['vp-zoommem.v1'], 1.3, 'and the zoom: ' + JSON.stringify(back));
  assert.equal(back['vp-speedmem.v1'], 1.5, 'and the chip speed: ' + JSON.stringify(back));
  assert.ok(back['vp-abmem.v1'] && back['vp-abmem.v1'].a === 5, 'and the A-B loop: ' + JSON.stringify(back));
  assert.ok(back['vp-picmem.v1'] && back['vp-picmem.v1'].b === 1, 'and the picture look: ' + JSON.stringify(back));
  assert.ok(back['vp-vmem.v1'] && back['vp-vmem.v1'].speed === 1.25, 'and the per-video settings: ' + JSON.stringify(back));
  assert.ok(back.orders.every((x) => /:true$/.test(x)), 'and every order key came with it: ' + JSON.stringify(back.orders));

  const bad = await p.evaluate(() => (typeof window.__vpApplyRow13190 === 'function' ? window.__vpApplyRow13190({ nope: 1 }) : 'no layer'));
  assert.equal(bad, false, 'and a row that is not a video memory is refused: ' + JSON.stringify(bad));

  assert.deepEqual(errors, []);
  console.log('PASS the store layer carries one video\'s six rows out and puts them all back, order keys included');
}).catch((e) => { console.error(e); process.exitCode = 1; });
