// Round 13245 (w3-storage): what the remembered videos actually cost, measured from the stores.
//
// The card lists every remembered video and can forget them all, but nothing said what any of it costs - so "Forget
// everything" was a blind choice, and any size the app printed would have been a literal that nothing measured. This
// round measures the six per-video stores themselves and says what they take, in the unit the browser actually stores.
//
// The number has to be true, so the guard pins three things: the byte count is two bytes per UTF-16 code unit (not the
// string length, which reads half), the numbers move when a store's bytes move and stay when they do not, and a store
// that cannot be read is said to be unmeasurable rather than reported as zero.
//
// GUARD-BUDGET: 120 s - it boots the page once and reads the six stores back three times.
const assert = require('node:assert/strict');

const ID = 'dQw4w9WgXcQ';
const SIX = ['vp-vmem.v1', 'vp-abmem.v1', 'vp-rotmem.v1', 'vp-picmem.v1', 'vp-zoommem.v1', 'vp-speedmem.v1'];

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(({ id }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id, title: 'fixture video' }], later: [], favs: [], hist: [] }));
    localStorage.setItem('vp-vmem.v1', JSON.stringify({ [id]: { speed: 1.25, vol: 0.4, ts: 1 } }));
    localStorage.setItem('vp-abmem.v1', JSON.stringify({ [id]: { a: 5, b: 10 } })); localStorage.setItem('vp-abmem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-rotmem.v1', JSON.stringify({ [id]: 90 })); localStorage.setItem('vp-rotmem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-picmem.v1', JSON.stringify({ [id]: { b: 1, c: 1, s: 1 } })); localStorage.setItem('vp-picmem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-zoommem.v1', JSON.stringify({ [id]: 1.3 })); localStorage.setItem('vp-zoommem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-speedmem.v1', JSON.stringify({ [id]: 1.5 })); localStorage.setItem('vp-speedmem.v1.o', JSON.stringify([id]));
  }, { id: ID });
  await boot();
  await p.waitForTimeout(1200);

  // The figure the page must print, computed the way the browser stores it: two bytes per UTF-16 code unit, key and value.
  const expected = await p.evaluate(({ six }) => {
    let total = 0; const rows = {};
    six.forEach((k) => {
      const v = localStorage.getItem(k) || '';
      const o = localStorage.getItem(k + '.o') || '';
      const b = 2 * (k.length + v.length + (k + '.o').length + o.length);
      rows[k] = b; total += b;
    });
    return { total, rows };
  }, { six: SIX });

  const measured = await p.evaluate(() => {
    const f = window.__vpStoreBytes13245;
    if (typeof f !== 'function') return 'no measure function';
    return f();
  });
  assert.notEqual(measured, 'no measure function', 'the card measures the stores: ' + JSON.stringify(measured));
  assert.equal(measured.total, expected.total, 'the total is the bytes the browser stores, two per code unit: ' + JSON.stringify({ measured: measured.total, expected: expected.total }));
  SIX.forEach((k) => {
    assert.equal(measured.rows[k], expected.rows[k], 'the row for ' + k + ' is its own bytes: ' + JSON.stringify({ got: measured.rows[k], want: expected.rows[k] }));
  });

  const line = await p.evaluate(() => {
    const el = document.getElementById('vmemSize13245');
    return el ? el.textContent : 'no size line';
  });
  assert.notEqual(line, 'no size line', 'the card carries the line: ' + JSON.stringify(line));
  assert.ok(/\d/.test(line), 'and the line carries a number: ' + JSON.stringify(line));
  assert.ok(/KB|bytes/.test(line), 'and names its unit, so nobody has to guess: ' + JSON.stringify(line));

  // A store whose bytes move: the number must move with it.
  await p.evaluate(({ six }) => { localStorage.setItem(six[2], JSON.stringify({ dQw4w9WgXcQ: 90, longlonglongid: 45 })); }, { six: SIX });
  const grown = await p.evaluate(() => window.__vpStoreBytes13245());
  assert.ok(grown.total > measured.total, 'a store that grew makes the total grow: ' + JSON.stringify({ before: measured.total, after: grown.total }));
  assert.ok(grown.rows[SIX[2]] > measured.rows[SIX[2]], 'and its own row grows: ' + JSON.stringify({ before: measured.rows[SIX[2]], after: grown.rows[SIX[2]] }));

  // Nothing moved: the number must stay exactly where it was.
  const again = await p.evaluate(() => window.__vpStoreBytes13245());
  assert.equal(again.total, grown.total, 'reading twice without a write gives the same number: ' + JSON.stringify({ a: grown.total, b: again.total }));

  // One store that cannot be read: that row says so, the other five still measure, and the card does not claim a total.
  const partial = await p.evaluate(({ six }) => {
    const real = Storage.prototype.getItem;
    Storage.prototype.getItem = function (k) { if (k === six[3]) throw new Error('blocked'); return real.call(this, k); };
    let out;
    try { out = { m: window.__vpStoreBytes13245(), line: (document.getElementById('vmemSize13245') || {}).textContent }; }
    finally { Storage.prototype.getItem = real; }
    return out;
  }, { six: SIX });
  assert.equal(partial.m.rows[SIX[3]], 'unreadable', 'a store that throws is unreadable, not zero: ' + JSON.stringify(partial.m.rows[SIX[3]]));
  assert.equal(partial.m.unreadable, 1, 'and the count of unreadable stores is one: ' + JSON.stringify(partial.m.unreadable));
  SIX.filter((k) => k !== SIX[3]).forEach((k) => {
    assert.ok(typeof partial.m.rows[k] === 'number' && partial.m.rows[k] > 0, 'the other five still measure: ' + k + ' ' + JSON.stringify(partial.m.rows[k]));
  });
  assert.ok(/at least|could not be measured/i.test(partial.line || ''), 'and the card says the total is at least that: ' + JSON.stringify(partial.line));

  // Every store blocked: the card says it cannot measure, rather than showing 0.
  const none = await p.evaluate(() => {
    const real = Storage.prototype.getItem;
    Storage.prototype.getItem = function () { throw new Error('blocked'); };
    let out;
    try { out = { m: window.__vpStoreBytes13245(), line: (document.getElementById('vmemSize13245') || {}).textContent }; }
    finally { Storage.prototype.getItem = real; }
    return out;
  });
  assert.equal(none.m.total, 'unreadable', 'with nothing readable the total is not a number: ' + JSON.stringify(none.m.total));
  assert.ok(/cannot measure/i.test(none.line || ''), 'and the card says it cannot measure: ' + JSON.stringify(none.line));

  assert.deepEqual(errors, []);
  console.log('PASS the card measures what the remembered videos take, in stored bytes, and says when it cannot');
}).catch((e) => { console.error(e); process.exitCode = 1; });
