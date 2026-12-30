// Round 16756 (w14): a different file under the same name is saved, not called "already saved".
//
// Measured on the shelf before this round: a 2 MB video saved, then a DIFFERENT 2 MB file with the same name, size and
// lastModified - the status said "Already saved: 1" and the store still held the first file's bytes. The shelf would
// play the old file while the person was told the new one was saved.
// GUARD-BUDGET: 90 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const LM = 1700000000000;

const shelf = (p) => p.evaluate(() => new Promise((res, rej) => {
  const rq = indexedDB.open('vp-offline-media432.v1');
  rq.onerror = () => rej(String(rq.error));
  rq.onsuccess = () => {
    const db = rq.result;
    const t = db.transaction(['meta', 'files'], 'readonly');
    const meta = t.objectStore('meta').getAll(), keys = t.objectStore('files').getAllKeys(), blobs = t.objectStore('files').getAll();
    t.oncomplete = async () => {
      const digests = [];
      for (const b of (blobs.result || [])) {
        if (!(b instanceof Blob)) { digests.push(null); continue; }
        const d = await crypto.subtle.digest('SHA-256', await b.arrayBuffer());
        digests.push(Array.from(new Uint8Array(d)).map(x => x.toString(16).padStart(2, '0')).join(''));
      }
      const out = { metas: (meta.result || []).map(m => ({ id: m.id, name: m.name, size: m.size })), keys: keys.result || [], digests };
      db.close(); res(out);
    };
    t.onerror = () => rej(String(t.error));
  };
}));

const send = (p, fill) => p.evaluate(async ({ fill, LM }) => {
  const bytes = new Uint8Array(2 * 1024 * 1024); bytes.fill(fill);
  const f = new File([bytes], 'p.mp4', { type: 'video/mp4', lastModified: LM });
  const dt = new DataTransfer(); dt.items.add(f);
  const input = document.getElementById('offlineFiles432');
  input.files = dt.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  const d = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(d)).map(x => x.toString(16).padStart(2, '0')).join('');
}, { fill, LM });

const status = (p) => p.evaluate(() => ((document.getElementById('offlineStatus432') || {}).textContent || '').replace(/\s+/g, ' ').trim());
const settle = async (p, want) => {
  for (let i = 0; i < 40; i++) {
    const s = await status(p);
    if (s.indexOf(want) >= 0) return s;
    await new Promise(r => setTimeout(r, 250));
  }
  return status(p);
};

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await new Promise(r => setTimeout(r, 1500));
    const dA = await send(p, 7);
    const s1 = await settle(p, 'Saved:');
    const st1 = await shelf(p);
    assert.equal(st1.metas.length, 1, 'the first file is one copy: ' + JSON.stringify(st1.metas));
    assert.deepEqual(st1.digests, [dA], 'the stored bytes are the first file: ' + JSON.stringify(st1.digests));
    assert.equal(/Saved: 1/.test(s1), true, 'the first save says it saved one: ' + JSON.stringify(s1));

    const dB = await send(p, 9);
    const s2 = await settle(p, 'Saved:');
    await new Promise(r => setTimeout(r, 1200));
    const s2b = await status(p);
    const st2 = await shelf(p);
    assert.equal(/Already saved: 1/.test(s2b), false,
      'a different file under the same name must not be called already saved: ' + JSON.stringify(s2b));
    assert.equal(st2.metas.length, 2, 'both files are stored: ' + JSON.stringify(st2.metas));
    assert.equal(new Set(st2.keys).size, 2, 'the two copies have different ids: ' + JSON.stringify(st2.keys));
    assert.equal(st2.digests.indexOf(dB) >= 0, true, 'the second file\'s bytes reached the shelf: ' + JSON.stringify(st2.digests));
    assert.equal(st2.digests.indexOf(dA) >= 0, true, 'the first file\'s bytes are still there: ' + JSON.stringify(st2.digests));

    await send(p, 7);
    await settle(p, 'Already saved:');
    await new Promise(r => setTimeout(r, 1200));
    const s3 = await status(p);
    const st3 = await shelf(p);
    assert.equal(/Already saved: 1/.test(s3), true, 'the same file again is still answered as already saved: ' + JSON.stringify(s3));
    assert.equal(st3.metas.length, 2, 'a repeat of a stored file adds no third copy: ' + JSON.stringify(st3.metas));
  });
})().catch(e => { console.error(e && e.stack || e); process.exit(1); });
