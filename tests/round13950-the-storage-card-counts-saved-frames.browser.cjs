// GUARD-BUDGET: 60 s - one boot, one frame through the gallery's own button, one card paint.
// Round 13950 (lane 13): the storage card's total counts saved frames, or says it cannot.
//
// The card walked localStorage only, so a device holding a frame gallery read "(10 entries - 4.8 KB)" - main measured one 22.7 KB
// frame present and the number never moved, and at the 60-frame cap a person holds about 1.4 MB the card cannot see. This guard
// takes a frame the way a person does (the gallery's own add button), asks the card to paint through the paint it already exposes
// for writers, and reads the header against the bytes the store actually holds.
const assert = require('node:assert/strict');
const path = require('node:path');

const KB = 1024;
function sizeOf(text) {
  const m = /([0-9.]+)\s?(KB|MB)\)/.exec(text || '');
  if (!m) return null;
  const n = parseFloat(m[1]);
  return m[2] === 'MB' ? n * 1024 * KB : n * KB;
}

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const head = () => p.evaluate(() => {
    const el = [...document.querySelectorAll('summary')].find((x) => /Manage app storage/.test(x.textContent || ''));
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : 'none';
  });
  const stored = () => p.evaluate(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('vp-frames.v1'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    try {
      const rows = await new Promise((res, rej) => { const t = db.transaction('frames', 'readonly'); const q = t.objectStore('frames').getAll(); t.oncomplete = () => res(q.result || []); t.onerror = t.onabort = () => rej(t.error); });
      return rows.reduce((n, r) => n + ((r && r.blob && r.blob.size) || 0), 0);
    } finally { db.close(); }
  });

  const before = await head();

  // the frame, through the button a person presses
  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.videoWidth > 0; },null,  { timeout: 25000 });
  await p.click('#lpGalSum285');
  await p.click('#lpGalAdd285');
  await p.waitForFunction(() => document.querySelectorAll('#lpGalGrid285 button').length > 0,null,  { timeout: 15000 });
  await p.waitForTimeout(800);
  const bytes = await stored();

  await p.evaluate(() => window.__vpStoragePaint298());
  await p.waitForTimeout(1500);
  const after = await head();

  console.log('before ' + JSON.stringify(before) + '\nstored ' + bytes + '\nafter ' + JSON.stringify(after));
  assert.ok(bytes > 0, 'the gallery really holds a frame: ' + bytes + ' bytes');
  const got = sizeOf(after);
  assert.ok(got !== null, 'the header carries a number: ' + JSON.stringify(after));
  assert.ok(got >= bytes * 0.9, 'the card counts the ' + bytes + ' bytes in the gallery: header says ' + JSON.stringify(after));
  assert.deepEqual(errors, []);
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
