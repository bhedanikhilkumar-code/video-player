// Round 13205 (w3-storage): apply one video's settings to every remembered video, with one Undo.
//
// A person tunes one video - speed, volume, A-B loop, rotation, picture look, zoom, the chip speed - and then wants the
// same on everything the app remembers. Until now the only route was to open each video and set it again by hand, or to
// restore a whole backup over everything else. The Remembered videos card listed those memories and could forget them,
// but had no control that put one video's settings onto the others.
//
// What the guard drives: the chip a person presses, then the Undo the toast offers. It proves the apply reached every
// remembered id through the stores that own the rows, that the playing video's own rows were not rewritten, and that the
// Undo put all six stores and their order keys back byte for byte.
//
// GUARD-BUDGET: 150 s - it boots the page, opens a fixture video, presses one chip and the Undo, and reads twelve keys.
const assert = require('node:assert/strict');

const ID = 'dQw4w9WgXcQ';
const OTHERS = ['shelfAA0001', 'shelfBB0002', 'shelfCC0003'];
const NEVER = 'shelfDD0004';
const SIX = ['vp-vmem.v1', 'vp-abmem.v1', 'vp-rotmem.v1', 'vp-picmem.v1', 'vp-zoommem.v1', 'vp-speedmem.v1'];

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(({ id, others, six }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id, title: 'fixture video' }], later: [], favs: [], hist: [{ id, title: 'fixture video', t: Date.now() }] }));
    // the playing video: a full row, and a rotation no remembered video carries
    localStorage.setItem('vp-vmem.v1', JSON.stringify({ [id]: { speed: 1.25, vol: 0.4, ts: Date.now() } }));
    localStorage.setItem('vp-abmem.v1', JSON.stringify({ [id]: { a: 5, b: 10 } })); localStorage.setItem('vp-abmem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-rotmem.v1', JSON.stringify({ [id]: 270 })); localStorage.setItem('vp-rotmem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-picmem.v1', JSON.stringify({ [id]: { b: 1, c: 1, s: 1 } })); localStorage.setItem('vp-picmem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-zoommem.v1', JSON.stringify({ [id]: 1.3 })); localStorage.setItem('vp-zoommem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-speedmem.v1', JSON.stringify({ [id]: 1.5 })); localStorage.setItem('vp-speedmem.v1.o', JSON.stringify([id]));
    // three remembered videos, each remembered only for a rotation of its own
    var rot = {}; others.forEach(function (o, i) { rot[o] = 90 + i * 45; });
    localStorage.setItem('vp-rotmem.v1', JSON.stringify(Object.assign({ [id]: 270 }, rot)));
    localStorage.setItem('vp-rotmem.v1.o', JSON.stringify([id].concat(others)));
  }, { id: ID, others: OTHERS, six: SIX });
  await boot();
  await p.waitForTimeout(1000);
  await require('./fake-saved-video.cjs')({ p, duration: 100, id: ID });
  await p.waitForTimeout(1200);

  const snap = await p.evaluate(({ six }) => {
    const o = {};
    six.forEach((k) => { o[k] = localStorage.getItem(k); o[k + '.o'] = localStorage.getItem(k + '.o'); });
    return o;
  }, { six: SIX });

  const clicked = await p.evaluate(() => {
    const b = document.getElementById('applyShelf13205');
    if (!b) return 'no apply chip';
    b.click();
    return 'clicked';
  });
  assert.equal(clicked, 'clicked', 'the apply chip is on the card: ' + JSON.stringify(clicked));
  await p.waitForTimeout(600);

  const after = await p.evaluate(({ id, others, never, six }) => {
    const out = { others: {}, playing: {}, never: {} };
    others.forEach((o) => {
      out.others[o] = {};
      six.forEach((k) => { const m = JSON.parse(localStorage.getItem(k) || '{}'); out.others[o][k] = m[o] === undefined ? 'absent' : m[o]; });
    });
    six.forEach((k) => { const m = JSON.parse(localStorage.getItem(k) || '{}'); out.playing[k] = m[id] === undefined ? 'absent' : m[id]; });
    six.forEach((k) => { const m = JSON.parse(localStorage.getItem(k) || '{}'); out.never[k] = m[never] === undefined ? 'absent' : m[never]; });
    return out;
  }, { id: ID, others: OTHERS, never: NEVER, six: SIX });

  OTHERS.forEach((o) => {
    assert.equal(after.others[o]['vp-rotmem.v1'], 270, 'the playing video\'s rotation reached ' + o + ': ' + JSON.stringify(after.others[o]));
    assert.equal(after.others[o]['vp-zoommem.v1'], 1.3, 'and its zoom reached ' + o + ': ' + JSON.stringify(after.others[o]));
    assert.equal(after.others[o]['vp-speedmem.v1'], 1.5, 'and the chip speed reached ' + o + ': ' + JSON.stringify(after.others[o]));
    assert.ok(after.others[o]['vp-abmem.v1'] && after.others[o]['vp-abmem.v1'].a === 5, 'and the A-B loop reached ' + o + ': ' + JSON.stringify(after.others[o]));
    assert.ok(after.others[o]['vp-picmem.v1'] && after.others[o]['vp-picmem.v1'].b === 1, 'and the picture look reached ' + o + ': ' + JSON.stringify(after.others[o]));
    assert.ok(after.others[o]['vp-vmem.v1'] && after.others[o]['vp-vmem.v1'].speed === 1.25, 'and the per-video settings reached ' + o + ': ' + JSON.stringify(after.others[o]));
  });
  assert.equal(after.playing['vp-rotmem.v1'], 270, 'the playing video keeps its own row: ' + JSON.stringify(after.playing));
  assert.deepEqual(Object.keys(after.never).filter((k) => after.never[k] !== 'absent'), [], 'and no video that was not remembered was written: ' + JSON.stringify(after.never));

  const undone = await p.evaluate(() => {
    const u = document.querySelector('#toast .vp-undo, .vp-undo');
    if (!u) return 'no undo offered';
    u.click();
    return 'clicked';
  });
  assert.equal(undone, 'clicked', 'the toast offers one Undo: ' + JSON.stringify(undone));
  await p.waitForTimeout(600);

  const back = await p.evaluate(({ six }) => {
    const o = {};
    six.forEach((k) => { o[k] = localStorage.getItem(k); o[k + '.o'] = localStorage.getItem(k + '.o'); });
    return o;
  }, { six: SIX });
  assert.deepEqual(back, snap, 'the Undo put every store and every order key back byte for byte');

  assert.deepEqual(errors, []);
  console.log('PASS one video\'s settings reach every remembered video, and one Undo puts all six stores back byte for byte');
}).catch((e) => { console.error(e); process.exitCode = 1; });
