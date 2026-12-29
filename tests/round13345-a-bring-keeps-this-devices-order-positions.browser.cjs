// Round 13345 (worker 8): bringing a shelf keeps this device's own order positions.
//
// The order key beside each per-video store is the eviction order: __vpTrimMemVideos13129 shifts from its front, so the id
// at the front is the one the 25-video cap forgets first. 13284's bring wrote the file's order key over this device's,
// filtered to the ids the file names - so every video this device already remembered dropped out of the order the moment
// a shelf arrived. An id that is not in the order is one the cap no longer counts and can never evict.
//
// What the guard drives: a device remembering two videos of its own, then a shelf file carrying two others with its own
// order key. It requires all four ids in the order exactly once, the two this device already had still there in the order
// they held, and the file's two at the end in the file's own order - which is where the restore hooks' touch() already
// puts them.
//
// GUARD-BUDGET: 60 s - one boot, one import.
const assert = require('node:assert/strict');

const L1 = 'localAA001', L2 = 'localBB002';
const F1 = 'fileCC0003', F2 = 'fileDD0004';
const KEY = 'vp-rotmem.v1';

async function toastText(p) {
  return p.evaluate(() => {
    const el = document.getElementById('vpToast');
    return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });
}

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(({ key, l1, l2 }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [], hist: [] }));
    // Two videos this device already remembers, with the order key that decides which is forgotten first.
    localStorage.setItem(key, JSON.stringify({ [l1]: 90, [l2]: 180 }));
    localStorage.setItem(key + '.o', JSON.stringify([l1, l2]));
  }, { key: KEY, l1: L1, l2: L2 });
  await boot();
  await p.waitForTimeout(1200);

  const before = await p.evaluate(({ key }) => ({
    order: JSON.parse(localStorage.getItem(key + '.o') || '[]'),
    mem: JSON.parse(localStorage.getItem(key) || '{}'),
  }), { key: KEY });
  assert.deepEqual(before.order, [L1, L2], 'the device starts with its own order: ' + JSON.stringify(before.order));

  const dispatched = await p.evaluate(async ({ key, f1, f2 }) => {
    const file = {
      vp: 1, kind: 'shelf', ver: 1, at: Date.now(), count: 2,
      items: [
        { vp: 1, id: f1, title: 'Brought first', at: Date.now(), rows: { [key]: 45 } },
        { vp: 1, id: f2, title: 'Brought second', at: Date.now(), rows: { [key]: 60 } }
      ],
      orders: { [key]: [f2, f1] }
    };
    const input = document.querySelector('input.vp-shelf-bring-file[type=file]');
    const dt = new DataTransfer();
    dt.items.add(new File([JSON.stringify(file)], 'shelf.json', { type: 'application/json' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change'));
    return 'dispatched';
  }, { key: KEY, f1: F1, f2: F2 });
  assert.equal(dispatched, 'dispatched', 'the bring chip takes the file: ' + JSON.stringify(dispatched));
  await p.waitForTimeout(1200);

  const after = await p.evaluate(({ key, l1, l2, f1, f2 }) => {
    const order = JSON.parse(localStorage.getItem(key + '.o') || '[]');
    const mem = JSON.parse(localStorage.getItem(key) || '{}');
    return { order, mem: { l1: mem[l1] === undefined ? 'absent' : mem[l1], l2: mem[l2] === undefined ? 'absent' : mem[l2], f1: mem[f1] === undefined ? 'absent' : mem[f1], f2: mem[f2] === undefined ? 'absent' : mem[f2] } };
  }, { key: KEY, l1: L1, l2: L2, f1: F1, f2: F2 });

  assert.deepEqual(after.mem, { l1: 90, l2: 180, f1: 45, f2: 60 },
    'all four memories are in the store after the bring: ' + JSON.stringify(after.mem));

  // The red line on the base is here: the file's order key replaced this device's, so the two local ids are simply gone.
  assert.ok(after.order.indexOf(L1) >= 0 && after.order.indexOf(L2) >= 0,
    'the videos this device already remembered keep their place in the eviction order: ' + JSON.stringify(after.order));
  assert.equal(after.order.length, 4,
    'and the order names every remembered video exactly once, so the cap counts what is really stored: ' + JSON.stringify(after.order));
  assert.deepEqual(after.order, [L1, L2, F2, F1],
    'the local order is kept, and the file\'s two follow it in the file\'s own order: ' + JSON.stringify(after.order));

  const said = await toastText(p);
  assert.ok(/Brought 2 video memories/.test(said), 'and the bring reports what came in: ' + JSON.stringify(said));
  assert.deepEqual(errors, []);
  console.log('PASS a bring keeps this device\'s own order positions and puts the file\'s ids at the end in the file\'s order');
}).catch((e) => { console.error(e); process.exitCode = 1; });
