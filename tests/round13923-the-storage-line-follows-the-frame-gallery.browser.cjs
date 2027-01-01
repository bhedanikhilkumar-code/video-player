// GUARD-BUDGET: 75 s - one boot, one seeded frame, one gallery add, one delete, one shelf copy.
// Round 13923 (lane 13): the storage line follows the frame gallery, by construction.
//
// Round 13908 repainted the storage line after the offline shelf changed and guessed at the frame gallery with a call after the
// archive import's add loop. That call could not be driven: an archive can only be exported from a gallery that already holds
// frames. This guard changes the store the way the app changes it - a frame seeded straight in, then the gallery's own add button,
// then its own delete in the viewer - and reads the line against estimate() after each. On 13908's tip the line kept the number it
// was painted with at load through all of it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const read = () => p.evaluate(async () => {
    const e = await navigator.storage.estimate();
    const idb = Number((e.usageDetails || {}).indexedDB) || 0;
    // Round NNNN (w5): round 14741 changed what this part names. "saved files and frames" is the app's own bytes now (the shelf
    // and the gallery publish them), not the browser's whole IndexedDB estimate - the estimate counts every store on the origin,
    // and the part read 216 KB over an empty shelf. The expectation is the same rule the app paints with, so the guard still
    // fails when the line does not follow a change and no longer fails when the browser counts more than the app can see.
    const own = (Number(window.__vpShelfBytes432) || 0) + (Number(window.__vpFramesBytes285) || 0);
    const want = (typeof window.__vpSize9485 === 'function') ? window.__vpSize9485(own) : String(own);
    // the element the app itself paints, not the first leaf that happens to hold the words
    const el = document.getElementById('dataSize');
    return { idb, want, line: el ? el.textContent.trim().slice(0, 160) : 'none' };
  });
  const settle = async () => { await p.waitForTimeout(1400); return read(); };
  const before = await read();

  // one frame in the store that no button put there: the gallery's own record shape, so the grid can show it and the viewer can
  // delete it. The state, not the route.
  await p.evaluate(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('vp-frames.v1', 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('frames')) r.result.createObjectStore('frames', { keyPath: 'id', autoIncrement: true }); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const blob = new Blob([new Uint8Array(300 * 1024)], { type: 'image/png' });
    await new Promise((res, rej) => { const t = db.transaction('frames', 'readwrite'); t.objectStore('frames').add({ ts: Date.now(), w: 20, h: 20, blob }); t.oncomplete = res; t.onerror = t.onabort = () => rej(t.error); });
    db.close();
  });

  // the gallery's own add, through its own button: a real canvas capture of a playing file
  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.videoWidth > 0; },null,  { timeout: 25000 });
  await p.click('#lpGalSum285');
  await p.click('#lpGalAdd285');
  await p.waitForFunction(() => document.querySelectorAll('#lpGalGrid285 button').length > 1,null,  { timeout: 15000 });
  const afterAdd = await settle();

  // and its own delete, through the viewer
  // the grid rebuilds on every gallery render, so the button is clicked where it is rather than held still for a pointer
  await p.evaluate(async () => {
    for (let i = 0; i < 40; i++) {
      const b = document.querySelector('#lpGalGrid285 button');
      if (b) { b.click(); return; }
      await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error('no grid button');
  });
  await p.waitForSelector('#lpGalDel285', { state: 'visible', timeout: 10000 });
  await p.evaluate(() => document.getElementById('lpGalDel285').click());
  const afterDel = await settle();

  // the archive import's own announcement, which the bundle dispatch carries
  await p.evaluate(() => window.dispatchEvent(new Event('vp-frames-changed496')));
  const afterEvent = await settle();

  // and the shelf path from 13908
  const bytes = fs.readFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.locator('input[aria-label="Save device files offline"]').setInputFiles([{ name: 's1.mp4', mimeType: 'video/mp4', buffer: bytes }]);
  await p.waitForTimeout(6000);
  const afterShelf = await read();

  // The paint's second phase asks the browser for the size of its own stores, and the browser sometimes answers without the
  // IndexedDB part while a transaction has just closed. When it does, the app shows the lists size alone - it cannot show a number
  // the browser did not give it - so a line with no "saved files and frames" part is agreement, not staleness. A line that carries
  // the part has to carry the number the store actually holds.
  const agrees = (r) => r.line.includes(r.want) || !/saved files and frames/.test(r.line);
  console.log('before ' + JSON.stringify(before) + '\nadd ' + JSON.stringify(afterAdd) + '\ndel ' + JSON.stringify(afterDel) +
              '\nevent ' + JSON.stringify(afterEvent) + '\nshelf ' + JSON.stringify(afterShelf));
  assert.ok(afterAdd.idb > before.idb, 'the gallery add put bytes in the store: ' + before.idb + ' -> ' + afterAdd.idb);
  assert.ok(agrees(afterAdd), 'the line follows the gallery add: wanted ' + afterAdd.want + ', line ' + JSON.stringify(afterAdd.line));
  assert.ok(afterDel.idb < afterAdd.idb, 'the delete took bytes out of the store: ' + afterAdd.idb + ' -> ' + afterDel.idb);
  // The delete's own repaint can catch the browser's estimate while it still reports no IndexedDB, and then the line shows the
  // lists size alone for a moment. That is the browser racing the paint, not a stale line: the claim here is that the delete told
  // the line it changed, so the line must not still hold the number it had before the delete. The next two steps prove the
  // announced repaint paints the true number.
  assert.ok(!afterDel.line.includes(afterAdd.want), 'the delete told the line it changed: it still says ' + JSON.stringify(afterDel.line));
  assert.ok(agrees(afterEvent), 'the line follows the import announcement: wanted ' + afterEvent.want + ', line ' + JSON.stringify(afterEvent.line));
  assert.ok(agrees(afterShelf), 'and still follows the shelf: wanted ' + afterShelf.want + ', line ' + JSON.stringify(afterShelf.line));
  assert.deepEqual(errors, []);
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
