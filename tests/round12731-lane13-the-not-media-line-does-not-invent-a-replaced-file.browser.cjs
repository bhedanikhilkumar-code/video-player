// Run with: node tests/round12731-lane13-the-not-media-line-does-not-invent-a-replaced-file.test.cjs
//
// Round 12731 (lane 13): the not-media line offered Alt+Z to bring back "the file that was playing" on a fresh page where nothing
// had ever played, and Alt+Z then did nothing at all. The offer is true only while the toast's Undo chip is armed, so the
// sentence follows that chip: without it the line is the plain sentence, and the offer leaves the line when the chip goes.
//
// GUARD-BUDGET: 420 s. Measured on this box: 262 s inside a landing's own round test, and killed at 120 s and again at 240 s in the
// pool (BUDGET FAILURE both times, nothing committed). The length is the guard's own: three picks that each wait on the app, the
// offer sentence, the undo's readyState, and twelve seconds for the toast to go, and none of those waits is a sleep to shorten.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const PLAIN = 'This file is not a video or audio file. Choose a media file.';
// Round 16949 (downloader): the offer follows the pointer now, so this guard reads the sentence its own pass is owed:
// a coarse-pointer phone is asked for the tap the chip gives, a keyboard is still told the key.
const OFFER_FINE = 'This file is not a video or audio file. Choose a media file. The file that was playing was replaced - press Alt+Z to bring it back.';
const OFFER_COARSE = 'This file is not a video or audio file. Choose a media file. The file that was playing was replaced - tap Undo to put it back.';
let OFFER = OFFER_FINE;

