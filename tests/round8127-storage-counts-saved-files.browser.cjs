/* Round 8127 (w2): the storage card's total counted the vp- lists in localStorage and, since round 460,
   the cached app shell - and nothing else. But the three biggest things the app can hold live in
   IndexedDB: the offline file shelf (up to 20 files, 250 MB by its own limit), the frame gallery and
   the remembered-file handles. None of it was asked for, so the line a person reads before deciding
   whether to clear something said "App data on this device: 3.9 KB" while two megabytes of saved
   offline files sat on the device.
   Measured before the fix, live, on this page: panel "3.9 KB" both before and after writing 2 MB into
   the app's own offline shelf, while navigator.storage.estimate() went from 147456 to 2318336 bytes -
   all of it IndexedDB. The number was out by more than a thousand times, in the one place a person
   looks to decide whether to free space.
   After the fix the line names IndexedDB beside the caches, and this test drives the three states that
   matter: what it reads with the shelf empty, what it reads with two megabytes on the shelf, and that
   it comes back down when the files are removed. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  // Sizes are printed as "3.9 KB" and "2.2 MB"; turn every figure on the line into bytes and add them,
  // because the line is now the lists plus each extra part it can name.
  const readLine = () => p.evaluate(async () => {
    (window.__relang || []).forEach((f) => { try { f(); } catch (e) {} });
    await new Promise((r) => setTimeout(r, 1200));
    const text = document.getElementById('dataSize').textContent;
    const parts = [...text.matchAll(/([\d.]+)\s*(KB|MB)/g)].map((m) => Number(m[1]) * (m[2] === 'MB' ? 1048576 : 1024));
    const est = await navigator.storage.estimate();
    return { text, total: parts.reduce((a, b) => a + b, 0), parts: parts.length, indexedDB: Number((est.usageDetails || {}).indexedDB || 0) };
  });

  const putShelf = (bytes) => p.evaluate(async (n) => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('vp-offline-media432.v1', 1); r.onupgradeneeded = () => { r.result.createObjectStore('meta', { keyPath: 'id' }); r.result.createObjectStore('files'); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const blob = new Blob([new Uint8Array(n)], { type: 'video/mp4' });
    await new Promise((res, rej) => { const tx = db.transaction(['meta', 'files'], 'readwrite'); tx.objectStore('meta').put({ id: 'probe8127', name: 'probe.mp4', size: blob.size, type: 'video/mp4', modified: 1, added: Date.now() }); tx.objectStore('files').put(blob, 'probe8127'); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
    db.close();
    await new Promise((r) => setTimeout(r, 900));
  }, bytes);

  const dropShelf = () => p.evaluate(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('vp-offline-media432.v1', 1); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    await new Promise((res, rej) => { const tx = db.transaction(['meta', 'files'], 'readwrite'); tx.objectStore('meta').delete('probe8127'); tx.objectStore('files').delete('probe8127'); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
    db.close();
    await new Promise((r) => setTimeout(r, 900));
  });

  const empty = await readLine();
  await putShelf(2 * 1024 * 1024);
  const loaded = await readLine();

  assert.ok(loaded.indexedDB > 1500000, 'the browser reports the saved files: ' + loaded.indexedDB + ' bytes in IndexedDB');
  assert.ok(loaded.total > empty.total + 1000000,
    'the line moves when two megabytes are saved offline: "' + empty.text + '" -> "' + loaded.text + '"');
  // The number it prints has to be the number that is really there, to the tenth of a megabyte the
  // line rounds to - not merely bigger than before.
  assert.ok(Math.abs(loaded.total - (empty.total - empty.indexedDB + loaded.indexedDB)) < 300000,
    'the line accounts for the saved files rather than a fraction of them: printed ' + Math.round(loaded.total) +
    ' bytes, browser reports ' + loaded.indexedDB + ' in IndexedDB');

  await dropShelf();
  const after = await readLine();
  assert.ok(after.total < empty.total + 600000,
    'the line comes back down when the saved files are removed: "' + after.text + '"');

  assert.deepEqual(errors, []);
  console.log('PASS the storage line counts saved offline files: empty "' + empty.text + '", with 2 MB "' + loaded.text + '", removed "' + after.text + '"');
}).catch((e) => { console.error(e); process.exitCode = 1; });
