// Round 16760 (w14): a second copy under the same name is a usable copy, not a broken row.
//
// Round 16756 stored a different file under the same key plus "#2", but read the timestamp from `f.modified`, which a
// File does not have: the meta carried modified null, validBundleMeta437 refused it, and the shelf showed the second
// copy as "Saved copy is missing or incomplete" with the count line saying "1 broken copy needs saving again" for a
// file that was stored whole.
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
      const dig = [];
      for (const b of (blobs.result || [])) {
        if (!(b instanceof Blob)) { dig.push(null); continue; }
        const d = await crypto.subtle.digest('SHA-256', await b.arrayBuffer());
        dig.push(Array.from(new Uint8Array(d)).map(x => x.toString(16).padStart(2, '0')).join(''));
      }
      const out = { metas: (meta.result || []).map(m => ({ id: m.id, modified: m.modified, size: m.size })), keys: keys.result || [], digests: dig };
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
const countLine = (p) => p.evaluate(() => ((document.getElementById('offlineCount432') || {}).textContent || '').replace(/\s+/g, ' ').trim());
const health = (p) => p.evaluate(() => Array.from(document.querySelectorAll('.offline-health437')).map(h => ({ hidden: !!h.hidden, text: (h.textContent || '').trim() })));
const settle = async (p, want) => { for (let i = 0; i < 40; i++) { const s = await status(p); if (s.indexOf(want) >= 0) return s; await new Promise(r => setTimeout(r, 250)); } return status(p); };

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await new Promise(r => setTimeout(r, 1500));
    const dA = await send(p, 7);
    await settle(p, 'Saved:');
    const dB = await send(p, 9);
    await settle(p, 'Saved:');
    await new Promise(r => setTimeout(r, 1500));
    const st = await shelf(p);
    assert.equal(st.metas.length, 2, 'both files are stored: ' + JSON.stringify(st.metas));
    assert.equal(new Set(st.keys).size, 2, 'the two copies have different ids: ' + JSON.stringify(st.keys));
    for (const m of st.metas) {
      assert.equal(typeof m.modified, 'number', 'every stored copy carries a numeric timestamp: ' + JSON.stringify(m));
      assert.equal(m.size, 2097152, 'every stored copy carries its size: ' + JSON.stringify(m));
    }
    assert.equal(st.digests.indexOf(dA) >= 0, true, 'the first file\'s bytes are stored');
    assert.equal(st.digests.indexOf(dB) >= 0, true, 'the second file\'s bytes are stored: ' + JSON.stringify(st.digests));
    const cnt = await countLine(p);
    assert.equal(/broken copy/.test(cnt), false, 'no copy is reported broken: ' + JSON.stringify(cnt));
    assert.equal(/Offline files: 2/.test(cnt), true, 'the count line counts both copies: ' + JSON.stringify(cnt));
    const rows = await p.evaluate(() => { const c = document.getElementById('offlineShelf432'); if (c) c.open = true; return true; });
    await new Promise(r => setTimeout(r, 400));
    const hs = await health(p);
    assert.equal(hs.length, 2, 'two rows are drawn: ' + JSON.stringify(hs));
    for (const h of hs) assert.equal(h.hidden, true, 'no row is drawn as broken: ' + JSON.stringify(h));
    await send(p, 7);
    await settle(p, 'Already saved:');
    await new Promise(r => setTimeout(r, 1200));
    const st2 = await shelf(p);
    assert.equal(st2.metas.length, 2, 'a repeat of a stored file adds no third copy: ' + JSON.stringify(st2.metas));
  });
})().catch(e => { console.error(e && e.stack || e); process.exit(1); });
