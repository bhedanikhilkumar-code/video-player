// Round 13265 (w3-storage): the undo after "apply to the shelf" touches only what the apply changed.
//
// The chip from 13205 writes the playing video's settings to every remembered video and offers one Undo. That undo wrote
// the six stores' bytes back wholesale, so anything ANOTHER video remembered in the seconds between the press and the
// undo - the person plays something else and its speed is remembered - was silently discarded. Nothing told them.
//
// What the guard drives: the chip, a memory saved for a different video while the toast is up, then the Undo. It requires
// the new memory to survive, the shelf to go back to what it had, and the ids the apply touched to lose exactly the rows
// it added - nothing else.
//
// GUARD-BUDGET: 120 s - it boots the page once, presses one chip, saves one memory in between and presses the Undo.
const assert = require('node:assert/strict');

const ID = 'dQw4w9WgXcQ';
const A = 'shelfAA0001', B = 'shelfBB0002', C = 'shelfCC0003';
const LATER = 'shelfDD0004';
const SIX = ['vp-vmem.v1', 'vp-abmem.v1', 'vp-rotmem.v1', 'vp-picmem.v1', 'vp-zoommem.v1', 'vp-speedmem.v1'];

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(({ id, a, b, c, six }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id, title: 'fixture video' }], later: [], favs: [], hist: [{ id, title: 'fixture video', t: 1 }] }));
    localStorage.setItem('vp-vmem.v1', JSON.stringify({ [id]: { speed: 1.25, vol: 0.4, ts: 1 } }));
    localStorage.setItem('vp-abmem.v1', JSON.stringify({ [id]: { a: 5, b: 10 } })); localStorage.setItem('vp-abmem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-rotmem.v1', JSON.stringify({ [id]: 270 })); localStorage.setItem('vp-rotmem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-picmem.v1', JSON.stringify({ [id]: { b: 1, c: 1, s: 1 } })); localStorage.setItem('vp-picmem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-zoommem.v1', JSON.stringify({ [id]: 1.3 })); localStorage.setItem('vp-zoommem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-speedmem.v1', JSON.stringify({ [id]: 1.5 })); localStorage.setItem('vp-speedmem.v1.o', JSON.stringify([id]));
    // three remembered videos, each remembered only for a rotation of its own
    const rot = { [id]: 270, [a]: 90, [b]: 135, [c]: 180 };
    localStorage.setItem('vp-rotmem.v1', JSON.stringify(rot));
    localStorage.setItem('vp-rotmem.v1.o', JSON.stringify([id, a, b, c]));
  }, { id: ID, a: A, b: B, c: C, six: SIX });
  await boot();
  await p.waitForTimeout(1200);
  await require('./fake-saved-video.cjs')({ p, duration: 100, id: ID });
  await p.waitForTimeout(1200);

  const pressed = await p.evaluate(() => {
    const b = document.getElementById('applyShelf13205');
    if (!b) return 'no apply chip';
    b.click();
    return 'clicked';
  });
  assert.equal(pressed, 'clicked', 'the apply chip is on the card: ' + JSON.stringify(pressed));
  await p.waitForTimeout(600);

  const applied = await p.evaluate(({ a }) => {
    const z = JSON.parse(localStorage.getItem('vp-zoommem.v1') || '{}');
    return z[a] === undefined ? 'absent' : z[a];
  }, { a: A });
  assert.equal(applied, 1.3, 'the apply reached the shelf before anything else is asked: ' + JSON.stringify(applied));

  // The person plays another video while the toast is still up, and that video remembers its speed. This is the write the
  // old undo threw away.
  const saved = await p.evaluate(({ later }) => {
    if (typeof window.__vpSpeedMemRestore278 === 'function') { window.__vpSpeedMemRestore278(later, 1.75); }
    else {
      const m = JSON.parse(localStorage.getItem('vp-speedmem.v1') || '{}'); m[later] = 1.75;
      localStorage.setItem('vp-speedmem.v1', JSON.stringify(m));
      const o = JSON.parse(localStorage.getItem('vp-speedmem.v1.o') || '[]'); if (o.indexOf(later) < 0) o.unshift(later);
      localStorage.setItem('vp-speedmem.v1.o', JSON.stringify(o));
    }
    const m = JSON.parse(localStorage.getItem('vp-speedmem.v1') || '{}');
    return m[later] === undefined ? 'absent' : m[later];
  }, { later: LATER });
  assert.equal(saved, 1.75, 'the other video remembered its speed before the undo is pressed: ' + JSON.stringify(saved));

  const undone = await p.evaluate(() => {
    const u = document.querySelector('#toast .vp-undo, .vp-undo');
    if (!u) return 'no undo offered';
    u.click();
    return 'clicked';
  });
  assert.equal(undone, 'clicked', 'the toast offers the undo: ' + JSON.stringify(undone));
  await p.waitForTimeout(800);

  const after = await p.evaluate(({ later, a, b, c, six }) => {
    const spd = JSON.parse(localStorage.getItem('vp-speedmem.v1') || '{}');
    const spdO = JSON.parse(localStorage.getItem('vp-speedmem.v1.o') || '[]');
    const shelf = {};
    [a, b, c].forEach((id) => {
      shelf[id] = {};
      six.forEach((k) => { const m = JSON.parse(localStorage.getItem(k) || '{}'); shelf[id][k] = m[id] === undefined ? 'absent' : m[id]; });
    });
    return { laterSpeed: spd[later] === undefined ? 'absent' : spd[later], laterOrder: spdO.indexOf(later) >= 0, shelf };
  }, { later: LATER, a: A, b: B, c: C, six: SIX });

  assert.equal(after.laterSpeed, 1.75,
    'a video that gained a memory while the apply was in flight keeps it: ' + JSON.stringify({ speed: after.laterSpeed, order: after.laterOrder }));
  assert.ok(after.laterOrder, 'and it is still in the store\'s order, not just in its map: ' + JSON.stringify(after.laterOrder));

  assert.equal(after.shelf[A]['vp-rotmem.v1'], 90, 'the shelf went back to its own rotation: ' + JSON.stringify(after.shelf[A]));
  assert.equal(after.shelf[B]['vp-rotmem.v1'], 135, 'all of it: ' + JSON.stringify(after.shelf[B]));
  assert.equal(after.shelf[C]['vp-rotmem.v1'], 180, 'every id the apply touched: ' + JSON.stringify(after.shelf[C]));
  [A, B, C].forEach((id) => {
    assert.equal(after.shelf[id]['vp-zoommem.v1'], 'absent', 'and the rows the apply added are gone for ' + id + ': ' + JSON.stringify(after.shelf[id]));
    assert.equal(after.shelf[id]['vp-speedmem.v1'], 'absent', 'speed too for ' + id + ': ' + JSON.stringify(after.shelf[id]));
    assert.equal(after.shelf[id]['vp-vmem.v1'], 'absent', 'and the per-video settings row for ' + id + ': ' + JSON.stringify(after.shelf[id]));
  });

  assert.deepEqual(errors, []);
  console.log('PASS the undo puts back only what the apply changed, and a memory saved while it was in flight survives');
}).catch((e) => { console.error(e); process.exitCode = 1; });
