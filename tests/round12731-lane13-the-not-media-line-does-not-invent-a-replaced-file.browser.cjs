// Run with: node tests/round12731-lane13-the-not-media-line-does-not-invent-a-replaced-file.test.cjs
//
// Round 12731 (lane 13): the not-media line offered Alt+Z to bring back "the file that was playing" on a fresh page where nothing
// had ever played, and Alt+Z then did nothing at all. The offer is true only while the toast's Undo chip is armed, so the
// sentence follows that chip: without it the line is the plain sentence, and the offer leaves the line when the chip goes.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const PLAIN = 'This file is not a video or audio file. Choose a media file.';
const OFFER = 'This file is not a video or audio file. Choose a media file. The file that was playing was replaced - press Alt+Z to bring it back.';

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

  const line = () => p.evaluate(() => (document.getElementById('lpSessionMsg') || {}).textContent);
  const undoShown = () => p.evaluate(() => !!(document.querySelector('#vpToast.show .vp-undo')));

  await p.locator('#lpFile').setInputFiles(NOT_MEDIA);
  await p.waitForTimeout(2000);
  const fresh = await line();
  assert.equal(fresh, PLAIN, 'a first pick with nothing playing gets the plain sentence: ' + fresh);
  assert.ok(!/replaced/.test(fresh), 'and it does not claim a file was replaced: ' + fresh);
  assert.ok(!/Alt\+Z/.test(fresh), 'and it does not offer a key that would do nothing: ' + fresh);

  await p.locator('#lpFile').setInputFiles({ name: 'good-30s.wav', mimeType: 'audio/wav', buffer: wav(30, 440) });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 20000 });
  await p.evaluate(() => { lpVideo.muted = true; return lpVideo.play().catch(() => {}); });
  await p.waitForTimeout(1000);
  await p.locator('#lpFile').setInputFiles(NOT_MEDIA);
  await p.waitForTimeout(1500);
  const armed = await line();
  assert.equal(await undoShown(), true, 'premise: the toast is offering the undo');
  assert.equal(armed, OFFER, 'a pick that really replaced a playing file keeps the offer: ' + armed);

  await p.keyboard.press('Alt+z');
  await p.waitForTimeout(1500);
  const restored = await p.evaluate(() => ({ rs: window.lpVideo.readyState, paused: window.lpVideo.paused }));
  assert.ok(restored.rs >= 2, 'and the undo brings the file back, which is what the offer promised: readyState ' + restored.rs);
  const afterUndo = await line();
  assert.ok(!/replaced/.test(afterUndo), 'and the line stops talking about a replacement once it is undone: ' + afterUndo);

  // a fresh page, so the previous toast queue cannot delay this one: the offer must still leave the line when the chip goes
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1500);
  await p.locator('#lpFile').setInputFiles({ name: 'good-30s.wav', mimeType: 'audio/wav', buffer: wav(30, 440) });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 20000 });
  await p.evaluate(() => { lpVideo.muted = true; return lpVideo.play().catch(() => {}); });
  await p.waitForTimeout(900);
  await p.locator('#lpFile').setInputFiles(NOT_MEDIA);
  await p.waitForFunction(() => !!(document.querySelector('#vpToast.show .vp-undo')), null, { timeout: 15000 });
  await p.waitForTimeout(600);
  assert.equal(await line(), OFFER, 'premise: the offer is showing again');
  await p.waitForTimeout(12000);
  assert.equal(await undoShown(), false, 'premise: the toast has gone');
  const after = await line();
  assert.equal(after, PLAIN, 'once the undo is gone the line keeps only what is still true: ' + after);

  assert.deepEqual(thrown, [], 'the page throws nothing through any of this: ' + JSON.stringify(thrown));
  console.log('PASS the not-media line offers Alt+Z only while the undo is armed, and says the plain sentence otherwise.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
