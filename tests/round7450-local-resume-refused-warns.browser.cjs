// Run: node tests/round7450-local-resume-refused-warns.browser.cjs
// Round 7450: the local player's resume write sat in an empty catch, so on a full device the
// position it promised to remember was gone at the next open with no word at all. It now shows
// the same storage note every other store shows.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  // the stub has to be installed after the page loads, or the reload drops it
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-lp-pos.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  const loaded = await p.evaluate(async () => {
    function wav(seconds) {
      const sr = 8000, n = Math.floor(sr * seconds), bytes = 44 + n * 2;
      const b = new ArrayBuffer(bytes), v = new DataView(b);
      const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
      w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
      v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
      w(36, 'data'); v.setUint32(40, n * 2, true);
      for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.sin(i / 8) * 8000, true);
      return b;
    }
    const f = new File([wav(30)], 'clip7450.wav', { type: 'audio/wav', lastModified: 1700000000000 });
    const input = document.getElementById('lpFile');
    const dt = new DataTransfer();
    dt.items.add(f);
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    const t0 = Date.now();
    const vid = document.getElementById('lpVideo');
    while (Date.now() - t0 < 8000) {
      if (vid && isFinite(vid.duration) && vid.duration > 0) {
        vid.currentTime = 3;
        return { duration: vid.duration };
      }
      await new Promise(function (r) { setTimeout(r, 100); });
    }
    return { err: 'the local player never learned a duration' };
  });
  assert.ok(!loaded.err, loaded.err);
  const out = await p.evaluate(async () => {
    const close = document.getElementById('lpClose');
    if (!close) return { err: 'the local close chip was not found' };
    close.click();
    const seen = [];
    for (let i = 0; i < 40; i++) {
      const t = (document.getElementById('vpToast') || {}).textContent || '';
      if (t && seen.indexOf(t) < 0) seen.push(t);
      await new Promise(function (r) { setTimeout(r, 50); });
    }
    return { seen: seen };
  });
  assert.ok(!out.err, out.err);
  assert.ok(out.seen.some(function (t) { return /storage is full or blocked/.test(t); }),
    'a refused resume write must raise the storage note; saw ' + JSON.stringify(out.seen.slice(0, 4)));
  assert.deepEqual(errors, []);
  console.log('PASS a refused local resume write raises the storage note');
}).catch(e => { console.error(e); process.exitCode = 1; });
