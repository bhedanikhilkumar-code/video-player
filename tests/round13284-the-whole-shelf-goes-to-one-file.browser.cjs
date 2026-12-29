// Round 13284 (w3-storage): the whole shelf goes to one file, and comes back whole.
//
// Today a person moving to another browser carries one video at a time: round 13191's "Carry this video's memory" writes a
// file for the playing video only, so forty remembered videos are forty presses and forty files. There is no file that
// carries the shelf.
//
// What the guard drives: the export chip (with the browser's own blob kept), the six stores cleared as if this were another
// device, the import chip fed the very file the export produced, and then three files that must be refused - one the device
// cannot store all of, one that is not a shelf at all, one written in a shape this app does not know. It requires every
// remembered id back with its own rows and its place in the order keys, the file to say which shape it was written in, and
// every refusal to say what happened instead of claiming success - a partial import names the video that did not come in,
// because that is the one the person has to carry by hand.
//
// GUARD-BUDGET: 180 s - one boot, one export, one clear, four imports.
const assert = require('node:assert/strict');

const A = 'shelfAA0001', B = 'shelfBB0002', C = 'shelfCC0003', D = 'shelfDD0004', E = 'shelfEE0005';
const SIX = ['vp-vmem.v1', 'vp-abmem.v1', 'vp-rotmem.v1', 'vp-picmem.v1', 'vp-zoommem.v1', 'vp-speedmem.v1'];

async function toastText(p) {
  return p.evaluate(() => {
    const el = document.getElementById('vpToast');
    return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });
}

