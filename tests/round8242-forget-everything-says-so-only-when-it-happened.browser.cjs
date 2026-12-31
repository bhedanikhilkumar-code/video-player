// Round 8242: "Forget this video completely" writes every per-file store in a loop where each iteration swallows its
// own failure, then says "Forgot everything about this video." if only the library write landed. On a device that
// refuses some of those writes the claim is false - the same lie round 8241 closed for the single-video Remove.
// The test refuses every store write except the library, runs the action, and requires the storage warning instead
// of the claim; then it lets storage work and requires a real forget to say it did.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const wav = (ms) => { const n = Math.round(8 * ms), b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); return b; };
  await p.evaluate(() => { var c = document.getElementById('controls'); if (c) c.hidden = false; });
  // a video id the app can hold as current, so the per-video forget has a video to forget
  await p.evaluate(() => { document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=aaaaaaaaaaa'; document.getElementById('loadBtn').click(); });
  await p.waitForTimeout(1500);
  // there has to be something to forget, or there is no write to refuse and the claim would be true
  await p.evaluate(() => { localStorage.setItem('vp-vmem.v1', JSON.stringify({ 'aaaaaaaaaaa': { speed: 1.5 } })); });
  await p.evaluate(() => { window.vpConfirm = function () { return Promise.resolve(true); }; });

  // storage refuses everything except the library, as a full device would for the per-file stores
  await p.evaluate(() => {
    window.__set8242 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-library.v1') return window.__set8242.call(this, k, v); throw new DOMException('QuotaExceededError'); };
    var t = document.getElementById('vpToast'); if (t) t.textContent = '';
  });
  await p.evaluate(() => { var b = document.getElementById('forgetVid281'); if (b) b.click(); });
  await p.waitForTimeout(1800);
  const refused = await p.evaluate(() => { var t = document.getElementById('vpToast'); return t ? t.textContent : ''; });
  assert.doesNotMatch(refused, /Forgot everything about this video/, 'a refused forget is not reported as done: ' + JSON.stringify(refused));
  assert.match(refused, /Could not save/, 'the storage warning speaks instead: ' + JSON.stringify(refused));

  // storage works again: the same action reports that it happened
  await p.evaluate(() => { Storage.prototype.setItem = window.__set8242; var t = document.getElementById('vpToast'); if (t) t.textContent = ''; });
  await p.evaluate(() => { var b = document.getElementById('forgetVid281'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const done = await p.evaluate(() => { var t = document.getElementById('vpToast'); return t ? t.textContent : ''; });
  assert.match(done, /Forgot everything about this video/, 'and a real forget says so: ' + JSON.stringify(done));
  assert.deepEqual(errors, []);
  console.log('PASS forgetting everything says so only when every store took the write');
}).catch(e => { console.error(e); process.exitCode = 1; });
