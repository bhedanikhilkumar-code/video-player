// Round 13191 (w3-storage): one video's memory can be carried to another device.
//
// The full backup moves everything; there was no way to move one video's settings - its speed, volume, A-B loop, rotation,
// picture look, zoom and the chip speed - from the device where a person set them up to the one they watch on now. The card
// that lists those memories had no control for it, so the only route was the whole backup and a restore that overwrote
// everything else.
//
// What the guard drives: the two chips a person uses. Carry writes a small file for the playing video with one row per store
// that has something for it; bring reads such a file back and puts every row into the store that owns it, through that
// module's own restore hook, so the order keys (which decide eviction) come back with the values. Red on the base: neither
// chip exists.
//
// GUARD-BUDGET: 150 s - it boots the page, opens a fixture video, clicks two chips and reads the stores back.
const assert = require('node:assert/strict');
const fs = require('node:fs');

const ID = 'dQw4w9WgXcQ';
const SIX = ['vp-vmem.v1', 'vp-abmem.v1', 'vp-rotmem.v1', 'vp-picmem.v1', 'vp-zoommem.v1', 'vp-speedmem.v1'];

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(({ id }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id, title: 'fixture video' }], later: [], favs: [], hist: [{ id, title: 'fixture video', t: Date.now() }] }));
    localStorage.setItem('vp-vmem.v1', JSON.stringify({ [id]: { speed: 1.25, vol: 0.4, ts: Date.now() } }));
    localStorage.setItem('vp-abmem.v1', JSON.stringify({ [id]: { a: 5, b: 10 } })); localStorage.setItem('vp-abmem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-rotmem.v1', JSON.stringify({ [id]: 90 })); localStorage.setItem('vp-rotmem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-picmem.v1', JSON.stringify({ [id]: { b: 1, c: 1, s: 1 } })); localStorage.setItem('vp-picmem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-zoommem.v1', JSON.stringify({ [id]: 1.3 })); localStorage.setItem('vp-zoommem.v1.o', JSON.stringify([id]));
    localStorage.setItem('vp-speedmem.v1', JSON.stringify({ [id]: 1.5 })); localStorage.setItem('vp-speedmem.v1.o', JSON.stringify([id]));
  }, { id: ID });
  await boot();
  await p.waitForTimeout(1000);
  await require('./fake-saved-video.cjs')({ p, duration: 100, id: ID });
  await p.waitForTimeout(1200);

  const dl = p.waitForEvent('download', { timeout: 20000 }).catch(() => null);
  const carried = await p.evaluate(() => { const b = document.getElementById('carryVid13191'); if (!b) return 'no carry chip'; b.click(); return 'clicked'; });
  assert.equal(carried, 'clicked', 'the carry chip is on the card: ' + JSON.stringify(carried));
  const download = await dl;
  assert.ok(download, 'the carry chip wrote a file');
  const path = await download.path();
  const file = JSON.parse(fs.readFileSync(path, 'utf8'));
  assert.equal(file.id, ID, 'the file names the video it is for: ' + JSON.stringify(file.id));
  const rows = file.rows || {};
  const missing = SIX.filter((k) => !(k in rows));
  assert.deepEqual(missing, [], 'and carries a row for every store that had something: ' + JSON.stringify(Object.keys(rows)));

  // A second device: the stores are empty and the page is loaded fresh, so each module's own copy starts empty too - the
  // per-video store merges what this tab changed into what is stored, so a wipe under a running page would leave its base
  // holding the value and the restore would look like a no-op.
  await p.evaluate(({ six }) => { six.forEach((k) => { localStorage.removeItem(k); localStorage.removeItem(k + '.o'); }); }, { six: SIX });
  await p.reload();
  await p.waitForTimeout(1500);
  await p.setInputFiles('#bringVidFile13191', path);
  await p.waitForTimeout(2000);

  const back = await p.evaluate(({ id, six }) => {
    const out = {};
    six.forEach((k) => { const m = JSON.parse(localStorage.getItem(k) || '{}'); out[k] = m[id] === undefined ? 'absent' : m[id]; });
    out.orders = six.filter((k) => k !== 'vp-vmem.v1').map((k) => k + ':' + (JSON.parse(localStorage.getItem(k + '.o') || '[]').indexOf(id) >= 0));
    return out;
  }, { id: ID, six: SIX });

  assert.deepEqual(back['vp-rotmem.v1'], 90, 'the rotation came back: ' + JSON.stringify(back));
  assert.equal(back['vp-zoommem.v1'], 1.3, 'and the zoom: ' + JSON.stringify(back));
  assert.equal(back['vp-speedmem.v1'], 1.5, 'and the chip speed: ' + JSON.stringify(back));
  assert.ok(back['vp-abmem.v1'] && back['vp-abmem.v1'].a === 5, 'and the A-B loop: ' + JSON.stringify(back));
  assert.ok(back['vp-picmem.v1'] && back['vp-picmem.v1'].b === 1, 'and the picture look: ' + JSON.stringify(back));
  assert.ok(back['vp-vmem.v1'] && back['vp-vmem.v1'].speed === 1.25, 'and the per-video settings: ' + JSON.stringify(back));
  assert.ok(back.orders.every((x) => /:true$/.test(x)), 'and every order key came with it: ' + JSON.stringify(back.orders));

  assert.deepEqual(errors, []);
  console.log('PASS one video\'s memory is carried out to a file and brought back into all six stores, order keys included');
}).catch((e) => { console.error(e); process.exitCode = 1; });