// A note is shown for a couple of seconds and can be displaced by another one, so the guard waits for the sentence it is
// about instead of reading the line once and calling a missing note a wrong one.
async function waitNote(p, re, ms) {
  try {
    await p.waitForFunction((src) => new RegExp(src).test(String((document.getElementById('vpToast') || {}).textContent || '')), re, { timeout: ms || 6000 });
  } catch (e) {}
  return toastText(p);
}
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(({ a, b, c, d }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [], hist: [] }));
    // Four remembered videos, each remembered for something of its own, and the order keys that decide eviction.
    localStorage.setItem('vp-vmem.v1', JSON.stringify({ [a]: { speed: 1.25, vol: 0.4, ts: 1 }, [d]: { speed: 2, vol: 0.9, ts: 2 } }));
    localStorage.setItem('vp-rotmem.v1', JSON.stringify({ [a]: 90, [b]: 135, [c]: 180 }));
    localStorage.setItem('vp-rotmem.v1.o', JSON.stringify([c, b, a]));
    localStorage.setItem('vp-speedmem.v1', JSON.stringify({ [a]: 1.5, [b]: 1.75 }));
    localStorage.setItem('vp-speedmem.v1.o', JSON.stringify([b, a]));
    localStorage.setItem('vp-zoommem.v1', JSON.stringify({ [c]: 1.3 }));
    localStorage.setItem('vp-zoommem.v1.o', JSON.stringify([c]));
    localStorage.setItem('vp-abmem.v1', JSON.stringify({ [d]: { a: 5, b: 10 } }));
    localStorage.setItem('vp-abmem.v1.o', JSON.stringify([d]));
    localStorage.setItem('vp-picmem.v1', JSON.stringify({ [b]: { b: 1, c: 1, s: 1 } }));
    localStorage.setItem('vp-picmem.v1.o', JSON.stringify([b]));
  }, { a: A, b: B, c: C, d: D });
  await boot();
  await p.waitForTimeout(1200);

  const chips = await p.evaluate(() => ({
    carry: !!document.querySelector('.vp-shelf-carry'),
    bring: !!document.querySelector('.vp-shelf-bring'),
    picker: !!document.querySelector('input.vp-shelf-bring-file[type=file]'),
  }));
  assert.ok(chips.carry && chips.bring && chips.picker,
    'the card offers one file for the whole shelf, not only one video at a time: ' + JSON.stringify(chips));

  // Press the export chip, keeping the blob the browser was handed instead of letting a download start.
  const file = await p.evaluate(async () => {
    const blobs = [];
    const realCreate = URL.createObjectURL;
    const realClick = HTMLAnchorElement.prototype.click;
    URL.createObjectURL = function (bl) { blobs.push(bl); return 'blob:stub'; };
    HTMLAnchorElement.prototype.click = function () {};
    try { document.querySelector('.vp-shelf-carry').click(); }
    finally { URL.createObjectURL = realCreate; HTMLAnchorElement.prototype.click = realClick; }
    if (!blobs.length) return { err: 'the chip produced no file' };
    return { text: await blobs[0].text() };
  });
  assert.ok(file && !file.err, 'the shelf goes out as a file: ' + JSON.stringify(file && file.err));

  let parsed = null;
  try { parsed = JSON.parse(file.text); } catch (e) { parsed = null; }
  assert.ok(parsed && parsed.vp === 1 && parsed.kind === 'shelf' && Array.isArray(parsed.items),
    'the file says it carries a shelf: ' + JSON.stringify(file.text).slice(0, 240));
  assert.equal(parsed.ver, 1,
    'and the shape it was written in, so a later version can refuse it instead of guessing: ' + JSON.stringify(parsed.ver));
  const idsOut = parsed.items.map((x) => x && x.id).sort();
  assert.deepEqual(idsOut, [A, B, C, D].sort(),
    'every remembered video is in it, each with its own rows: ' + JSON.stringify(idsOut));

  // Another device: the six stores are empty, and the page is loaded fresh, because a live page keeps its own copy of these
  // stores in memory and would not write back an id it believes it already holds.
  await p.evaluate(({ six }) => {
    six.forEach((k) => { localStorage.removeItem(k); localStorage.removeItem(k + '.o'); });
  }, { six: SIX });
  await boot();
  await p.waitForTimeout(1200);

  const brought = await p.evaluate(async ({ text }) => {
    const input = document.querySelector('input.vp-shelf-bring-file[type=file]');
    const dt = new DataTransfer();
    dt.items.add(new File([text], 'video-memories.json', { type: 'application/json' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change'));
    return 'dispatched';
  }, { text: file.text });
  assert.equal(brought, 'dispatched', 'the import chip takes the file: ' + JSON.stringify(brought));
  await p.waitForTimeout(1200);

  const back = await p.evaluate(({ a, b, c, d, six }) => {
    const out = {};
    [a, b, c, d].forEach((id) => {
      out[id] = {};
      six.forEach((k) => { const m = JSON.parse(localStorage.getItem(k) || '{}'); out[id][k] = m[id] === undefined ? 'absent' : m[id]; });
    });
    return {
      rows: out,
      rotOrder: JSON.parse(localStorage.getItem('vp-rotmem.v1.o') || '[]'),
      speedOrder: JSON.parse(localStorage.getItem('vp-speedmem.v1.o') || '[]'),
      toast: (document.getElementById('vpToast') || {}).textContent || '',
    };
  }, { a: A, b: B, c: C, d: D, six: SIX });

  assert.deepEqual(back.rows[A], { 'vp-vmem.v1': { speed: 1.25, vol: 0.4, ts: 1 }, 'vp-abmem.v1': 'absent', 'vp-rotmem.v1': 90, 'vp-picmem.v1': 'absent', 'vp-zoommem.v1': 'absent', 'vp-speedmem.v1': 1.5 },
    'the first video came back with exactly its own rows: ' + JSON.stringify(back.rows[A]));
  assert.deepEqual(back.rows[B], { 'vp-vmem.v1': 'absent', 'vp-abmem.v1': 'absent', 'vp-rotmem.v1': 135, 'vp-picmem.v1': { b: 1, c: 1, s: 1 }, 'vp-zoommem.v1': 'absent', 'vp-speedmem.v1': 1.75 },
    'and so did the second: ' + JSON.stringify(back.rows[B]));
  assert.deepEqual(back.rows[C], { 'vp-vmem.v1': 'absent', 'vp-abmem.v1': 'absent', 'vp-rotmem.v1': 180, 'vp-picmem.v1': 'absent', 'vp-zoommem.v1': 1.3, 'vp-speedmem.v1': 'absent' },
    'and the third: ' + JSON.stringify(back.rows[C]));
  assert.deepEqual(back.rows[D], { 'vp-vmem.v1': { speed: 2, vol: 0.9, ts: 2 }, 'vp-abmem.v1': { a: 5, b: 10 }, 'vp-rotmem.v1': 'absent', 'vp-picmem.v1': 'absent', 'vp-zoommem.v1': 'absent', 'vp-speedmem.v1': 'absent' },
    'and the fourth, which only ever had a settings row and an A-B row: ' + JSON.stringify(back.rows[D]));

  // The order keys travel with the values, or the next save on this device evicts the wrong video.
  assert.deepEqual(back.rotOrder, [C, B, A], 'the rotation order came back as it went out: ' + JSON.stringify(back.rotOrder));
  assert.deepEqual(back.speedOrder, [B, A], 'and so did the speed order: ' + JSON.stringify(back.speedOrder));

  const said = await waitNote(p, 'Brought 4 video memories');
  assert.ok(/Brought 4 video memories/.test(said), 'and the note says how many came in: ' + JSON.stringify(said));

  // A device that will not store all of it says so instead of claiming the shelf came in.
  await p.evaluate(() => {
    const real = localStorage.setItem.bind(localStorage);
    window.__realSetShelf = real;
    localStorage.setItem = function (k, v) {
      if (k === 'vp-zoommem.v1') { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; }
      return real(k, v);
    };
  });
  const refused = await p.evaluate(async ({ e }) => {
    const one = { vp: 1, kind: 'shelf', ver: 1, at: Date.now(), items: [{ vp: 1, id: e, at: Date.now(), rows: { 'vp-zoommem.v1': 1.9, 'vp-rotmem.v1': 45 } }] };
    const input = document.querySelector('input.vp-shelf-bring-file[type=file]');
    const dt = new DataTransfer();
    dt.items.add(new File([JSON.stringify(one)], 'part.json', { type: 'application/json' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change'));
    return 'dispatched';
  }, { e: E });
  assert.equal(refused, 'dispatched', 'a second file goes in: ' + JSON.stringify(refused));
  await p.waitForTimeout(1000);

  const partial = await p.evaluate(({ e }) => {
    const rot = JSON.parse(localStorage.getItem('vp-rotmem.v1') || '{}');
    const zoom = JSON.parse(localStorage.getItem('vp-zoommem.v1') || '{}');
    return { rot: rot[e] === undefined ? 'absent' : rot[e], zoom: zoom[e] === undefined ? 'absent' : zoom[e], rotAll: JSON.stringify(rot), zoomAll: JSON.stringify(zoom), toast: (document.getElementById('vpToast') || {}).textContent || '' };
  }, { e: E });
  assert.equal(partial.rot, 45, 'the row this device could store landed: ' + JSON.stringify({ rot: partial.rot, rotAll: partial.rotAll, zoomAll: partial.zoomAll, toast: partial.toast }));
  assert.equal(partial.zoom, 'absent', 'the row it refused did not: ' + JSON.stringify(partial.zoom));
  const saidPart = await waitNote(p, 'would not store');
  assert.ok(/would not store/.test(saidPart), 'and the note says what did not fit instead of claiming it all came in: ' + JSON.stringify(saidPart));
  assert.ok(saidPart.indexOf(E) >= 0, 'and it names the video that did not come in, so it can be carried by hand: ' + JSON.stringify(saidPart));
  await p.evaluate(() => { if (window.__realSetShelf) localStorage.setItem = window.__realSetShelf; });

  // A file that is not a shelf is refused with its own sentence, and changes nothing.
  const beforeBad = await p.evaluate(({ six }) => six.map((k) => localStorage.getItem(k) + '|' + localStorage.getItem(k + '.o')).join('~'), { six: SIX });
  await p.evaluate(async () => {
    const perVideo = { vp: 1, id: 'shelfAA0001', at: Date.now(), rows: { 'vp-rotmem.v1': 1 } };
    const input = document.querySelector('input.vp-shelf-bring-file[type=file]');
    const dt = new DataTransfer();
    dt.items.add(new File([JSON.stringify(perVideo)], 'one-video.json', { type: 'application/json' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change'));
  });
  await p.waitForTimeout(1000);
  const bad = await p.evaluate(({ six }) => ({
    toast: (document.getElementById('vpToast') || {}).textContent || '',
    after: six.map((k) => localStorage.getItem(k) + '|' + localStorage.getItem(k + '.o')).join('~'),
  }), { six: SIX });
  const saidBad = await waitNote(p, 'does not carry a shelf');
  assert.ok(/does not carry a shelf/.test(saidBad), 'one video\'s file is refused as a shelf, with a sentence: ' + JSON.stringify(saidBad));
  assert.equal(bad.after, beforeBad, 'and a refused file changes nothing: ' + JSON.stringify(bad.after).slice(0, 200));

  // A file from a shape this app does not know is refused rather than guessed at - the version is the one thing that has to
  // be in the file now, so a later format can change without this import writing half of it.
  await p.evaluate(async () => {
    const future = { vp: 1, kind: 'shelf', ver: 2, at: Date.now(), items: [{ vp: 1, id: 'shelfFF0006', at: Date.now(), rows: { 'vp-rotmem.v1': 12 } }] };
    const input = document.querySelector('input.vp-shelf-bring-file[type=file]');
    const dt = new DataTransfer();
    dt.items.add(new File([JSON.stringify(future)], 'future.json', { type: 'application/json' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change'));
  });
  await p.waitForTimeout(1000);
  const unknown = await p.evaluate(({ six }) => ({
    toast: (document.getElementById('vpToast') || {}).textContent || '',
    after: six.map((k) => localStorage.getItem(k) + '|' + localStorage.getItem(k + '.o')).join('~'),
  }), { six: SIX });
  const saidUnknown = await waitNote(p, 'version');
  assert.ok(/version/.test(saidUnknown), 'a file from an unknown version is refused by name, not half-read: ' + JSON.stringify(saidUnknown));
  assert.equal(unknown.after, beforeBad, 'and it writes nothing: ' + JSON.stringify(unknown.after).slice(0, 200));

  assert.deepEqual(errors, []);
  console.log('PASS the whole shelf goes to one file and comes back whole, and a device that refuses part of it says so');
}).catch((e) => { console.error(e); process.exitCode = 1; });
