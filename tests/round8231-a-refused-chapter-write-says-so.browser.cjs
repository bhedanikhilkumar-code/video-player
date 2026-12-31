// Round 8231: chSave wraps its write in a bare catch, so on a device where storage refuses the write the chapter
// appears in the list and is gone at the next open, with no warning at all - the silence round 475 closed for the
// direct writers. The test makes storage refuse that one key, adds a chapter through the card, and requires both
// halves: the chapter did not save, and the person was told.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const wav = (ms) => { const n = Math.round(8 * ms), b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); return b; };
  await p.locator('#lpFile').setInputFiles({ name: 'chapters8231.wav', mimeType: 'audio/wav', buffer: wav(8000) });
  await p.waitForFunction(() => Number.isFinite(document.getElementById('lpVideo').duration));
  await p.evaluate(() => { document.getElementById('lpVideo').currentTime = 1; });
  await p.waitForTimeout(300);

  // storage refuses this one store, exactly as a full or blocked device would
  await p.evaluate(() => {
    window.__setItem8231 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-chapters.v1') throw new DOMException('QuotaExceededError');
      return window.__setItem8231.call(this, k, v);
    };
  });
  const before = await p.evaluate(() => localStorage.getItem('vp-chapters.v1'));
  await p.locator('#lpChAdd').click();
  await p.waitForTimeout(2000);
  const toast = await p.evaluate(() => { var t = document.getElementById('vpToast'); return t ? t.textContent : ''; });
  assert.match(toast, /Could not save/, 'the refused write is reported: ' + JSON.stringify(toast));
  const after = await p.evaluate(() => localStorage.getItem('vp-chapters.v1'));
  assert.equal(after, before, 'and nothing was saved, so the warning is true: ' + JSON.stringify({ before, after }));

  // with storage working again the same click saves silently, as before
  await p.evaluate(() => { Storage.prototype.setItem = window.__setItem8231; });
  await p.evaluate(() => { var t = document.getElementById('vpToast'); if (t) t.textContent = ''; document.getElementById('lpVideo').currentTime = 3; });
  await p.waitForTimeout(400);
  await p.locator('#lpChAdd').click();
  await p.waitForTimeout(1500);
  const saved = await p.evaluate(() => localStorage.getItem('vp-chapters.v1'));
  assert.notEqual(saved, before, 'the chapter saves once storage works: ' + JSON.stringify(saved));
  assert.deepEqual(errors, []);
  console.log('PASS a chapter write the device refuses is reported, and the chapter is not pretended to be saved');
}).catch(e => { console.error(e); process.exitCode = 1; });
