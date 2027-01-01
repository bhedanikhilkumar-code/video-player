// Round 15531 (w29): the storage card's line names the app's own offline copies at boot.
//
// Measured on the base: four 1 MB copies in vp-offline-media432.v1 (meta rows exactly the shape validBundleMeta437 accepts,
// blobs matching their sizes), one more meta row whose blob is gone, then a fresh load. The Settings card read
// "App data on this device: 4.1 KB - other browser storage for this site: 4.2 MB" - no "saved files and frames" part, and
// the app's own 4 MB named as the browser's other storage. Opening the offline shelf card afterwards painted
// "Offline files: 4 - 4.0 MB of 250 MB" on the same screen: two surfaces, one fact, 4 MB apart, and the wrong owner.
//
// The guard pins, on a fresh load with the shelf card never opened: the shelf total is published (4194304), the line names
// "saved files and frames: 4.0 MB", whatever it calls other browser storage is under 1 MB, and the shelf card counts the
// same four copies. The meta row whose blob is gone must not be counted by either surface.
// GUARD-BUDGET: 180 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const MB = 1048576;
const TOTAL = 4 * MB;

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.evaluate(async (MB) => {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-lang-offer.v1', '1');
      const db = await new Promise((res, rej) => {
        const r = indexedDB.open('vp-offline-media432.v1', 1);
        r.onupgradeneeded = () => {
          const d = r.result;
          if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'id' });
          if (!d.objectStoreNames.contains('files')) d.createObjectStore('files');
        };
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      const tx = db.transaction(['meta', 'files'], 'readwrite');
      const m = tx.objectStore('meta'), f = tx.objectStore('files');
      for (let i = 0; i < 4; i++) {
        const name = 'clip' + i + '.mp4', size = MB, modified = 1700000000000 + i;
        const id = JSON.stringify([name, size, modified]);
        m.put({ id, name, size, modified, type: 'video/mp4' });
        f.put(new Blob([new Uint8Array(size)], { type: 'video/mp4' }), id);
      }
      const goneName = 'gone.mp4', goneSize = MB, goneMod = 1700000009999;
      m.put({ id: JSON.stringify([goneName, goneSize, goneMod]), name: goneName, size: goneSize, modified: goneMod, type: 'video/mp4' });
      await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
      db.close();
    }, MB);

    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => {
      const e = document.getElementById('dataSize');
      return !!e && /App data on this device/.test(e.textContent || '');
    }, null, { timeout: 40000 });

    const read = () => p.evaluate(() => {
      const e = document.getElementById('dataSize');
      return {
        line: e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '',
        bytes: Number(window.__vpShelfBytes432) || 0,
        copies: Number(window.__vpShelfCopies432) || 0,
      };
    });

    let r = await read();
    try {
      await p.waitForFunction((t) => (Number(window.__vpShelfBytes432) || 0) === t, TOTAL, { timeout: 20000 });
    } catch (e) { /* read the state below and fail on the number */ }
    r = await read();

    assert.equal(r.bytes, TOTAL, 'the shelf total is published on a fresh load, without opening the shelf card: ' + JSON.stringify(r));
    assert.equal(r.copies, 4, 'four usable copies, the row whose blob is gone is not one of them: ' + JSON.stringify(r));
    assert.match(r.line, /saved files and frames: 4\.0 MB/, 'the storage line names the app\'s own copies: ' + JSON.stringify(r));
    const other = /other browser storage for this site: ([0-9.]+) (KB|MB)/.exec(r.line);
    if (other) {
      const n = parseFloat(other[1]) * (other[2] === 'MB' ? MB : 1024);
      assert.ok(n < MB, 'the app\'s own 4 MB is not called other browser storage: ' + JSON.stringify(r));
    }

    await p.evaluate(() => {
      const d = document.getElementById('offlineShelf432');
      if (d) { const s = d.querySelector('summary'); if (s) s.click(); }
    });
    await p.waitForTimeout(1500);
    const card = await p.evaluate(() => {
      const e = document.getElementById('offlineCount432');
      return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '';
    });
    assert.match(card, /Offline files: 4 .* of 250 MB/, 'the shelf card counts the same four copies: ' + JSON.stringify(card));

    console.log('PASS storage-line-names-shelf: on a fresh load the line reads "saved files and frames: 4.0 MB", nothing calls the app\'s own copies other browser storage, and the shelf card agrees at 4');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
