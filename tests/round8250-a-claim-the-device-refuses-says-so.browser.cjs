// Round 8250: __vpChEmbedded584 writes the claim that keeps a deleted embedded chapter deleted, inside a bare
// catch. On a device where storage refuses that write the claim is forgotten in silence, and the next play brings
// back the very chapters the person deleted - the promise round 584 made, broken quietly. The test makes storage
// refuse that one key and requires both halves: nothing was stored, and the person was told. Then, with storage
// working, the same claim lands silently as before.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const wav = (ms) => { const n = Math.round(8 * ms), b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); return b; };
  await p.locator('#lpFile').setInputFiles({ name: 'claim8250.wav', mimeType: 'audio/wav', buffer: wav(8000) });
  await p.waitForFunction(() => Number.isFinite(document.getElementById('lpVideo').duration));

  await p.evaluate(() => {
    window.__setItem8250 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-chapters-embedded.v1') throw new DOMException('QuotaExceededError');
      return window.__setItem8250.call(this, k, v);
    };
  });
  await p.evaluate(() => { window.__vpChEmbedded584(true); });
  await p.waitForTimeout(2000);
  const refused = await p.evaluate(() => ({ toast: (document.getElementById('vpToast') || {}).textContent || '', store: localStorage.getItem('vp-chapters-embedded.v1') }));
  assert.equal(refused.store, null, 'the refused claim stored nothing: ' + JSON.stringify(refused.store));
  assert.match(refused.toast, /Could not save/, 'the refused claim is reported: ' + JSON.stringify(refused.toast));

  // with storage working the same claim lands, and stays silent
  await p.evaluate(() => { Storage.prototype.setItem = window.__setItem8250; var t = document.getElementById('vpToast'); if (t) t.textContent = ''; });
  await p.evaluate(() => { window.__vpChEmbedded584(true); });
  await p.waitForTimeout(600);
  const stored = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-chapters-embedded.v1') || 'null'); } catch (e) { return null; } });
  assert.ok(stored && Object.keys(stored).length === 1, 'the claim lands once storage works: ' + JSON.stringify(stored));
  assert.equal(Object.values(stored)[0], 1, 'and it is stored the way the app keeps it: ' + JSON.stringify(stored));
  assert.deepEqual(errors, []);
  console.log('PASS a claim the device refuses is reported, and the claim lands once storage works');
}).catch(e => { console.error(e); process.exitCode = 1; });