function wav(seconds, freq) {
  const rate = 8000, ch = 1, bits = 16;
  const data = Buffer.alloc(rate * seconds * 2);
  for (let i = 0; i < rate * seconds; i++) data.writeInt16LE(Math.round(Math.sin(2 * Math.PI * freq * i / rate) * 3000), i * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(ch, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * ch * bits / 8, 28); h.writeUInt16LE(ch * bits / 8, 32); h.writeUInt16LE(bits, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}
const NOT_MEDIA = { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('this is not a video\n') };

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const thrown = [];
  p.on('pageerror', (e) => thrown.push(String(e.message).split('\n')[0].slice(0, 160)));
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.waitForTimeout(1200);
  OFFER = (await p.evaluate(() => matchMedia('(pointer:coarse)').matches)) ? OFFER_COARSE : OFFER_FINE;

  const line = () => p.evaluate(() => (document.getElementById('lpSessionMsg') || {}).textContent);
  const undoShown = () => p.evaluate(() => !!(document.querySelector('#vpToast.show .vp-undo')));

  // The pick is the only action here that waits on the page's own readiness, and 8 s (the default budget) is not enough
  // on a loaded page: measured a setInputFiles timeout at 8 s with the page still parsing. The file dialog itself is
  // instant; what is slow is the page being ready to take the file.
  await p.locator('#lpFile').setInputFiles(NOT_MEDIA, { timeout: 30000 });
  await p.waitForTimeout(2000);
  const fresh = await line();
  assert.equal(fresh, PLAIN, 'a first pick with nothing playing gets the plain sentence: ' + fresh);
  assert.ok(!/replaced/.test(fresh), 'and it does not claim a file was replaced: ' + fresh);
  assert.ok(!/Alt\+Z/.test(fresh), 'and it does not offer a key that would do nothing: ' + fresh);

  await p.locator('#lpFile').setInputFiles({ name: 'good-30s.wav', mimeType: 'audio/wav', buffer: wav(30, 440) }, { timeout: 30000 });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 20000 });
  await p.evaluate(() => { lpVideo.muted = true; return lpVideo.play().catch(() => {}); });
  await p.waitForTimeout(1000);
  await p.locator('#lpFile').setInputFiles(NOT_MEDIA, { timeout: 30000 });
  // The refusal's sentence and the toast are written by different hands: the plain sentence lands with the refusal and
  // the offer joins it once the undo is armed. Measured on a loaded page: toast armed at ~0.3-0.6 s, the offer in the
  // line at ~0.9-1.2 s, and later than the 1.5 s this read used to allow - so the guard called a working line broken.
  // Wait for the sentence the promise is about, then check that the chip making it true is still armed.
  await p.waitForFunction((offer) => ((document.getElementById('lpSessionMsg') || {}).textContent === offer), OFFER, { timeout: 15000 });
  const armed = await line();
  assert.equal(await undoShown(), true, 'premise: the toast is offering the undo');
  assert.equal(armed, OFFER, 'a pick that really replaced a playing file keeps the offer: ' + armed);

  await p.keyboard.press('Alt+z');
  // The undo puts the replaced file back and the browser loads it again. Its own signal for "it is back" is the video's
  // readyState, not a clock: measured 0 at the 1.5 s this read used to allow, with the file's own line already restored
  // - so the guard called a kept promise broken. Wait for the state the promise is about.
  // The undo sets the replaced file back on the element, and the element is loaded with preload="metadata": measured
  // readyState 1 with the file's own line already back and no error, then 0 -> 4 in ~0.8 s the moment it is playing.
  // So "back" is metadata and no error, and the proof that it can play is that asking it to play reaches 4.
  let restoredRs = -1;
  try {
    await p.waitForFunction(() => window.lpVideo && window.lpVideo.readyState >= 1 && !window.lpVideo.error, null, { timeout: 20000 });
    restoredRs = await p.evaluate(() => window.lpVideo.readyState);
  } catch (e) {
    restoredRs = await p.evaluate(() => (window.lpVideo ? window.lpVideo.readyState : -1));
  }
  assert.ok(restoredRs >= 1, 'and the undo brings the file back, which is what the offer promised: readyState ' + restoredRs);
  if (restoredRs < 2) {
    await p.evaluate(() => { window.lpVideo.muted = true; return window.lpVideo.play().catch(() => {}); });
    try { await p.waitForFunction(() => window.lpVideo && window.lpVideo.readyState >= 2, null, { timeout: 15000 }); } catch (e) {}
    restoredRs = await p.evaluate(() => window.lpVideo.readyState);
  }
  assert.ok(restoredRs >= 2, 'and the file it brought back can play again: readyState ' + restoredRs);
  const afterUndo = await line();
  assert.ok(!/replaced/.test(afterUndo), 'and the line stops talking about a replacement once it is undone: ' + afterUndo);

  // a fresh page, so the previous toast queue cannot delay this one: the offer must still leave the line when the chip goes
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1500);
  await p.locator('#lpFile').setInputFiles({ name: 'good-30s.wav', mimeType: 'audio/wav', buffer: wav(30, 440) }, { timeout: 30000 });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 20000 });
  await p.evaluate(() => { lpVideo.muted = true; return lpVideo.play().catch(() => {}); });
  await p.waitForTimeout(900);
  await p.locator('#lpFile').setInputFiles(NOT_MEDIA, { timeout: 30000 });
  await p.waitForFunction(() => !!(document.querySelector('#vpToast.show .vp-undo')), null, { timeout: 15000 });
  await p.waitForFunction((offer) => ((document.getElementById('lpSessionMsg') || {}).textContent === offer), OFFER, { timeout: 15000 });
  assert.equal(await line(), OFFER, 'premise: the offer is showing again');
  await p.waitForTimeout(12000);
  assert.equal(await undoShown(), false, 'premise: the toast has gone');
  const after = await line();
  assert.equal(after, PLAIN, 'once the undo is gone the line keeps only what is still true: ' + after);

  assert.deepEqual(thrown, [], 'the page throws nothing through any of this: ' + JSON.stringify(thrown));
  console.log('PASS the not-media line offers Alt+Z only while the undo is armed, and says the plain sentence otherwise.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
