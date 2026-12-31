// GUARD-BUDGET: 150 s - one boot at a phone width, one wav played, one text pick, one read; measured ~35 s a pass and it
// runs twice (fine pointer, then the harness's coarse-pointer pass).
// Run: node tests/round16949-a-phone-is-not-told-to-press-alt-z.browser.cjs
// Round 16949 (downloader): the not-media line and the empty-file line both offered "press Alt+Z to bring it back" on every
// device. Measured on a coarse-pointer phone at 390x844: play a wav, pick a text file, and the line reads "The file that was
// playing was replaced - press Alt+Z to bring it back" with an Undo chip on screen and no key to press. Round 16530 fixed
// the same lie in the removal note; these two lines are the twin path it left.
//
// The guard holds the claim in both passes: where the pointer is a finger the line asks for a tap and never names Alt+Z;
// where there is a keyboard the key is still named, so the sentence still tells a desk user what to press.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const HEAD = 'This file is not a video or audio file. Choose a media file. The file that was playing was replaced - ';
const FINE = HEAD + 'press Alt+Z to bring it back.';
const COARSE = HEAD + 'tap Undo to put it back.';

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
  const coarse = await p.evaluate(() => matchMedia('(pointer:coarse)').matches);
  const want = coarse ? COARSE : FINE;
  const line = () => p.evaluate(() => (document.getElementById('lpSessionMsg') || {}).textContent);

  await p.locator('#lpFile').setInputFiles({ name: 'good-30s.wav', mimeType: 'audio/wav', buffer: wav(30, 440) }, { timeout: 30000 });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 20000 });
  await p.evaluate(() => { lpVideo.muted = true; return lpVideo.play().catch(() => {}); });
  await p.waitForTimeout(800);

  // Premise: the pick really replaces a playing file and the undo is armed, which is what makes the offer true at all.
  const before = await p.evaluate(() => window.lpVideo ? window.lpVideo.readyState : -1);
  assert.ok(before >= 2, 'premise: a file is playing before the pick; readyState ' + before);
  await p.locator('#lpFile').setInputFiles(NOT_MEDIA, { timeout: 30000 });
  await p.waitForFunction(() => !!(document.querySelector('#vpToast.show .vp-undo')), null, { timeout: 15000 });
  // The refusal's sentence and the toast are written by different hands: wait for the sentence the promise is about.
  // Waited for the offer to join the refusal at all, not for the sentence this pass wants: a guard that waits for the
  // sentence it is about to assert reports a timeout instead of the wrong sentence it actually found.
  await p.waitForFunction(() => /was replaced/.test((document.getElementById('lpSessionMsg') || {}).textContent || ''), null, { timeout: 15000 });
  const said = await line();

  if (coarse) {
    assert.ok(!/Alt\+Z/i.test(said), 'a touch device is not told to press a key it does not have; the line says ' + JSON.stringify(said));
    assert.match(said, /tap Undo/i, 'the line asks for the tap that is on screen; it says ' + JSON.stringify(said));
  } else {
    assert.match(said, /press Alt\+Z/i, 'with a keyboard the line still names the key; it says ' + JSON.stringify(said));
  }
  assert.deepEqual(thrown, [], 'the page throws nothing through this: ' + JSON.stringify(thrown));
  console.log('PASS round16949 (' + (coarse ? 'coarse pointer' : 'fine pointer') + '): the replaced-file line says ' + JSON.stringify(said) + ' and this pass wants ' + JSON.stringify(want));
}).catch((e) => { console.error(e.message ? e.message.split('\n')[0] : e); process.exitCode = 1; });
