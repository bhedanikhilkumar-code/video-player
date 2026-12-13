/* Round 8128 (w2): round 8127 made the storage line tell the truth about the bytes saved in IndexedDB,
   and left the person holding a number they could not act on. The card's Clear chips only ever remove
   vp- keys from localStorage, so two megabytes of saved offline files showed up in the total and had
   no route out of the card at all - the same complaint the card was built to answer ("the only fix on
   offer was wiping everything"), one layer down.
   What each surface already offers, checked before writing any of this: the Offline file shelf card
   removes a copy per file, behind a confirm; the frame gallery clears its frames and deletes one at a
   time; the storage card lists and clears the vp- lists. So the missing thing was not a control - it
   was the sentence telling a person where the control lives. Two places that delete the same bytes
   would be worse than one that cannot, because the person has to work out which is authoritative.
   So this test asserts a pointer and not a button: the line names both surfaces, and the storage card
   grows no second way to delete the same bytes. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  const state = await p.evaluate(async () => {
    // Two megabytes on the app's own offline shelf, the way "Save device files offline" does.
    const db = await new Promise((res, rej) => { const r = indexedDB.open('vp-offline-media432.v1', 1); r.onupgradeneeded = () => { r.result.createObjectStore('meta', { keyPath: 'id' }); r.result.createObjectStore('files'); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const blob = new Blob([new Uint8Array(2 * 1024 * 1024)], { type: 'video/mp4' });
    await new Promise((res, rej) => { const tx = db.transaction(['meta', 'files'], 'readwrite'); tx.objectStore('meta').put({ id: 'probe8128', name: 'probe.mp4', size: blob.size, type: 'video/mp4', modified: 1, added: Date.now() }); tx.objectStore('files').put(blob, 'probe8128'); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
    db.close();
    await new Promise((r) => setTimeout(r, 900));
    (window.__relang || []).forEach((f) => { try { f(); } catch (e) {} });
    await new Promise((r) => setTimeout(r, 1200));
    const where = document.getElementById('dataWhere8128');
    const card = document.getElementById('storageCard298');
    return {
      total: document.getElementById('dataSize').textContent,
      exists: !!where,
      tag: where ? where.tagName.toLowerCase() : '',
      hidden: where ? where.hidden : null,
      text: where ? where.textContent : '',
      buttonsInCard: card ? card.querySelectorAll('button').length : 0,
      // Every button the card owns must still be a Clear chip for a vp- key, never a delete of stored files.
      labels: card ? [...card.querySelectorAll('button')].map((b) => (b.getAttribute('aria-label') || b.textContent || '').trim()) : [],
    };
  });

  assert.ok(state.exists, 'the storage card says where saved files are removed');
  assert.equal(state.tag, 'p', 'it is a line of text, not a control: ' + state.tag);
  assert.equal(state.hidden, false, 'it shows once there are saved bytes in IndexedDB: ' + state.total);
  assert.match(state.text, /Offline file shelf/, 'it names the shelf card: ' + state.text);
  assert.match(state.text, /frame gallery/, 'it names the frame gallery: ' + state.text);
  // The pointer must not become a second delete path: the card still offers only its Clear chips.
  for (const label of state.labels) {
    assert.ok(/^Clear|^Tap again to clear/.test(label), 'the card gained a control that is not a Clear chip: ' + label);
  }
  assert.deepEqual(errors, []);
  console.log('PASS the storage card points at where saved files are removed: "' + state.text + '" with ' + state.buttonsInCard + ' Clear chips and no second delete path');
}).catch((e) => { console.error(e); process.exitCode = 1; });
